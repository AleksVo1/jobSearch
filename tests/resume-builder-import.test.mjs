import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { transformSync } from "esbuild";
import postgres from "postgres";

const require = createRequire(import.meta.url);
const owner = "11111111-1111-4111-8111-111111111111";
const other = "22222222-2222-4222-8222-222222222222";
const sample = name => ({ personalInfo: { firstName: name, jobTitle: "QA" }, skills: {} });
const upload = documentId => ({
  documentId, fileName: "test.pdf", fileSizeBytes: 123, fileUrl: "https://fixture.invalid/cv.pdf",
  extractedText: "Synthetic review fixture, no personal details. ".repeat(12),
});

// Real route, services, schemas and database queries. No network AI or blob client.
function fixture(db) {
  const state = { user: owner, parse: async () => ({ result: sample("Ніна") }) };
  const modules = new Map([
    ["@/lib/auth/identity", { resolveOwnerKey: async key => key ?? state.user }],
    ["@/lib/security/api-guard", { guardApiRoute: async () => null }],
    ["@/lib/db", { getDb: () => db }],
    ["@/server/services/openai-service", { generateResumeBuilderImportParse: () => state.parse() }],
  ]);
  function load(name) {
    if (modules.has(name)) return modules.get(name);
    if (!name.startsWith("@/")) {
      assert.ok(["node:crypto", "react", "clsx", "tailwind-merge", "zod",
        "drizzle-orm", "drizzle-orm/pg-core", "next/server"].includes(name), name);
      return require(name);
    }
    const path = fileURLToPath(new URL("../src/" + name.slice(2) + ".ts", import.meta.url));
    const { code } = transformSync(readFileSync(path, "utf8"), { loader: "ts", format: "cjs", platform: "node" });
    const loaded = { exports: {} };
    runInNewContext(code, { module: loaded, exports: loaded.exports, require: load, Date, Error }, { filename: path });
    modules.set(name, loaded.exports);
    return loaded.exports;
  }
  const { POST } = load("@/app/api/resume-builder/imports/[id]/apply/route");
  async function apply(id, data) {
    const body = typeof data === "string" ? data : JSON.stringify(data);
    const request = new Request("http://localhost/api/resume-builder/imports/" + id + "/apply", {
      method: "POST", headers: { "content-type": "application/json" }, body,
    });
    const response = await POST(request, { params: Promise.resolve({ id }) });
    return { status: response.status, ...await response.json() };
  }
  return { state, apply, ...load("@/server/services/resume-builder-service"),
    ...load("@/server/services/resume-builder-import-service"), ...load("@/server/services/resume-builder-fallback-store") };
}

const preview = ({ documentId, parsedJson }) => ({ documentId, parsedJson });

test("partial or malformed previews never fall through to a write; fallback retries remain single-use", async () => {
  const api = fixture({ transaction: async () => { throw Error('relation "resume_builder_imports" does not exist'); } });
  const { document } = api.createFallbackResumeBuilderDraft({ ownerKey: owner });
  const record = api.createFallbackResumeBuilderImport({ ...upload(document.id), ownerKey: owner, parsedJson: sample("Nina") });
  const body = preview(record);
  assert.equal((await api.apply("smoke-apply", body)).status, 400);
  for (const invalid of ["{", null, [], { documentId: document.id }, { parsedJson: body.parsedJson }, { ...body, parsedJson: {} }]) {
    assert.equal((await api.apply(record.id, invalid)).status, 400);
  }
  assert.equal(api.getFallbackResumeBuilderImport(record.id, owner).status, "parsed");
  assert.equal(api.getFallbackResumeBuilderDocumentById(document.id, owner).activeVersion.id, document.activeVersionId);
  const [first, again] = await Promise.all([api.apply(record.id, body), api.apply(record.id)]);
  assert.equal(first.status, 200);
  assert.equal(first.importRecord.status, "applied");
  assert.equal(first.document.activeVersion.id, again.document.activeVersion.id);
  assert.equal(api.getFallbackResumeBuilderImport(record.id, owner).status, "applied");
});

// Run via scripts/test-external-source-stage1-local-pg.sh resume-import, never an app DSN.
const dsn = process.env.JOB_SEARCH_STAGE1_PG_DSN;
const cluster = process.env.JOB_SEARCH_STAGE1_CLUSTER;
test("apply PDF import on disposable PostgreSQL 17.12", { skip: !dsn && !cluster ? "local PG fixture not configured" : false }, async t => {
  const url = new URL(dsn);
  assert.ok(url.protocol === "postgresql:" && url.hostname === "127.0.0.1" && url.username === "stage1_admin" &&
    /^[a-f0-9]{48}$/.test(url.password) && /^stage1_[a-f0-9]{16}$/.test(cluster ?? "") &&
    url.pathname === "/" + cluster && /^\d{2,5}$/.test(url.port) && !url.search && !url.hash, "only a generated fixture DSN");
  const client = postgres(url.href, { max: 4, prepare: false, ssl: false, connect_timeout: 2, onnotice() {},
    connection: { statement_timeout: 5000, lock_timeout: 1500, timezone: "UTC" } });
  t.after(() => client.end({ timeout: 2 }));
  const [server] = await client`select current_database() as db, current_setting('cluster_name') as cluster,
    current_setting('server_version_num')::int as version, to_regclass('public.resume_builder_imports') is null as clean`;
  assert.deepEqual(server, { db: cluster, cluster, version: 170012, clean: true });
  const db = drizzle(client);
  await migrate(db, { migrationsFolder: fileURLToPath(new URL("../drizzle", import.meta.url)) });
  const api = fixture(db);
  async function reviewed(documentId, name = "Ніна") {
    const record = await api.createResumeBuilderImport(upload(documentId));
    api.state.parse = async () => ({ result: sample(name) });
    return api.parseResumeBuilderImport(record.id);
  }
  async function stored(id) {
    const [row] = await client`select status, (select active_version_id from resume_builder_documents where id = i.document_id) as active,
      (select count(*)::int from resume_builder_versions where document_id = i.document_id and source = 'imported_pdf') as imports
      from resume_builder_imports i where i.id = ${id}`;
    return row;
  }

  for (const existing of [true, false]) {
    await t.test(existing ? "UA: existing active document + UI preview" : "EN: new draft + bodyless apply", async () => {
      const { document } = await api.createResumeBuilderDraft({ title: "Test", templateId: "modern-two-column" });
      if (existing) await api.setActiveResumeBuilderDocument(document.id);
      const name = existing ? "Ніна" : "Nina";
      const record = await reviewed(document.id, name);
      const result = await api.apply(record.id, existing ? preview(record) : undefined);
      assert.equal(result.status, 200);
      const version = result.document.activeVersion;
      assert.equal(version.data.personalInfo.firstName, name);
      assert.equal(version.source, "imported_pdf");
      assert.equal(result.document.document.status, existing ? "active" : "draft");
      assert.equal(result.document.document.templateId, "modern-two-column");
      assert.deepEqual(await stored(record.id), { status: "applied", active: version.id, imports: 1 });
      assert.equal(result.importRecord.status, "applied");
      assert.equal(result.importRecord.id, record.id);
      assert.equal(result.importRecord.documentId, document.id);
      if (existing) assert.deepEqual(Object.keys(result.importRecord).sort(), ["documentId", "id", "status", "updatedAt"]);
      assert.equal((await api.getResumeBuilderImportById(record.id)).updatedAt, result.importRecord.updatedAt);
      api.state.parse = () => assert.fail("An applied record must not be parsed again");
      assert.equal((await api.parseResumeBuilderImport(record.id)).status, "applied");
    });
  }

  await t.test("concurrent retries save once; late retry preserves later edits; another import works", async () => {
    const { document } = await api.createResumeBuilderDraft();
    const record = await reviewed(document.id);
    const results = await Promise.all(Array.from({ length: 4 }, () => api.apply(record.id, preview(record))));
    assert.ok(results.every(r => r.status === 200));
    assert.equal(new Set(results.map(r => r.document.activeVersion.id)).size, 1);
    assert.equal((await stored(record.id)).imports, 1);
    const saved = await api.saveResumeBuilderDraft({ documentId: document.id, data: sample("Changed") });
    assert.equal((await api.apply(record.id, preview(record))).status, 409);
    assert.deepEqual(await stored(record.id), { status: "applied", active: saved.activeVersion.id, imports: 1 });
    const next = await reviewed(document.id, "Nina");
    const success = await api.apply(next.id, preview(next));
    assert.equal(success.status, 200);
    assert.deepEqual(await stored(next.id), { status: "applied", active: success.document.activeVersion.id, imports: 2 });
  });

  await t.test("unreviewed, stale, mismatched document and different owner never change a draft", async () => {
    const { document } = await api.createResumeBuilderDraft();
    const second = await api.createResumeBuilderDraft();
    const record = await reviewed(document.id);
    const body = preview(record);
    const fresh = await api.createResumeBuilderImport(upload(document.id));
    assert.equal((await api.apply(fresh.id, body)).status, 409);
    assert.equal((await api.apply(record.id, { ...body, documentId: second.document.id })).status, 409);
    assert.equal((await api.apply(record.id, { ...body, parsedJson: sample("Unreviewed") })).status, 409);
    api.state.user = other;
    try {
      assert.equal((await api.apply(record.id, body)).status, 409);
      const mismatched = await reviewed(document.id);
      assert.equal((await api.apply(mismatched.id)).status, 409);
    } finally { api.state.user = owner; }
    assert.deepEqual(await stored(fresh.id), { status: "text_extracted", active: document.activeVersionId, imports: 0 });
    assert.deepEqual(await stored(record.id), { status: "parsed", active: document.activeVersionId, imports: 0 });
    assert.equal((await api.getResumeBuilderDocumentById(second.document.id)).activeVersion.id, second.activeVersion.id);
  });

  await t.test("both draft and status failures roll back; retry creates a single import", async () => {
    const { document } = await api.createResumeBuilderDraft();
    const record = await reviewed(document.id);
    await client`alter table resume_builder_versions add constraint fixture_block check (source <> 'imported_pdf') not valid`;
    assert.equal((await api.apply(record.id, preview(record))).status, 500);
    assert.deepEqual(await stored(record.id), { status: "parsed", active: document.activeVersionId, imports: 0 });
    await client`alter table resume_builder_versions drop constraint fixture_block`;
    await client`alter table resume_builder_imports add constraint fixture_block check (status <> 'applied') not valid`;
    assert.equal((await api.apply(record.id, preview(record))).status, 500);
    assert.deepEqual(await stored(record.id), { status: "parsed", active: document.activeVersionId, imports: 0 });
    await client`alter table resume_builder_imports drop constraint fixture_block`;
    assert.equal((await api.apply(record.id, preview(record))).status, 200);
    assert.equal((await stored(record.id)).imports, 1);
  });

  await t.test("late parser success or failure cannot undo an applied status", async () => {
    const { document } = await api.createResumeBuilderDraft();
    const record = await api.createResumeBuilderImport(upload(document.id));
    const slow = Promise.withResolvers(), fail = Promise.withResolvers(), started = Promise.withResolvers();
    let calls = 0;
    api.state.parse = () => {
      calls++;
      if (calls === 1) return slow.promise;
      if (calls === 2) { started.resolve(); return fail.promise; }
      return { result: sample("Ніна") };
    };
    const pending = Promise.allSettled([api.parseResumeBuilderImport(record.id), api.parseResumeBuilderImport(record.id)]);
    await started.promise;
    const parsed = await api.parseResumeBuilderImport(record.id);
    const result = await api.apply(record.id, preview(parsed));
    slow.resolve({ result: sample("Late") });
    fail.reject(new Error("Late error"));
    await pending;
    assert.equal(result.status, 200);
    assert.deepEqual(await stored(record.id), { status: "applied", active: result.document.activeVersion.id, imports: 1 });
    assert.equal((await api.getResumeBuilderImportById(record.id)).parsedJson.personalInfo.firstName, "Ніна");
  });
});
