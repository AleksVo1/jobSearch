import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import ts from "typescript";

const require = createRequire(import.meta.url);
const caseFile = "../src/features/hr-agent/cases.ts";
function load(file, mocks = {}) {
  const loadedModule = { exports: {} };
  const code = ts.transpileModule(readFileSync(new URL(file, import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const defaultMocks = { "@/lib/auth/identity": { resolveOwnerKey: async key => key ?? "default", getCurrentIdentity: async () => ({ authenticated: false, ownerKey: "default", anonymousOwnerKey: null, user: null }) } };
  vm.runInNewContext(code, { module: loadedModule, exports: loadedModule.exports, require: name => name in mocks ? mocks[name] : name in defaultMocks ? defaultMocks[name] : require(name), Request, Response, URL, Uint8Array, TextDecoder, Date, console });
  return loadedModule.exports;
}
const cases = load(caseFile);
const input = { title: "Reproduced an API calculation defect", category: "api_backend", situation: "The API returned a result inconsistent with the agreed calculation.", action: "I compared the request and response with the documented calculation and reported the exact discrepancy.", result: "The team reproduced the discrepancy and agreed on the expected calculation.", keywords: ["API", "SQL", "api"] };
assert.deepEqual([...cases.caseInputSchema.parse(input).keywords], ["API", "SQL"]);
for (const bad of [{ ...input, category: "other" }, { ...input, result: "  " }, { ...input, action: "" }, { ...input, ownerKey: "other" }, { ...input, id: "supplied" }, { ...input, keywords: Array(21).fill("API") }, { ...input, title: "x".repeat(161) }]) assert.equal(cases.caseInputSchema.safeParse(bad).success, false);
assert.equal(cases.caseUpdateInputSchema.safeParse({}).success, false);
assert.equal(cases.caseUpdateInputSchema.safeParse({ result: "Confirmed through a second independent check." }).success, true);

const ownId = "11111111-1111-4111-8111-111111111111";
const foreignId = "22222222-2222-4222-8222-222222222222";
const generatedId = "33333333-3333-4333-8333-333333333333";
let rows = [
  { ...input, keywords: ["API"], id: ownId, ownerKey: "default", createdAt: new Date("2026-01-01"), updatedAt: new Date("2026-01-01") },
  { ...input, id: foreignId, ownerKey: "foreign", createdAt: new Date("2026-01-01"), updatedAt: new Date("2026-01-01") },
];
const schema = { hrUserCases: Object.fromEntries(["id", "ownerKey", "title", "category", "situation", "action", "result", "keywords", "createdAt", "updatedAt"].map(key => [key, key])) };
let failSchema = true, ddlCalls = 0, mutationCalls = 0;
const matches = (row, condition) => Array.isArray(condition) ? condition.every(item => matches(row, item)) : row[condition.column] === condition.value;
const db = {
  async execute() { ddlCalls++; if (failSchema) throw Error("PRIVATE_DATABASE_FAILURE"); },
  select() { return { from() { return { where(condition) { const query = { orderBy() { return query; }, async limit(limit) { return rows.filter(row => matches(row, condition)).slice(0, limit); } }; return query; } }; } }; },
  insert() { return { values(value) { return { async returning() { mutationCalls++; const row = { ...value, id: generatedId, createdAt: new Date(), updatedAt: new Date() }; rows.push(row); return [row]; } }; } }; },
  update() { return { set(value) { return { where(condition) { return { async returning() { mutationCalls++; const found = rows.filter(row => matches(row, condition)); found.forEach(row => Object.assign(row, value)); return found; } }; } }; } }; },
  delete() { return { where(condition) { return { async returning() { mutationCalls++; const found = rows.filter(row => matches(row, condition)); rows = rows.filter(row => !matches(row, condition)); return found.map(row => ({ id: row.id })); } }; } }; },
};
const service = load("../src/server/services/hr-agent-case-service.ts", {
  "@/features/hr-agent/cases": cases,
  "@/lib/db": { getDb: () => db },
  "@/lib/db/schema": schema,
  "drizzle-orm": { eq: (column, value) => ({ column, value }), and: (...conditions) => conditions, desc: value => value, sql: (strings, ...values) => ({ strings, values }) },
});
await assert.rejects(service.listHrUserCases, /PRIVATE_DATABASE_FAILURE/);
failSchema = false;
assert.equal((await service.listHrUserCases()).length, 1, "A DB failure must allow a later schema retry; foreign cases must stay private");
assert.equal(await service.getHrUserCase(foreignId), null);
assert.equal(await service.updateHrUserCase(foreignId, { title: "Attempted foreign edit" }), null);
assert.equal(await service.deleteHrUserCase(foreignId), false);
assert.equal(rows.find(row => row.id === foreignId).title, input.title);
const beforeInvalid = mutationCalls;
await assert.rejects(() => service.createHrUserCase({ ...input, ownerKey: "foreign" }));
assert.equal(mutationCalls, beforeInvalid, "Invalid service input cannot reach a write");
const created = await service.createHrUserCase(input);
assert.equal(created.id, generatedId);
assert.equal(created.result, input.result, "Qualitative outcomes must be persisted without invented metrics");
assert(!("ownerKey" in created));
assert.equal(rows.find(row => row.id === generatedId).ownerKey, "default");
const updated = await service.updateHrUserCase(generatedId, { result: "The team verified the correction against the original calculation." });
assert.equal(updated.title, input.title, "PATCH must preserve fields that were not supplied");
assert(updated.result.includes("verified"));
assert.equal(await service.deleteHrUserCase(generatedId), true);
assert.equal(await service.getHrUserCase(generatedId), null);
assert.equal(ddlCalls, 4, "Successful schema setup must be reused rather than repeated for every operation");

const next = { NextResponse: { json: (data, options) => new Response(JSON.stringify(data), { ...options, headers: { "Content-Type": "application/json", ...options?.headers } }) } };
const routeMocks = { "next/server": next, "@/features/hr-agent/cases": cases, "@/server/services/hr-agent-case-service": service };
const listRoute = load("../src/app/api/hr-agent/cases/route.ts", routeMocks);
const itemRoute = load("../src/app/api/hr-agent/cases/[id]/route.ts", routeMocks);
const base = "http://localhost/api/hr-agent/cases";
const post = body => new Request(base, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
const get = await listRoute.GET(new Request(base));
assert.equal(get.status, 200);
assert.equal(get.headers.get("Cache-Control"), "no-store");
assert.equal((await get.json()).cases.length, 1);
assert.equal((await listRoute.POST(post({ ...input, ownerKey: "foreign" }))).status, 400);
assert.equal((await listRoute.POST(new Request(base, { method: "POST", body: "{" }))).status, 400);
const oversized = await listRoute.POST(new Request(base + "?language=en", { method: "POST", body: "ї".repeat(40_000) }));
assert.equal(oversized.status, 413, "Byte cap must apply even without Content-Length and before JSON parsing");
assert.equal((await oversized.json()).error, "The case is too large.");
const createdResponse = await listRoute.POST(post({ ...input, language: "en" }));
assert.equal(createdResponse.status, 201);
assert.equal((await createdResponse.json()).case.result, input.result);
const context = id => ({ params: Promise.resolve({ id }) });
assert.equal((await itemRoute.PATCH(new Request(base, { method: "PATCH", body: JSON.stringify({ language: "en" }) }), context(ownId))).status, 400);
assert.equal((await itemRoute.PATCH(new Request(base, { method: "PATCH", body: JSON.stringify({ title: "A revised actual case title" }) }), context(ownId))).status, 200);
assert.equal((await itemRoute.PATCH(new Request(base, { method: "PATCH", body: JSON.stringify({ title: "Unknown case title" }) }), context(foreignId))).status, 404);
assert.equal((await itemRoute.DELETE(new Request(base, { method: "DELETE" }), context("bad-id"))).status, 400);
assert.equal((await itemRoute.DELETE(new Request(base, { method: "DELETE", body: "" }), context(generatedId))).status, 200, "Vercel can expose an empty DELETE body as a stream");
assert.equal((await itemRoute.DELETE(new Request(base, { method: "DELETE" }), context(generatedId))).status, 404);
const failureRoutes = load("../src/app/api/hr-agent/cases/route.ts", { ...routeMocks, "@/server/services/hr-agent-case-service": { ...service, listHrUserCases: async () => { throw Error("PRIVATE_DATABASE_FAILURE"); } } });
const safeFailure = await failureRoutes.GET(new Request(base + "?language=en"));
assert.equal(safeFailure.status, 500);
assert(!(await safeFailure.text()).includes("PRIVATE_DATABASE_FAILURE"));
console.log("HR case bank passed: bounded strict input, qualitative results, deduplicated tags, persistent CRUD, schema retry, ownership isolation, streamed byte limit, 400/404/413/500 handling and safe error messages.");
