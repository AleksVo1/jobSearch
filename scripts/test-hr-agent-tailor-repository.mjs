import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import ts from "typescript";
const require = createRequire(import.meta.url);
const mocks = { "@/lib/auth/identity": { resolveOwnerKey: async key => key ?? "default", getCurrentIdentity: async () => ({ authenticated: false, ownerKey: "default", anonymousOwnerKey: null, user: null }) } };
function load(path) {
  const mod = { exports: {} };
  const code = ts.transpileModule(readFileSync(new URL(path, import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
  vm.runInNewContext(code, { module: mod, exports: mod.exports, require: id => Object.hasOwn(mocks, id) ? mocks[id] : require(id), structuredClone, console, Date });
  return mod.exports;
}
const domain = load("../src/features/hr-agent/tailoring.ts");
const types = load("../src/features/resume-builder/types.ts");
mocks["@/features/resume-builder/types"] = types;
const schemas = load("../src/features/resume-builder/schemas.ts");
mocks["@/features/hr-agent/tailoring"] = domain;
mocks["@/features/resume-builder/schemas"] = schemas;
const uuid = n => `${String(n).padStart(8, "0")}-1111-4111-8111-111111111111`;
const sourceId = uuid(1), sourceVersionId = uuid(2), previewId = uuid(3), caseId = uuid(4);
const data = schemas.resumeBuilderDataSchema.parse({ ...structuredClone(types.emptyResumeBuilderData), summary: "QA Engineer with API testing experience.", personalInfo: { ...types.emptyResumeBuilderData.personalInfo, firstName: "Test", lastName: "Candidate", jobTitle: "QA Engineer" }, workExperience: [{ id: "job-one", company: "Source Company", position: "QA Engineer", startDate: "2023-01", endDate: "", isCurrent: true, bullets: ["Tested API using Postman.", "Reviewed SQL queries."], technologies: ["Postman", "SQL"] }] });
const hash = value => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const original = { id: sourceId, ownerKey: "default", title: "Original CV", templateId: "ats-classic", targetRole: "QA Engineer", activeVersionId: sourceVersionId, status: "active" };
const basePreview = { preview: { id: previewId, version: domain.HR_TAILOR_VERSION, inputHash: "a".repeat(64), sourceHash: "b".repeat(64), generatedAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 3600000).toISOString(), model: "test", draftLanguage: "en", source: { resume: { id: sourceId, source: "builder", title: "Original CV" }, sourceHash: "b".repeat(64), summary: data.summary, vacancy: { id: null, title: "QA Engineer", company: "Target Company" }, jobs: [], canSave: true }, items: [{ id: "summary", kind: "summary", experienceId: null, bulletIndex: null, before: data.summary, after: "QA Engineer focused on API testing.", evidence: [] }, { id: "bullet_0", kind: "bullet", experienceId: "job-one", bulletIndex: 0, before: data.workExperience[0].bullets[0], after: "Tested API responses with Postman before release.", evidence: [] }] }, base: { documentId: sourceId, versionId: sourceVersionId, dataHash: hash(data), templateId: "ats-classic", title: "Original CV", targetRole: "QA Engineer" }, caseSnapshots: [{ id: caseId, updatedAt: "2026-01-01T00:00:00.000Z" }] };
let docs = [structuredClone(original)], versions = [{ id: sourceVersionId, documentId: sourceId, ownerKey: "default", data }], previews = [], cases = [{ id: caseId, ownerKey: "default", updatedAt: new Date("2026-01-01T00:00:00.000Z") }];
let failSchema = true, ddlCount = 0, generated = 20, failVersionInsert = false, locks = [];
const table = name => Object.assign({ table: name }, Object.fromEntries(["id", "ownerKey", "inputHash", "sourceDocumentId", "preview", "expiresAt", "savedDocumentId", "savedVersionId", "appliedItemIds", "title", "targetRole", "activeVersionId", "updatedAt"].map(column => [column, { table: name, column }])));
const dbSchema = { hrResumeTailorPreviews: table("previews"), resumeBuilderDocuments: table("docs"), resumeBuilderVersions: table("versions") };
mocks["@/lib/db/schema"] = dbSchema;
mocks["drizzle-orm"] = { and: (...conditions) => conditions, eq: (column, value) => ({ column, value }), sql: (strings, ...values) => ({ strings, values }) };
const match = (row, condition) => Array.isArray(condition) ? condition.every(item => match(row, item)) : row[condition.column.column] === condition.value;
function collection(name) { return name === "docs" ? docs : name === "versions" ? versions : previews; }
const db = {
  async execute(query) {
    const text = query.strings.join("?"); const values = query.values;
    if (/CREATE /.test(text)) { ddlCount++; if (failSchema) throw Error("PRIVATE_DDL_FAILURE"); return []; }
    if (text.includes('FROM "hr_resume_tailor_previews"')) {
      if (text.includes('FOR UPDATE')) { locks.push("preview"); return previews.filter(x => x.id === values[0] && x.ownerKey === values[1]); }
      return previews.filter(x => x.ownerKey === values[0] && x.inputHash === values[1] && x.expiresAt > new Date()).slice(-5).reverse().map(x => ({ preview: x.preview }));
    }
    if (text.includes('INNER JOIN "resume_builder_versions"')) return docs.filter(x => x.id === values[2] && x.ownerKey === values[3] && versions.some(v => v.id === values[0] && v.documentId === x.id && v.ownerKey === values[1]));
    if (text.includes('FROM "resume_builder_documents"')) { locks.push("source"); return docs.filter(x => x.id === values[0] && x.ownerKey === values[1]); }
    if (text.includes('FROM "resume_builder_versions"')) return versions.filter(x => x.id === values[0] && x.documentId === values[1] && x.ownerKey === values[2]);
    if (text.includes('FROM "hr_user_cases"')) { locks.push("case"); return cases.filter(x => x.id === values[0] && x.ownerKey === values[1]); }
    throw Error("Unexpected SQL " + text);
  },
  insert(table) { return { values(value) { let inserted; function run() { if (table.table === "versions" && failVersionInsert) throw Error("PRIVATE_WRITE_FAILURE"); if (!inserted) { inserted = { ...value, id: value.id ?? uuid(generated++) }; if (table.table === "previews") Object.assign(inserted, { savedDocumentId: null, savedVersionId: null, appliedItemIds: null }); collection(table.table).push(inserted); } return [inserted]; } return { then(done, rejected) { return Promise.resolve().then(run).then(done, rejected); }, async returning() { return run(); } }; } }; },
  update(table) { return { set(value) { return { async where(condition) { collection(table.table).filter(row => match(row, condition)).forEach(row => Object.assign(row, value)); } }; } }; },
  transaction(operation) {
    const pending = queue.then(async () => { const snapshot = structuredClone({ docs, versions, previews, cases }); try { return await operation(db); } catch (error) { ({ docs, versions, previews, cases } = snapshot); throw error; } }); queue = pending.catch(() => {}); return pending;
  },
};
let queue = Promise.resolve();
mocks["@/lib/db"] = { getDb: () => db };
const repository = load("../src/server/services/hr-agent-tailor-repository.ts");
await assert.rejects(() => repository.storeHrTailorPreview(basePreview), /PRIVATE_DDL_FAILURE/);
failSchema = false; await repository.storeHrTailorPreview(basePreview); assert.equal(ddlCount, 3, "Schema setup retries once, then completes both DDL statements");
assert.equal((await repository.getHrTailorPreviewByHash(basePreview.preview.inputHash)).preview.id, previewId);
assert.equal(await repository.getHrTailorPreviewByHash("bad-hash"), null);
previews[0].ownerKey = "foreign"; assert.equal(await repository.getHrTailorPreviewByHash(basePreview.preview.inputHash), null); await assert.rejects(() => repository.applyStoredHrTailorPreview(previewId, ["summary"]), /HR_TAILOR_NOT_FOUND/); previews[0].ownerKey = "default";
await assert.rejects(() => repository.applyStoredHrTailorPreview(previewId, ["bullet_99"]), /HR_TAILOR_INVALID_ITEMS/);
await assert.rejects(() => repository.applyStoredHrTailorPreview(previewId, ["summary", "summary"]), /HR_TAILOR_INVALID_ITEMS/);
previews[0].expiresAt = new Date(Date.now() - 1000); await assert.rejects(() => repository.applyStoredHrTailorPreview(previewId, ["summary"]), /HR_TAILOR_EXPIRED/); previews[0].expiresAt = new Date(basePreview.preview.expiresAt);
previews[0].preview.base = null; await assert.rejects(() => repository.applyStoredHrTailorPreview(previewId, ["summary"]), /HR_TAILOR_PDF_REQUIRES_IMPORT/); previews[0].preview.base = structuredClone(basePreview.base);
docs[0].activeVersionId = uuid(99); await assert.rejects(() => repository.applyStoredHrTailorPreview(previewId, ["summary"]), /HR_TAILOR_STALE/); docs[0].activeVersionId = sourceVersionId;
versions[0].data = { ...data, summary: "Edited since preview" }; await assert.rejects(() => repository.applyStoredHrTailorPreview(previewId, ["summary"]), /HR_TAILOR_STALE/); versions[0].data = data;
const originalCases = structuredClone(cases); cases = []; await assert.rejects(() => repository.applyStoredHrTailorPreview(previewId, ["summary"]), /HR_TAILOR_STALE/); cases = originalCases;
cases[0].updatedAt = new Date("2026-02-01"); await assert.rejects(() => repository.applyStoredHrTailorPreview(previewId, ["summary"]), /HR_TAILOR_STALE/); cases[0].updatedAt = new Date("2026-01-01");
failVersionInsert = true; await assert.rejects(() => repository.applyStoredHrTailorPreview(previewId, ["summary"]), /PRIVATE_WRITE_FAILURE/); assert.equal(docs.length, 1, "Transaction rollback cannot leave a partial company document"); assert.equal(previews[0].savedDocumentId, null); failVersionInsert = false;
locks = [];
const [created, replay] = await Promise.all([repository.applyStoredHrTailorPreview(previewId, ["summary", "bullet_0"]), repository.applyStoredHrTailorPreview(previewId, ["bullet_0", "summary"])]);
assert.deepEqual(locks.slice(0, 3), ["preview", "source", "case"]);
assert.equal(created.replayed, false); assert.equal(replay.replayed, true); assert.equal(created.documentId, replay.documentId); assert.equal(docs.length, 2); assert.equal(versions.length, 2);
assert.deepEqual(docs[0], original, "Original document stays byte-for-byte unchanged"); assert.deepEqual(versions[0].data, data);
const tailored = versions.find(x => x.id === created.versionId); assert.equal(tailored.source, "tailored_to_vacancy"); assert.equal(tailored.data.summary, basePreview.preview.items[0].after); assert.equal(tailored.data.workExperience[0].bullets[0], basePreview.preview.items[1].after); assert.equal(tailored.data.workExperience[0].bullets[1], data.workExperience[0].bullets[1]); assert.equal(tailored.data.workExperience[0].position, data.workExperience[0].position); assert.equal(tailored.data.workExperience[0].company, data.workExperience[0].company); assert.equal(docs[1].status, "draft"); assert.equal(docs[1].activeVersionId, created.versionId);
previews[0].expiresAt = new Date(0); previews[0].preview.preview.expiresAt = new Date(0).toISOString(); assert.equal((await repository.applyStoredHrTailorPreview(previewId, ["summary", "bullet_0"])).replayed, true, "An already successful identical request stays idempotent after expiry");
await assert.rejects(() => repository.applyStoredHrTailorPreview(previewId, ["summary"]), /HR_TAILOR_CONFLICT/);
docs = docs.filter(x => x.id !== created.documentId); await assert.rejects(() => repository.applyStoredHrTailorPreview(previewId, ["summary", "bullet_0"]), /HR_TAILOR_CONFLICT/);
assert(locks.includes("preview") && locks.includes("source") && locks.includes("case")); assert.equal(ddlCount, 3, "Completed schema setup is reused");
console.log("Tailor repository passed: persistent preview ownership, schema retry, expiry, selected-item validation, source/version/data and case freshness, atomic rollback, isolated company draft, unchanged chronology, row-lock ordering and duplicate-submit idempotency.");
