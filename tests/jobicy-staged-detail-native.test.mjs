import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import ts from "typescript";

const src = resolve(dirname(fileURLToPath(import.meta.url)), "../src/server");
const modules = new Map();
function load(file) {
  if (modules.has(file)) return modules.get(file);
  const exports = {};
  modules.set(file, exports);
  runInNewContext(ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText, {
    exports, Buffer, Intl, URL, TextEncoder, TextDecoder,
    require(name) {
      if (name === "node:crypto") return { createHash };
      if (name === "drizzle-orm") return { sql };
      assert.ok(["./jobicy-mapper.mjs", "../external-source-pilot/description", "../external-source-stage2/project", "../external-source-stage2/shape",
        "./shape", "../connectors/external-source-stage2/shape"].includes(name), name);
      return load(resolve(dirname(file), name + (name.endsWith(".mjs") ? "" : ".ts")));
    },
    fetch() { assert.fail("no provider access"); },
  }, { filename: file });
  return exports;
}
const { createSourceRefreshStore } = load(resolve(src, "services/external-source-refresh-store.ts"));
const { withJobicyDetailPublication } = load(resolve(src, "services/jobicy-detail-publication.ts"));
const { createJobicyPayloadProjection } = load(resolve(src, "connectors/external-source-stage3/jobicy-payload.ts"));
const { projectStage2Snapshot } = load(resolve(src, "connectors/external-source-stage2/project.ts"));
const scope = { provider: "jobicy", country: "UA", filter: "qa", version: 1 };
const ownerA = "11111111-1111-4111-8111-111111111111";
const ownerB = "22222222-2222-4222-8222-222222222222";
const plain = (x) => JSON.parse(JSON.stringify(x));
const forward = (file) => readFileSync(new URL("../drizzle/staged/" + file, import.meta.url), "utf8");

function prepared(ids = [101], description = "<h3>Role</h3><p>Verify checkout records.</p>") {
  const payload = createJobicyPayloadProjection();
  const now = Date.now();
  const rows = ids.map(id => payload.normalizeRow({
    id, jobTitle: "Synthetic QA", companyName: "Fixture", jobGeo: "Ukraine",
    url: "https://jobicy.com/jobs/fixture-" + id + "?utm_source=fixture", pubDate: new Date(now - 3600000).toISOString(),
    expiryDate: new Date(now + 7200000).toISOString(), jobDescription: description,
  }));
  const projection = projectStage2Snapshot({ version: 1, surface: "first_party_private", scope, result: {
    fetchedAt: new Date(now).toISOString(), feed: { outcome: "complete", pages: 1, invalid: 0, records: rows, failure: null },
  } }, now);
  assert.equal(projection.outcome, "complete");
  return { jobs: projection.publish.jobs, payload, now };
}

function bind(base, database, payload, owner = ownerA, overrides = {}) {
  return withJobicyDetailPublication(base, {
    mode: "synthetic", enabled: () => true, owner: () => owner,
    identity: async () => ({ authenticated: true, ownerKey: owner, user: { id: owner } }),
    database: () => database, payload, now: Date.now, ...overrides,
  });
}

test("staged-only writer default off, rejects wrong owner and does not run DB or preparation after a kill switch", async () => {
  const j = readFileSync(new URL("../drizzle/meta/_journal.json", import.meta.url), "utf8");
  assert.doesNotMatch(j, /002[56]_.*(?:source|jobicy)/u);
  const base = { enabled: () => true };
  const close = () => assert.fail("unexpected DB/prepare/delegation");
  const lease = { scope, fence: "1" };
  for (const overrides of [
    { enabled: undefined }, { identity: async () => ({ authenticated: false }) },
    { identity: async () => ({ authenticated: true, ownerKey: ownerA, user: { id: ownerB } }) },
  ]) {
    const store = bind({ ...base, finish: close }, null, { prepareFencedDetails: close }, ownerA,
      { database: close, ...overrides });
    assert.equal((await store.finish(lease, { outcome: "complete", jobs: [] })).reason, "disabled");
  }
  let enabled = true;
  const change = bind(base, null, { prepareFencedDetails: close }, ownerA, {
    database: close, enabled: () => enabled, identity: async () => {
      enabled = false;
      return { authenticated: true, ownerKey: ownerA, user: { id: ownerA } };
    },
  });
  assert.equal((await change.finish(lease, { outcome: "complete", jobs: [] })).reason, "disabled");
});

const dsn = process.env.JOB_SEARCH_STAGE1_PG_DSN;
const cluster = process.env.JOB_SEARCH_STAGE1_CLUSTER;
test("fresh PostgreSQL 17.12, atomic synthetic Jobicy details", { skip: !dsn && !cluster ? "local fixture not configured" : false }, async t => {
  const uri = new URL(dsn);
  assert.ok(uri.protocol === "postgresql:" && uri.hostname === "127.0.0.1" && uri.username === "stage1_admin" &&
    /^[a-f0-9]{48}$/u.test(uri.password) && /^stage1_[a-f0-9]{16}$/u.test(cluster ?? "") &&
    uri.pathname === "/" + cluster && /^\d{2,5}$/u.test(uri.port) && !uri.search && !uri.hash, "only a generated fixture DSN");
  const sockets = [];
  const connect = (value) => {
    const client = postgres(value, { max: 1, prepare: false, ssl: false, connect_timeout: 2, onnotice: () => {},
      connection: { statement_timeout: 5000, lock_timeout: 1000, timezone: "UTC" } });
    sockets.push(client);
    return client;
  };
  t.after(async () => { await Promise.allSettled(sockets.map(x => x.end({ timeout: 2 }))); });
  const admin = connect(uri.href);
  const [server] = await admin`select host(inet_server_addr()) as host, current_user as role, current_database() as db,
    current_setting('cluster_name') as cluster, current_setting('server_version_num')::int as version,
    to_regnamespace('jobsearch_source_stage1') is null as clean`;
  assert.deepEqual(server, { host: "127.0.0.1", role: "stage1_admin", db: cluster, cluster, version: 170012, clean: true });
  await admin.unsafe(forward("0025_external_source_refresh_primitives.sql"));
  await admin.unsafe(forward("0026_jobicy_detail_receipts.sql"));

  const credential = async (role) => {
    const secret = randomBytes(24).toString("hex");
    assert.ok(["writer_fixture", "reader_fixture", "denied_fixture"].includes(role));
    await admin.unsafe("CREATE ROLE " + role + " LOGIN PASSWORD '" + secret + "'");
    const url = new URL(uri.href); url.username = role; url.password = secret;
    return connect(url.href);
  };
  const writer = await credential("writer_fixture");
  const reader = await credential("reader_fixture");
  const denied = await credential("denied_fixture");
  await admin.unsafe(`
    GRANT USAGE ON SCHEMA jobsearch_source_stage1 TO writer_fixture, reader_fixture;
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA jobsearch_source_stage1 TO writer_fixture;
    GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA jobsearch_source_stage1 TO writer_fixture;
    GRANT SELECT ON jobsearch_source_stage1.scope_snapshot, jobsearch_source_stage1.jobicy_detail_receipt, jobsearch_source_stage1.refresh_gate TO reader_fixture;
    GRANT EXECUTE ON FUNCTION jobsearch_source_stage1.read_jobicy_detail(uuid,bigint,text,text,text) TO reader_fixture;
  `);
  const [[sessionA], [sessionB]] = await Promise.all([writer`select pg_backend_pid() as pid, current_user as who`,
    reader`select pg_backend_pid() as pid,current_user as who`]);
  assert.notEqual(sessionA.pid, sessionB.pid);
  assert.deepEqual([sessionA.who, sessionB.who], ["writer_fixture", "reader_fixture"]);
  const db = drizzle(writer);
  const base = createSourceRefreshStore({ database: () => db, enabled: () => true });

  async function claim(client = base) {
    await admin`update jobsearch_source_stage1.refresh_gate set next_pass_at = clock_timestamp() - interval '1 millisecond',
      next_request_at = '-infinity'::timestamptz where provider='jobicy' and (lease_until is null or lease_until <= clock_timestamp())`;
    const result = await client.claim(scope);
    assert.equal(result.kind, "granted", JSON.stringify(result));
    assert.equal((await client.reserve(result.lease)).kind, "reserved");
    return result.lease;
  }
  async function read(client, owner, fence, row, patch = {}) {
    const [result] = await client`select jobsearch_source_stage1.read_jobicy_detail(${owner}::uuid,${fence}::bigint,
      ${patch.externalId ?? row.externalId},${patch.sourceUrl ?? row.sourceUrl},${patch.applicationUrl ?? row.applicationUrl}) as value`;
    return result.value;
  }
  async function bodyCount() {
    const [row] = await admin`select count(*)::int as n from jobsearch_source_stage1.jobicy_detail_receipt`;
    return row.n;
  }
  const absent = { kind: "unavailable" };
  let old;
  const publish = async (ids, owner, description) => {
    const lease = await claim();
    const fixture = prepared(ids, description);
    const result = await bind(base, db, fixture.payload, owner).finish(lease, { outcome: "complete", jobs: fixture.jobs });
    assert.equal(result.kind, "recorded", JSON.stringify(result));
    return { lease, fixture, result };
  };

  await t.test("one call writes complete exact safe text and the same publisher receipt", async () => {
    old = await publish([101], ownerA);
    assert.equal(old.result.detailsPublished, 1);
    const snapshot = await base.read(scope);
    const body = await read(reader, ownerA, old.lease.fence, old.fixture.jobs[0]);
    assert.equal(body.kind, "detail");
    assert.equal(body.snapshotAt, snapshot.fetchedAt, "use exact same serialized DB stamp, not app time");
    assert.deepEqual([body.ownerId, body.fence, body.externalId, body.sourceUrl, body.applicationUrl],
      [ownerA, old.lease.fence, "101", old.fixture.jobs[0].sourceUrl, old.fixture.jobs[0].applicationUrl]);
    assert.deepEqual(body.description, { state: "complete", reason: null,
      blocks: [{ kind: "heading", text: "Role" }, { kind: "paragraph", text: "Verify checkout records." }] });
    assert.equal(await bodyCount(), 1);
  });

  await t.test("cross-owner, fence, link, scope, privilege and body existence are not leaks", async () => {
    const { lease, fixture } = old; const row = fixture.jobs[0];
    assert.deepEqual(await read(reader, ownerB, lease.fence, row), absent);
    assert.deepEqual(await read(reader, ownerA, "999", row), absent);
    assert.deepEqual(await read(reader, ownerA, lease.fence, row, { externalId: "999" }), absent);
    assert.deepEqual(await read(reader, ownerA, lease.fence, row, { applicationUrl: row.applicationUrl + "#details" }), absent);
    await assert.rejects(() => read(denied, ownerA, lease.fence, row), e => e.code === "42501");
    await assert.rejects(() => reader`delete from jobsearch_source_stage1.jobicy_detail_receipt`, e => e.code === "42501");
    await admin`update jobsearch_source_stage1.refresh_gate set cooldown_until = clock_timestamp() + interval '1 hour' where provider = 'jobicy'`;
    assert.deepEqual(await read(reader, ownerA, lease.fence, row), absent, "provider-wide cooling data is not a fresh detail");
    await admin`update jobsearch_source_stage1.refresh_gate set cooldown_until = '-infinity'::timestamptz where provider = 'jobicy'`;
    assert.equal(await bodyCount(), 1);
  });

  await t.test("uncommitted atomic result is invisible across sessions; rollback retains the previous generation", async () => {
    const lease = await claim();
    const next = prepared([102]);
    await assert.rejects(async () => db.transaction(async tx => {
      const local = tx;
      const partial = createSourceRefreshStore({ database: () => local, enabled: () => true });
      const finish = await bind(partial, local, next.payload).finish(lease, { outcome: "complete", jobs: next.jobs });
      assert.equal(finish.detailsPublished, 1);
      assert.deepEqual(await read(reader, ownerA, lease.fence, next.jobs[0]), absent);
      const [prior] = await reader`select published_fence::text as fence from jobsearch_source_stage1.scope_snapshot where provider = 'jobicy'`;
      assert.equal(prior.fence, old.lease.fence);
      throw new Error("fixture rollback");
    }), /fixture rollback/);
    assert.equal(await bodyCount(), 1);
    assert.equal((await base.read(scope)).fence, old.lease.fence);
    assert.deepEqual(await read(reader, ownerA, lease.fence, next.jobs[0]), absent);
    assert.deepEqual(await read(reader, ownerA, old.lease.fence, old.fixture.jobs[0]), absent, "running snapshot has only stale cards");
    assert.equal((await base.finish(lease, { outcome: "partial" })).kind, "recorded");
    assert.equal(await bodyCount(), 1);
  });

  await t.test("new authorized owner/fence replaces old bodies; expired detail unavailable until fenced cleanup", async () => {
    const newer = await publish([101], ownerB);
    assert.equal(newer.result.detailsPublished, 1);
    assert.deepEqual(await read(reader, ownerA, old.lease.fence, old.fixture.jobs[0]), absent);
    assert.deepEqual(await read(reader, ownerA, newer.lease.fence, newer.fixture.jobs[0]), absent);
    assert.equal((await read(reader, ownerB, newer.lease.fence, newer.fixture.jobs[0])).kind, "detail");
    await admin`update jobsearch_source_stage1.jobicy_detail_receipt set read_until = recorded_at + interval '1 microsecond'`;
    assert.deepEqual(await read(reader, ownerB, newer.lease.fence, newer.fixture.jobs[0]), absent);
    assert.equal(await bodyCount(), 1, "expired receipt physically bounded until the next writer");
    old = newer;
  });

  await t.test("failure after metadata update rolls back both and stale fence cannot publish", async () => {
    const lease = await claim();
    const bad = prepared([103]);
    await admin.unsafe("ALTER TABLE jobsearch_source_stage1.jobicy_detail_receipt ADD CONSTRAINT fixture_denied_row CHECK (external_id <> '103')");
    const failed = await bind(base, db, bad.payload, ownerB).finish(lease, { outcome: "complete", jobs: bad.jobs });
    assert.deepEqual(plain(failed), { kind: "blocked", reason: "unavailable", retryAt: null });
    assert.equal((await base.read(scope)).fence, old.lease.fence);
    assert.equal(await bodyCount(), 1);
    assert.deepEqual(await read(reader, ownerB, lease.fence, bad.jobs[0]), absent);
    await admin.unsafe("ALTER TABLE jobsearch_source_stage1.jobicy_detail_receipt DROP CONSTRAINT fixture_denied_row");
    assert.equal((await base.finish(lease, { outcome: "partial" })).kind, "recorded");
    const good = await publish([104], ownerB);
    const again = prepared([105]);
    assert.equal((await bind(base, db, again.payload, ownerB).finish(lease,
      { outcome: "complete", jobs: again.jobs })).reason, "stale_lease");
    assert.equal((await base.read(scope)).fence, good.lease.fence);
    assert.equal(await bodyCount(), 1);
  });

  await t.test("malformed or oversize details don't persist raw, truncate full text or block valid card publish", async () => {
    const lease = await claim();
    const f = prepared([106, 107, 108, 109, 110]);
    const input = f.jobs.map((row, i) => ({
      externalId: row.externalId, sourceUrl: row.sourceUrl, applicationUrl: row.applicationUrl,
      blocks: [
        [{ kind: "paragraph", text: "Safe." }, { kind: "paragraph" }],
        [{ kind: "paragraph", text: "<b>Fixture HTML</b>" }],
        [{ kind: "paragraph", text: "Email fixture@example.invalid" }],
        [{ kind: "paragraph", text: "x".repeat(32769) }],
        [{ kind: "paragraph", text: "Complete safe fixture text." }],
      ][i],
    }));
    const [saved] = await writer`select jobsearch_source_stage1.finish_jobicy_with_details(${ownerB}::uuid,
      ${lease.fence}::bigint,${JSON.stringify(f.jobs)}::jsonb,${JSON.stringify(input)}::jsonb) as value`;
    assert.equal(saved.value.detailsPublished, 1);
    assert.equal((await base.read(scope)).jobs.length, 5);
    assert.equal(await bodyCount(), 1);
    assert.deepEqual(await read(reader, ownerB, lease.fence, f.jobs[0]), absent);
    assert.equal((await read(reader, ownerB, lease.fence, f.jobs[4])).description.blocks[0].text, "Complete safe fixture text.");
    const cleared = await publish([111], ownerB, undefined);
    assert.equal(cleared.result.detailsPublished, 1);
    const noBody = await publish([112], ownerB, "<p>fixture@example.invalid</p>");
    assert.equal(noBody.result.detailsPublished, 0);
    assert.equal((await base.read(scope)).jobs.length, 1);
    assert.equal(await bodyCount(), 0);
    assert.deepEqual(await read(reader, ownerB, noBody.lease.fence, noBody.fixture.jobs[0]), absent);
  });
  await t.test("ten accepted card rows store at most eight full body receipts", async () => {
    const lease = await claim();
    const f = prepared(Array.from({ length: 10 }, (_, i) => i + 201));
    const details = f.jobs.map(({ externalId, sourceUrl, applicationUrl }) => ({ externalId, sourceUrl, applicationUrl,
      blocks: [{ kind: "paragraph", text: "Safe bounded fixture." }] }));
    const [ack] = await writer`select jobsearch_source_stage1.finish_jobicy_with_details(${ownerB}::uuid,
      ${lease.fence}::bigint,${JSON.stringify(f.jobs)}::jsonb,${JSON.stringify(details)}::jsonb) as value`;
    assert.equal(ack.value.detailsPublished, 8);
    assert.equal((await base.read(scope)).jobs.length, 10);
    assert.equal(await bodyCount(), 8);
    const [stored] = await admin`select sum(octet_length(blocks::text) + octet_length(source_url) + octet_length(application_url) + 128)::int as bytes
      from jobsearch_source_stage1.jobicy_detail_receipt`;
    assert.ok(stored.bytes < 524288);
    assert.deepEqual(await read(reader, ownerB, lease.fence, f.jobs[9]), absent);
  });

});
