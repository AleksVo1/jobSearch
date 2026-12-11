import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import ts from "typescript";

const require = createRequire(import.meta.url);
const mocks = {};
function load(file) {
  const mod = { exports: {} };
  const code = ts.transpileModule(readFileSync(new URL(file, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(code, {
    module: mod, exports: mod.exports, Request, Response, console,
    require: id => mocks[id] ?? require(id),
  });
  return mod.exports;
}

let authenticated = false;
let identityCalls = 0;
mocks["next/server"] = { NextResponse: { json: (body, options) => Response.json(body, options) } };
mocks["@/lib/supabase/config"] = { getSupabasePublicConfig: () => ({}) };
mocks["@/lib/auth/identity"] = { getCurrentIdentity: async () => {
  identityCalls++;
  return { authenticated, ownerKey: "user" };
} };
const { guardApiRoute, resetApiRateLimitStore } = load("../src/lib/security/api-guard.ts");
const request = new Request("https://example.test", { headers: { "x-forwarded-for": "192.0.2.1" } });
const options = { bucket: "test", limit: 1, windowMs: 60000, requireAuthIfConfigured: true };
assert.equal((await guardApiRoute(request, options)).status, 401);
authenticated = true;
assert.equal(await guardApiRoute(request, options), null);
const blocked = await guardApiRoute(request, options);
assert.equal(blocked.status, 429);
assert(Number(blocked.headers.get("Retry-After")) > 0);
resetApiRateLimitStore();
const callsBefore = identityCalls;
const authOptions = { ...options, requireAuthIfConfigured: false, rateLimitByIpOnly: true };
assert.equal(await guardApiRoute(request, authOptions), null);
assert.equal((await guardApiRoute(request, authOptions)).status, 429);
assert.equal(identityCalls, callsBefore, "Pre-login throttling must not depend on a guest cookie");

mocks["@/lib/db/schema"] = load("../src/lib/db/schema.ts");
const { PgDialect } = require("drizzle-orm/pg-core");
const dialect = new PgDialect();
let queries = [];
let existing = [];
let failCopy = false;
mocks["@/lib/db"] = { getDb: () => ({ transaction: async callback => callback({
  execute: async query => {
    const compiled = dialect.sqlToQuery(query);
    queries.push(compiled);
    if (compiled.sql.includes('select "target_owner_key"')) return existing;
    if (compiled.sql.includes("to_regclass")) return [{ table: compiled.params[0] }];
    if (failCopy && compiled.sql.includes('insert into "companies"')) throw new Error("copy failed");
    return [];
  },
}) }) };
const { claimOwnerData } = load("../src/server/services/owner-data-claim-service.ts");
await claimOwnerData("guest", "account");
const statements = queries.map(query => query.sql);
for (const table of ["companies", "notifications", "hidden_vacancies", "saved_vacancies", "english_user_progress", "english_mistake_bank", "cover_letters", "hr_job_analyses", "application_pipeline_events", "application_submission_snapshots"]) {
  const copy = statements.findIndex(sql => sql.includes(`insert into "${table}"`));
  const cleanup = statements.findIndex(sql => sql.includes(`delete from "${table}"`));
  assert(copy >= 0 && cleanup > copy, `${table}: copy precedes cleanup`);
  assert(statements[copy].includes("on conflict do nothing"));
}
assert(statements.findIndex(sql => sql.includes('set "application_id"')) < statements.findIndex(sql => sql.includes("delete from applications")));
assert(queries[0].params.includes("guest") && !queries[0].params.includes("account"), "Lock source independently of target");
queries = [];
existing = [{ target_owner_key: "account" }];
await claimOwnerData("guest", "account");
assert(!queries.some(q => q.sql.includes("delete from")));
await assert.rejects(() => claimOwnerData("guest", "other"));
existing = [];
queries = [];
failCopy = true;
await assert.rejects(() => claimOwnerData("guest", "account"));
assert(!queries.some(q => q.sql.includes('delete from "companies"')), "Do not clean up after failed copy");
console.log("Guard and owner-claim SQL contract checks passed (mock DB).");
