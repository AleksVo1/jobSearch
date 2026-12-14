import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { IncomingMessage } from "node:http";
import { Socket } from "node:net";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { createContext, runInContext } from "node:vm";
import ts from "typescript";
import { NodeNextRequest } from "next/dist/server/base-http/node.js";
import { addRequestMeta } from "next/dist/server/request-meta.js";
import { NextRequestAdapter } from "next/dist/server/web/spec-extension/adapters/next-request.js";

const base = resolve(dirname(fileURLToPath(import.meta.url)), "../src/server/connectors");
const permitted = new Set([
  "external-source-stage3/jobicy-pilot-routes.ts", "external-source-stage2/shape.ts",
  "external-source-pilot/handler.ts", "external-source-pilot/detail-handler.ts", "external-source-pilot/details.ts",
  "external-source-pilot/description.ts", "external-source-pilot/project.ts", "external-source-pilot/types.ts",
].map(name => resolve(base, name)));
const modules = new Map();
const vm = createContext({ Request, Response, Headers, URL, URLSearchParams, AbortController,
  TextEncoder, Uint8Array, Buffer, fetch: () => assert.fail("a route may not call fetch"), setTimeout, clearTimeout });
function load(file) {
  assert.ok(permitted.has(file), "handler may not load auth mocks, transports, DB or anything beyond fixed local modules");
  if (modules.has(file)) return modules.get(file);
  const exports = {};
  modules.set(file, exports);
  const { outputText } = ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  runInContext("(function(exports,require){" + outputText + "\n})", vm, { filename: file })(exports,
    name => load(resolve(dirname(file), name + ".ts")));
  return exports;
}
const { createJobicyPilotRoutes } = load(resolve(base, "external-source-stage3/jobicy-pilot-routes.ts"));

const HOST = "http://127.0.0.1:3288";
const ROOT = "/api/sources/pilot";
const LIST = ROOT + "?source=jobicy";
const DETAILS = ROOT + "/details?source=jobicy&id=101&fence=41";
const REFRESH = ROOT + "/jobicy/refresh";
const OWNER = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const NOW = Date.parse("2026-12-14T16:00:00Z");
const RETRY = new Date(NOW + 61_000).toISOString();
const LINK = "https://jobicy.com/jobs/101-fictional?utm_source=fixture";
const JOB = { source: "jobicy", externalId: "101", title: "Fictional QA", company: "Fictional Team",
  sourceUrl: LINK, applicationUrl: LINK, attribution: { label: "Jobicy", distribution: "first_party_private" },
  geography: { target: "UA", providerSignal: "unknown", independentlyConfirmed: false, needsReview: true },
  publishedAt: null, updatedAt: null, expiresAt: null, checkedAt: null, availability: "unknown",
  salary: { min: null, max: null, currency: null, period: null } };
const ROW = { state: "unknown", job: JOB };
const SCOPE = { provider: "jobicy", country: "UA", filter: "qa", version: 1 };
const FEED = { kind: "ready", scope: SCOPE, freshness: "fresh", coverage: "complete", fence: "41",
  snapshotAt: "2026-12-14T15:53:00.456789+00:00", cooldownActive: false, retryAt: null, rows: [ROW] };
const DETAIL = { kind: "detail", row: ROW, detail: { state: "complete", source: "jobicy", externalId: "101",
  sourceUrl: LINK, applicationUrl: LINK, blocks: [{ kind: "paragraph", text: "Fictional full text." }] } };
const OUTCOME = { attempt: "complete", reason: null, retryAt: null,
  view: { freshness: "fresh", fence: "41", snapshotAt: "2026-12-14T15:53:00.456Z", jobs: [JOB] } };
const request = (path, init, host = HOST) => new Request(host + path, init);
const post = (overrides = {}, path = REFRESH, host = HOST) => request(path, { method: "POST",
  headers: { Origin: host, "Sec-Fetch-Site": "same-origin" }, ...overrides }, host);
const plain = object => JSON.parse(JSON.stringify(object));

function setup({ budgetMs, binding = true } = {}) {
  const seen = [];
  const env = { NODE_ENV: "development", JOB_SEARCH_LOCAL_SOURCE_PILOT: "true", JOB_SEARCH_LOCAL_SOURCE_PILOT_OWNER: OWNER,
    JOB_SEARCH_LOCAL_JOBICY_REFRESH: "true" };
  const state = { identity: {authenticated: true, ownerKey: OWNER, user: {id: OWNER}}, list: FEED,
    detail: DETAIL, refresh: OUTCOME, seen, env };
  const access = { environment: () => env, identity: async () => { seen.push("identity"); return state.identity; },
    now: () => NOW, ...(budgetMs && { budgetMs }) };
  const ports = {
    async list(signal) {
      assert.equal(signal.aborted, false); seen.push("list");
      return typeof state.list === "function" ? state.list(signal) : state.list;
    },
    async detail(key, signal) {
      assert.equal(signal.aborted, false); assert.ok(Object.isFrozen(key)); seen.push(["detail", plain(key)]);
      return typeof state.detail === "function" ? state.detail(signal) : state.detail;
    },
    async refresh(signal) {
      assert.equal(signal.aborted, false); seen.push("refresh");
      return typeof state.refresh === "function" ? state.refresh(signal) : state.refresh;
    },
  };
  const routes = createJobicyPilotRoutes(access, binding ? ports : undefined);
  return { routes, ...state, state, access, ports };
}

const work = seen => seen.filter(item => item !== "identity");
function check(res, status) {
  assert.equal(res.status, status);
  assert.equal(res.headers.get("cache-control"), "private, no-store");
  assert.equal(res.headers.get("x-robots-tag"), "noindex, nofollow, noarchive");
  assert.equal(res.headers.get("x-content-type-options"), "nosniff");
  assert.equal(res.headers.get("access-control-allow-origin"), null);
  return res;
}

test("default/unbound with flags ON: preserves old unconfigured reads; new detail and refresh don't exist", async () => {
  const s = setup({ binding: false });
  const list = check(await s.routes.list(request(LIST)), 503);
  assert.equal((await list.json()).issue, "reader_not_configured");
  check(await s.routes.details(request(ROOT + "/details?source=jobicy&id=101")), 503);
  check(await s.routes.details(request(DETAILS)), 404);
  check(await s.routes.refresh(post()), 404);
  check(await s.routes.refresh(request(REFRESH)), 404);
  assert.deepEqual(s.seen, ["identity", "identity"]);
});

test("an incomplete port set never exposes a new read or refresh", async () => {
  const s = setup();
  const incomplete = createJobicyPilotRoutes(s.access, { list: s.ports.list, detail: s.ports.detail });
  check(await incomplete.list(request(LIST)), 503);
  check(await incomplete.details(request(DETAILS)), 404);
  check(await incomplete.refresh(post()), 404);
  assert.deepEqual(work(s.seen), []);
});

test("development owner flag, verified owner ID and loopback apply consistently before repo hooks", async () => {
  for (const config of [{ NODE_ENV: "production" }, { VERCEL: "1" }, { VERCEL_ENV: "preview" },
    { JOB_SEARCH_LOCAL_SOURCE_PILOT: "false" }, { JOB_SEARCH_LOCAL_SOURCE_PILOT_OWNER: "" }]) {
    const s = setup();
    Object.assign(s.env, config);
    check(await s.routes.list(request(LIST)), 404);
    check(await s.routes.details(request(DETAILS)), 404);
    check(await s.routes.refresh(post()), 404);
    assert.deepEqual(s.seen, []);
  }
  const s = setup();
  check(await s.routes.list(request(LIST, {}, "https://example.invalid")), 404);
  check(await s.routes.details(request(DETAILS, {}, "https://example.invalid")), 404);
  check(await s.routes.refresh(post({}, REFRESH, "https://example.invalid")), 404);
  assert.deepEqual(s.seen, []);
});

test("guest and verified non-owner variants cannot reach any repository method", async () => {
  for (const [identity, status] of [
    [{authenticated:false, ownerKey:"default", user:null}, 401],
    [{authenticated:true, ownerKey:OTHER, user:{id:OTHER}}, 404],
    [{authenticated:true, ownerKey:OWNER, user:{id:OTHER}}, 404],
    [{authenticated:true, ownerKey:OTHER, user:{id:OWNER}}, 404],
  ]) {
    const s = setup();
    s.state.identity = identity;
    check(await s.routes.list(request(LIST)), status);
    check(await s.routes.details(request(DETAILS)), status);
    check(await s.routes.refresh(post()), status);
    assert.deepEqual(work(s.seen), []);
  }
});

test("Jobicy cache list: one read, exact scope and private stale/empty/ready DTO; no refresh", async () => {
  const s = setup();
  let out = check(await s.routes.list(request(LIST + "&country=UA&filter=qa")), 200);
  assert.deepEqual(await out.json(), FEED);
  s.state.list = { ...FEED, freshness: "stale", coverage: "unknown" };
  out = check(await s.routes.list(request(LIST)), 200);
  assert.equal((await out.json()).freshness, "stale");
  s.state.list = { ...FEED, rows: [] };
  out = check(await s.routes.list(request(LIST)), 200);
  assert.deepEqual((await out.json()).rows, []);
  assert.deepEqual(work(s.seen), ["list", "list", "list"]);
});

test("unknown/duplicate list params rejected; Himalayas preserves old behavior with no Jobicy hook", async () => {
  const s = setup();
  for (const suffix of ["&source=jobicy", "&country=US", "&filter=manual-qa", "&q=qa", "&owner=x"]) {
    check(await s.routes.list(request(LIST + suffix)), 400);
  }
  check(await s.routes.list(request(ROOT + "?source=himalayas")), 503);
  assert.deepEqual(work(s.seen), []);
});

test("detail reads forward only exact provider, id, fence and one signal; no raw snapshot or owner is accepted", async () => {
  const s = setup();
  for (const path of [DETAILS + "&id=102", DETAILS + "&snapshotAt=123", DETAILS.replace("fence=41", "fence=0"),
    DETAILS.replace("fence=41", "fence=9223372036854775808"), DETAILS.replace("id=101", "id=001")]) {
    check(await s.routes.details(request(path)), 400);
  }
  const res = check(await s.routes.details(request(DETAILS)), 200);
  assert.deepEqual(await res.json(), DETAIL);
  assert.deepEqual(work(s.seen), [["detail", { source: "jobicy", externalId: "101", fence: "41" }]]);
});

test("detail plain missing text retains original link, while snapshot fence change and not listed are distinct", async () => {
  const s = setup();
  s.state.detail = { kind: "unavailable", reason: "body_unavailable", row: ROW };
  const b = await check(await s.routes.details(request(DETAILS)), 200).json();
  assert.equal(b.reason, "body_unavailable");
  assert.equal(b.row.job.sourceUrl, LINK);
  assert.equal(Object.hasOwn(b, "detail"), false);
  for (const [reason, status] of [["snapshot_changed", 409], ["not_listed", 404], ["snapshot_unavailable", 503]]) {
    s.state.detail = { kind: "unavailable", reason };
    check(await s.routes.details(request(DETAILS)), status);
  }
  assert.equal(work(s.seen).every(entry => entry[0] === "detail"), true);
});

test("refresh-off flag does not affect valid read; no running job or implicit GET/HEAD/OPTIONS", async () => {
  const s = setup();
  delete s.env.JOB_SEARCH_LOCAL_JOBICY_REFRESH;
  check(await s.routes.list(request(LIST)), 200);
  check(await s.routes.refresh(post()), 404);
  for (const method of ["GET", "HEAD", "OPTIONS", "PUT", "PATCH", "DELETE"]) {
    s.env.JOB_SEARCH_LOCAL_JOBICY_REFRESH = "true";
    assert.equal(check(await s.routes.refresh(request(REFRESH, { method })), 405).headers.get("allow"), "POST");
  }
  for (const target of [["list", LIST], ["details", DETAILS]]) {
    assert.equal(check(await s.routes[target[0]](request(target[1], { method: "POST" })), 405).headers.get("allow"), "GET");
  }
  assert.deepEqual(work(s.seen), ["list"]);
});

test("a verified owner refresh requires exact same-origin Origin and consistent Fetch Metadata", async () => {
  const s = setup();
  for (const headers of [{}, { Origin: "null" }, { Origin: "http://127.0.0.1:3289" },
    { Origin: HOST, "Sec-Fetch-Site": "same-site" }, { Origin: HOST, "Sec-Fetch-Site": "cross-site" }]) {
    check(await s.routes.refresh(post({ headers })), 403);
  }
  assert.deepEqual(work(s.seen), []);
  check(await s.routes.refresh(post({ headers: { Origin: HOST } })), 200);
  assert.deepEqual(work(s.seen), ["refresh"]);
});

test("manual action is bodyless and queryless; headers alone do not make a nonempty stream acceptable", async () => {
  const s = setup();
  check(await s.routes.refresh(post({ body: "{}" })), 400);
  check(await s.routes.refresh(post({ body: "fixture bytes", headers: {
    Origin: HOST, "Sec-Fetch-Site": "same-origin", "Content-Length": "0",
  } })), 400);
  const declaredBody = post({ body: "{}", headers: { Origin: HOST, "Content-Length": "2" } });
  check(await s.routes.refresh(declaredBody), 400);
  assert.equal(declaredBody.bodyUsed, false, "reject known nonempty lengths without reading");
  const chunked = post({ headers: { Origin: HOST, "Transfer-Encoding": "chunked" } });
  check(await s.routes.refresh(chunked), 400);
  const wrongOrigin = post({ body: "{}", headers: { Origin: "http://127.0.0.1:3289" } });
  check(await s.routes.refresh(wrongOrigin), 403);
  assert.equal(wrongOrigin.bodyUsed, false, "origin gate still precedes stream inspection");
  check(await s.routes.refresh(post({}, REFRESH + "?filter=qa")), 400);
  assert.deepEqual(work(s.seen), []);
});

test("an unsettled empty-stream check aborts within the existing request budget and never calls the writer", async () => {
  const s = setup({ budgetMs: 30 });
  let canceled = false;
  const stream = new ReadableStream({ cancel() { canceled = true; } });
  const res = check(await s.routes.refresh(post({ body: stream, duplex: "half" })), 503);
  assert.equal((await res.json()).code, "unavailable");
  assert.equal(canceled, true);
  assert.deepEqual(work(s.seen), []);
});

test("the installed Next Node adapter's wrapped but truly empty owner POST is accepted", async () => {
  const synthetic = setup();
  // Exact launcher origin is deliberately canonical in browser, raw Host,
  // Origin, and Next. No listener, outbound connection, or authentication change.
  const origin = "http://localhost:3288";
  for (const contentLength of [undefined, "0"]) {
    const raw = new IncomingMessage(new Socket());
    raw.method = "POST";
    raw.url = REFRESH;
    raw.headers = { host: "localhost:3288", origin, "sec-fetch-site": "same-origin",
      ...(contentLength && { "content-length": contentLength }) };
    addRequestMeta(raw, "initURL", origin + REFRESH);
    raw.push(null); // EOF on the Node message, not an empty JSON object.
    const actual = NextRequestAdapter.fromNodeNextRequest(new NodeNextRequest(raw), new AbortController().signal);
    assert.equal(actual.url, origin + REFRESH);
    assert.equal(actual.headers.get("origin"), origin);
    assert.notEqual(actual.body, null, "Next wraps even an empty HTTP POST in a body stream");
    try {
      check(await synthetic.routes.refresh(actual), 200);
    } finally { raw.destroy(); }
  }
  assert.deepEqual(work(synthetic.seen), ["refresh", "refresh"]);
});

test("one legitimate manual POST has a minimal response and exactly one refresh call", async () => {
  const s = setup();
  const res = check(await s.routes.refresh(post()), 200);
  assert.deepEqual(await res.json(), { scope: { source: "jobicy", country: "UA", filter: "qa", version: 1 }, attempt: "complete" });
  assert.deepEqual(work(s.seen), ["refresh"]);
});

test("backoff returns Retry-After without retry, pending and ambiguous results never look complete", async () => {
  const s = setup();
  s.state.refresh = { ...OUTCOME, attempt: "backoff", reason: "provider_throttle", retryAt: RETRY };
  assert.equal(check(await s.routes.refresh(post()), 429).headers.get("retry-after"), "61");
  s.state.refresh = { ...OUTCOME, attempt: "backoff", reason: "provider_throttle", retryAt: null };
  assert.equal(check(await s.routes.refresh(post()), 429).headers.get("retry-after"), null);
  s.state.refresh = { ...OUTCOME, attempt: "blocked", reason: "pending" };
  assert.equal((await check(await s.routes.refresh(post()), 409).json()).attempt, "pending");
  s.state.refresh = { ...OUTCOME, attempt: "interrupted", reason: "finish_unconfirmed" };
  assert.equal((await check(await s.routes.refresh(post()), 503).json()).attempt, "unconfirmed");
  s.state.refresh = { ...OUTCOME, attempt: "partial", reason: "page_budget" };
  assert.equal((await check(await s.routes.refresh(post()), 200).json()).attempt, "partial");
  assert.deepEqual(work(s.seen), ["refresh", "refresh", "refresh", "refresh", "refresh"]);
});

test("read throttled/unavailable never enters refresh", async () => {
  const s = setup();
  s.state.list = { kind:"unavailable",reason:"backoff",retryAt:RETRY };
  assert.equal(check(await s.routes.list(request(LIST)), 429).headers.get("retry-after"), "61");
  s.state.list = { kind:"unavailable",reason:"snapshot_unavailable",retryAt:null };
  check(await s.routes.list(request(LIST)), 503);
  s.state.list = { kind: "off" };
  check(await s.routes.list(request(LIST)), 404);
  assert.deepEqual(work(s.seen), ["list", "list", "list"]);
});

test("refresh timeout aborts its one injected port and ignores a late successful receipt", async () => {
  const s = setup({ budgetMs: 20 });
  let signal, finish;
  s.state.refresh = value => { signal = value; return new Promise(resolve => { finish = resolve; }); };
  const res = check(await s.routes.refresh(post()), 503);
  assert.equal((await res.json()).attempt, "unconfirmed");
  assert.equal(signal.aborted, true);
  finish(OUTCOME);
  await Promise.resolve();
  assert.deepEqual(work(s.seen), ["refresh"]);
});

test("pre-aborted/cancelled request does not start storage or do a retry", async () => {
  const s = setup();
  const aborter = new AbortController();
  aborter.abort();
  check(await s.routes.list(request(LIST, {signal: aborter.signal})), 408);
  check(await s.routes.refresh(post({signal: aborter.signal})), 408);
  assert.deepEqual(s.seen, []);
});

test("app entrypoints share one real identity mount and export only gated methods; no default repo configured", () => {
  const full = name => readFileSync(resolve(base, name), "utf8");
  const runtime = full("external-source-stage3/jobicy-pilot-runtime.ts");
  assert.match(runtime, /import \{ getCurrentIdentity \} from "@\/lib\/auth\/identity"/);
  assert.match(runtime, /createJobicyLocalMount\(\{\s*environment: \(\) => process\.env,\s*identity: getCurrentIdentity,\s*\}\);/);
  assert.doesNotMatch(runtime, /createJobicyCacheRead|createJobicyTransport|createJobicyFixtureRefresh|getDb|fetch\(/);
  for (const [suffix, branch] of [["/route.ts","list"], ["/details/route.ts","details"], ["/jobicy/refresh/route.ts","refresh"]]) {
    const route = full("../../app/api/sources/pilot" + suffix);
    assert.ok(route.includes("const handle = jobicyPilotRoutes." + branch));
    for (const method of ["GET","HEAD","OPTIONS","POST","PUT","PATCH","DELETE"]) assert.ok(route.includes("export const " + method + " = handle;"));
  }
});
