import assert from "node:assert/strict";
import { AsyncLocalStorage } from "node:async_hooks";
import { readFileSync } from "node:fs";
import { setImmediate } from "node:timers/promises";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";

const ROOT = new URL("../", import.meta.url);
const PILOT = "src/server/connectors/external-source-pilot/";
const STAGE3 = "src/server/connectors/external-source-stage3/";
const REFRESH_ROUTE = "src/app/api/sources/pilot/jobicy/refresh/route.ts";
const ROUTE = "src/app/api/sources/pilot/route.ts";
const OWNER = "a0000000-0000-4000-8000-000000000001";
const OTHER = "a0000000-0000-4000-8000-000000000002";
const AUTHENTICATED = { authenticated: true, ownerKey: OWNER, user: { id: OWNER } };
const GUEST = { authenticated: false, ownerKey: "anonymous:a0000000-0000-4000-8000-000000000003", user: null };
const ENV = {
  NODE_ENV: "development",
  JOB_SEARCH_LOCAL_SOURCE_PILOT: "true",
  JOB_SEARCH_LOCAL_SOURCE_PILOT_OWNER: OWNER,
};
const NOW = new Date("2026-12-14T14:30:00Z").valueOf();
const WHEN = "2026-12-14T14:00:00.000Z";
const BASE = "http://127.0.0.1/api/sources/pilot";
const DEFAULT_SCOPE = { source: "jobicy", country: "UA", filter: "qa" };

const compiled = new Map();
function fixture({ env = ENV, identity = AUTHENTICATED, response, readers, budgetMs } = {}) {
  const seen = { identity: 0, reads: [], fetch: 0 };
  const envFn = () => env;
  const identityFn = async () => {
    seen.identity++;
    return typeof identity === "function" ? identity() : identity;
  };
  const instances = new Map();
  const tracingReader = typeof response === "undefined" ? undefined : async (scope, signal) => {
    seen.reads.push({ scope: JSON.parse(JSON.stringify(scope)), signal });
    return typeof response === "function" ? response(scope, signal) : response;
  };
  const envSandbox = {
    AbortController, AbortSignal, Request, Response, Headers, URL, TextEncoder, setTimeout, clearTimeout,
    process: { env }, fetch() { seen.fetch++; throw new Error("No network is permitted"); },
  };
  function load(file) {
    if (instances.has(file)) return instances.get(file);
    if (!compiled.has(file)) compiled.set(file, ts.transpileModule(readFileSync(new URL(file, ROOT), "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText);
    const exports = {};
    instances.set(file, exports);
    runInNewContext(compiled.get(file), {
      ...envSandbox, exports,
      require(name) {
        if (name === "@/lib/auth/identity") return { getCurrentIdentity: identityFn };
        if (name === "server-only") return {};
        if (name === "node:async_hooks") return { AsyncLocalStorage };
        if (name === "next/headers") return { headers: async () => new Headers({host:"127.0.0.1"}) };
        if (name.startsWith("@/server/connectors/external-source-pilot/")) return load(PILOT + name.split("/").at(-1) + ".ts");
        if (name === "@/server/connectors/external-source-stage3/jobicy-pilot-runtime") return load(STAGE3 + "jobicy-pilot-runtime.ts");
        if (file === STAGE3 + "jobicy-pilot-runtime.ts" && name === "./jobicy-pilot-local-mount") return load(STAGE3 + "jobicy-pilot-local-mount.ts");
        if (file === STAGE3 + "jobicy-pilot-local-mount.ts" && name === "./jobicy-pilot-routes") return load(STAGE3 + "jobicy-pilot-routes.ts");
        if (file === STAGE3 + "jobicy-pilot-local-mount.ts" && name === "./jobicy-disposable-request-context") return load(STAGE3 + "jobicy-disposable-request-context.ts");
        if (file === STAGE3 + "jobicy-pilot-local-mount.ts" && name === "./jobicy-pilot-compose") return {composeJobicyPilotRuntime:()=>assert.fail("no grant")};
        if (file === STAGE3 + "jobicy-pilot-local-mount.ts" && name === "./jobicy-utc-read-session") return {createJobicyUtcReadSession:()=>assert.fail("no grant")};
        if (file === STAGE3 + "jobicy-pilot-routes.ts") {
          if (name === "../external-source-pilot/handler") return load(PILOT + "handler.ts");
          if (name === "../external-source-pilot/detail-handler") return load(PILOT + "detail-handler.ts");
          if (name === "../external-source-stage2/shape") return load("src/server/connectors/external-source-stage2/shape.ts");
        }
        if (["./types", "./project", "./description", "./details", "./handler"].includes(name)) return load(PILOT + name.slice(2) + ".ts");
        throw new Error("Unexpected dependency: " + name);
      },
    });
    return exports;
  }
  const { createSourcePilotHandler } = load(PILOT + "handler.ts");
  const handler = createSourcePilotHandler({
    environment: envFn, identity: identityFn,
    readers: readers ?? (tracingReader ? { jobicy: tracingReader, himalayas: tracingReader } : undefined),
    now: () => NOW, budgetMs,
  });
  const run = (search = "?source=jobicy", init, base = BASE) => handler(new Request(base + search, init));
  return { load, handler, run, seen };
}

function privacy(response) {
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(response.headers.get("x-robots-tag"), "noindex, nofollow, noarchive");
  assert.equal(response.headers.get("referrer-policy"), "no-referrer");
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.equal(response.headers.get("access-control-allow-origin"), null);
  assert.equal(response.headers.get("set-cookie"), null);
}
async function body(response, status = 200) {
  assert.equal(response.status, status);
  privacy(response);
  return response.json();
}

function jobicy(id = "7", extra = {}) {
  const url = `https://jobicy.com/jobs/${id}-qa-engineer?src=fixture%20qa#info`;
  return {
    source: "jobicy", externalId: id, title: "QA Engineer", companyName: "Synthetic Lab",
    originalSourceUrl: url, vacancyUrl: url, locationRaw: "Ukraine",
    ukraineEligibility: { status: "eligible", evidence: "Ukraine" },
    publishedAt: "2026-12-13T11:00:00Z", scheduledExpiryAt: null,
    employmentTypes: ["Contract"], salary: { min: 1800, max: null, currency: "USD", period: "monthly" },
    ...extra,
  };
}
function hJob(id = "8", extra = {}) {
  const link = `https://himalayas.app/companies/example-co/jobs/qa-${id}`;
  return {
    providerId: link,
    source: { id: "himalayas", href: link, distribution: "first_party_only" },
    title: "QA Engineer", company: "Synthetic Lab",
    applicationLink: link + "?utm_source=api%20test#!apply", updatedAt: "2026-12-13T09:00:00Z",
    expiresAt: null, employmentType: "Contractor", locationRestrictions: [],
    timezoneRestrictions: [-5], uaEligibility: {
      providerSignal: "provider_reported_worldwide",
      independentlyConfirmed: false,
      reviewReasons: ["timezone_overlap_needs_review"],
    },
    salary: { min: null, max: 1600, currency: "EUR", period: "fortnightly" },
    ...extra,
  };
}
const asScope = (source = "jobicy", filter = "qa") => ({ source, country: "UA", filter });
function jEnvelope(scope, jobs = [], extra = {}) {
  const { feed, ...rest } = extra;
  return { scope, result: { fetchedAt: WHEN, feed: { outcome: "complete", failure: null, records: jobs, ...feed }, ...rest } };
}
function hEnvelope(scope, jobs = [], extra = {}) {
  return {
    scope, result: {
      status: "fresh", freshness: "network", reason: null, httpStatus: null,
      fetchedAt: WHEN, retryAt: null, coverage: "empty_page", countQuality: "approximate", discarded: { invalid: 0 },
      jobs, ...extra,
    },
  };
}

test("default-off, production, Vercel, missing allowed owner and non-loopback always hide the pilot", async () => {
  for (const config of [
    { env: {} }, { env: { ...ENV, NODE_ENV: "production" } }, { env: { ...ENV, VERCEL_ENV: "preview" } },
    { env: { ...ENV, VERCEL: "1" } }, { env: { ...ENV, JOB_SEARCH_LOCAL_SOURCE_PILOT_OWNER: undefined } },
    { env: { ...ENV, JOB_SEARCH_LOCAL_SOURCE_PILOT: "1" } },
  ]) {
    const f = fixture({ ...config, response: {} });
    assert.deepEqual(await body(await f.run(), 404), { code: "not_found" });
    assert.equal(f.seen.identity, 0);
    assert.equal(f.seen.reads.length, 0);
  }
  const local = fixture({ response: {} });
  assert.equal((await local.run("?source=jobicy", undefined, "https://example.test/api/sources/pilot")).status, 404);
  assert.equal(local.seen.identity, 0);
});

test("existing authenticated owner identity excludes guest, other owner and inconsistent owner id", async () => {
  const identities = [
    [GUEST, 401],
    [{ authenticated: true, ownerKey: OTHER, user: { id: OTHER } }, 404],
    [{ authenticated: true, ownerKey: OWNER, user: { id: OTHER } }, 404],
  ];
  for (const [identity, status] of identities) {
    const f = fixture({ identity, response: {} });
    await body(await f.run(), status);
    assert.equal(f.seen.reads.length, 0);
  }
});

test("actual route wiring mounts no provider reader and never calls a provider, even for the allowed owner", async () => {
  const f = fixture({ response: () => assert.fail("not wired") });
  const route = f.load(ROUTE);
  assert.equal(route.dynamic, "force-dynamic");
  assert.equal(route.runtime, "nodejs");
  const reply = await body(await route.GET(new Request(BASE + "?source=jobicy")), 503);
  assert.equal(reply.state, "outage");
  assert.equal(reply.issue, "reader_not_configured");
  assert.equal(f.seen.identity, 1);
  assert.equal(f.seen.fetch, 0);
  const options = await route.OPTIONS(new Request(BASE + "?source=jobicy", { method: "OPTIONS" }));
  assert.equal(options.headers.get("allow"), "GET");
  await body(options, 405);
});

test("actual manual refresh route remains unbound even with both local flags", async () => {
  const f = fixture({ env: { ...ENV, JOB_SEARCH_LOCAL_JOBICY_REFRESH: "true" } });
  const route = f.load(REFRESH_ROUTE);
  assert.equal(route.maxDuration, 25);
  const local = BASE + "/jobicy/refresh";
  const response = await route.POST(new Request(local, { method: "POST", headers: { Origin: "http://127.0.0.1" } }));
  assert.deepEqual(await body(response, 404), { code: "not_found" });
  await body(await route.GET(new Request(local)), 404);
  await body(await route.OPTIONS(new Request(local, { method: "OPTIONS" })), 404);
  assert.deepEqual(f.seen, { identity: 0, reads: [], fetch: 0 });
});

test("validated bounded filters are the only reader data, no request headers, CV or owner key", async () => {
  const f = fixture({ response: (s) => jEnvelope(s, [jobicy()]) });
  const value = await body(await f.run("?source=jobicy&country=UA&filter=manual-qa", {
    headers: { Cookie: "fixture_session=not-real", Authorization: "Bearer synthetic-only" },
  }));
  assert.deepEqual(f.seen.reads.map(({ scope }) => scope), [asScope("jobicy", "manual-qa")]);
  assert.ok(f.seen.reads[0].signal instanceof AbortSignal);
  assert.equal(value.state, "ready");
  assert.ok(!JSON.stringify(value).includes("synthetic-only"));
  assert.ok(!JSON.stringify(value).includes(OWNER));
});

test("unknown and duplicate selectors, arbitrary URL/search, other countries and methods never read", async () => {
  const f = fixture({ response: {} });
  const arr = ["", "?source=other", "?source=jobicy&source=jobicy", "?source=jobicy&country=US",
    "?source=jobicy&filter=quick", "?source=jobicy&filter=qa&filter=qa",
    "?source=jobicy&url=https://example.test", "?source=jobicy&q=anything", "?source=" + "x".repeat(280)];
  for (const query of arr) await body(await f.run(query), 400);
  for (const method of ["POST", "OPTIONS", "HEAD"]) {
    const reply = await f.run("?source=jobicy", { method });
    await body(reply, 405);
    assert.equal(reply.headers.get("allow"), "GET");
  }
  assert.equal(f.seen.reads.length, 0);
});

test("empty, outage and partial page budget never masquerade as one another", async () => {
  const empty = fixture({ response: (s) => jEnvelope(s) });
  const zero = await body(await empty.run());
  assert.equal(zero.state, "empty");
  assert.equal(zero.coverage, "complete");
  assert.equal(zero.fetchedAt, WHEN);
  const partial = fixture({ response: (s) => jEnvelope(s, [jobicy()], {
    feed: { outcome: "partial", failure: { code: "page_budget" } },
  }) });
  const some = await body(await partial.run());
  assert.equal(some.state, "partial");
  assert.equal(some.coverage, "bounded");
  const outage = fixture({ response: (s) => jEnvelope(s, [], {
    feed: { outcome: "complete", failure: { code: "unknown" } },
  }) });
  assert.equal((await body(await outage.run(), 503)).state, "outage");
});

test("Jobicy rows expose exact attribution/link, salary period and provider signal, not source HTML", async () => {
  const original = jobicy("18", { description: "<p>Do not return raw transcluded data</p>" });
  const f = fixture({ response: (s) => jEnvelope(s, [original]) });
  const { jobs: [job] } = await body(await f.run());
  assert.equal(job.externalId, "18");
  assert.equal(job.detailsId, "18");
  assert.equal(job.applicationLink, original.originalSourceUrl);
  assert.deepEqual(job.attribution, { label: "Jobicy", url: original.originalSourceUrl, distribution: "credit_required" });
  assert.equal(job.eligibility.providerSignal, "provider_reported_ukraine");
  assert.equal(job.eligibility.independentlyConfirmed, false);
  assert.equal(job.publishedAt, "2026-12-13T11:00:00.000Z");
  assert.equal(job.updatedAt, null);
  assert.deepEqual(job.salary, { min: 1800, max: null, currency: "USD", period: "month" });
  assert.ok(!Object.hasOwn(job, "description"));
});

test("dedupe only exact same-source ID, retention of visually similar distinct IDs", async () => {
  const f = fixture({ response: (s) => jEnvelope(s, [jobicy("7"), jobicy("7"), jobicy("8")]) });
  const result = await body(await f.run());
  assert.deepEqual(result.jobs.map((j) => [j.source, j.externalId, j.title]), [
    ["jobicy", "7", "QA Engineer"], ["jobicy", "8", "QA Engineer"],
  ]);
});

test("closure requires observed verified Jobicy batch, not a malformed, failed or contradictory status", async () => {
  const statuses = { outcome: "complete", failure: null, records: [{ externalId: "7", status: "closed", observed: true }] };
  const job = jobicy("7", { scheduledExpiryAt: "2026-12-13T09:00:00Z", availability: "closed" });
  for (const data of [statuses, { ...statuses, outcome: "failed" }, {
    ...statuses, records: [...statuses.records, { externalId: "7", status: "active", observed: true }],
  }, { ...statuses, records: [{ ...statuses.records[0], observed: false }] }]) {
    const f = fixture({ response: (s) => jEnvelope(s, [job], { statuses: data }) });
    const result = await body(await f.run());
    if (data === statuses) assert.equal(result.state, "empty");
    else {
      assert.equal(result.state, "ready");
      assert.equal(result.jobs[0].availability, "unknown");
    }
  }
});

test("Backoff carries a typed retry without sleep; matching prior valid snapshot is stale with original time", async () => {
  const failure = { outcome: "failed", failure: { code: "rate_limited", retryAfterMs: 3250 } };
  const direct = fixture({ response: (s) => jEnvelope(s, [], { feed: failure }) });
  const failed = await direct.run();
  assert.equal(failed.headers.get("retry-after"), "4");
  const backoff = await body(failed, 429);
  assert.equal(backoff.state, "backoff");
  assert.equal(backoff.retryAt, "2026-12-14T14:30:03.250Z");
  const older = fixture({ response: (s) => ({
    ...jEnvelope(s, [], { feed: failure }), previous: jEnvelope(s, [jobicy()]),
  }) });
  const stale = await body(await older.run());
  assert.equal(stale.state, "stale");
  assert.equal(stale.fetchedAt, WHEN);
  assert.equal(stale.issue, "backoff");
});

test("stale fallback rejects a wrong scope, old or malformed snapshot and known latest closure", async () => {
  const current = jEnvelope(DEFAULT_SCOPE, [], { feed: { outcome: "failed", failure: { code: "network" } } });
  for (const previous of [
    jEnvelope(asScope("jobicy", "automation-qa"), [jobicy()]),
    jEnvelope(DEFAULT_SCOPE, [jobicy()], { fetchedAt: "2026-12-12T14:00:00.000Z" }),
    jEnvelope(DEFAULT_SCOPE, [jobicy(), null]),
  ]) {
    const f = fixture({ response: { ...current, previous } });
    assert.equal((await body(await f.run(), 503)).state, "outage");
  }
  current.result.statuses = { outcome: "complete", failure: null, records: [{ externalId: "7", status: "closed", observed: true }] };
  const expired = fixture({ response: { ...current, previous: jEnvelope(DEFAULT_SCOPE, [jobicy()]) } });
  assert.deepEqual((await body(await expired.run(), 503)).jobs, []);
});

test("separate Himalayas Apply and attribution, only updated timestamp, no approximate total count", async () => {
  const original = hJob();
  const f = fixture({ response: (s) => hEnvelope(s, [original], { totalCount: 0, countQuality: "inconsistent" }) });
  const result = await body(await f.run("?source=himalayas"));
  const [job] = result.jobs;
  assert.equal(result.state, "ready");
  assert.equal(job.applicationLink, original.applicationLink);
  assert.equal(job.attribution.url, original.source.href);
  assert.equal(job.attribution.distribution, "first_party_only");
  assert.equal(job.detailsId, "slug~example-co~qa-8");
  assert.equal(job.publishedAt, null);
  assert.equal(job.updatedAt, "2026-12-13T09:00:00.000Z");
  assert.equal(job.eligibility.providerSignal, "provider_reported_worldwide");
  assert.equal(job.eligibility.independentlyConfirmed, false);
  assert.deepEqual(job.eligibility.timezones, [-5]);
  assert.ok(job.eligibility.reviewReasons.includes("timezone_overlap_needs_review"));
  assert.equal(job.salary.period, "fortnight");
  assert.ok(!Object.hasOwn(result, "totalCount"));
});

test("expired Himalayas rows are suppressed even in stale results; foreign Apply is never substituted", async () => {
  const expired = hJob("8", { expiresAt: "2026-12-14T14:30:00Z" });
  const invalid = hJob("10", { applicationLink: "https://example.test/other-job" });
  const safe = hJob("9");
  const f = fixture({ response: (s) => hEnvelope(s, [hJob(), expired, invalid, safe], {
    status: "stale", freshness: "cache", reason: "rate_limited", httpStatus: 429, retryAt: "2026-12-14T14:40:00Z",
  }) });
  const value = await body(await f.run("?source=himalayas"));
  assert.equal(value.state, "stale");
  assert.equal(value.issue, "backoff");
  assert.deepEqual(value.jobs.map((j) => j.externalId), [safe.providerId]);
});

test("Himalayas page cap is partial and missing salary period/country never becomes verified", async () => {
  const raw = hJob("8", {
    locationRestrictions: ["Canada"], uaEligibility: { providerSignal: "provider_reported_ukraine" },
    salary: { min: 40, max: null, currency: null, period: null },
  });
  const f = fixture({ response: (s) => hEnvelope(s, [raw], { coverage: "page_limit" }) });
  const value = await body(await f.run("?source=himalayas"));
  assert.equal(value.state, "partial");
  assert.equal(value.jobs[0].eligibility.providerSignal, "unknown");
  assert.equal(value.jobs[0].eligibility.independentlyConfirmed, false);
  assert.deepEqual(value.jobs[0].salary, { min: 40, max: null, currency: null, period: null });
});

test("response limit makes a valid long snapshot bounded instead of complete", async () => {
  const f = fixture({ response: (s) => jEnvelope(s, Array.from({ length: 51 }, (_, i) => jobicy(String(50 + i)))) });
  const value = await body(await f.run());
  assert.equal(value.state, "partial");
  assert.equal(value.jobs.length, 50);
});

test("abort propagates through the reader and a late loser rejection is handled", async () => {
  let start, reject;
  const opened = new Promise((resolve) => { start = resolve; });
  const held = new Promise((_, no) => { reject = no; });
  const f = fixture({ response: (_scope, signal) => { start(signal); return held; } });
  const controller = new AbortController();
  const work = f.run("?source=jobicy", { signal: controller.signal });
  const injected = await opened;
  controller.abort();
  assert.equal(injected.aborted, true);
  assert.deepEqual(await body(await work, 408), { code: "request_aborted" });
  reject(new Error("Losing synthetic promise"));
  await setImmediate();
});

test("bounded return of non-cooperative reader does not publish late data", async () => {
  let finish;
  const held = new Promise((resolve) => { finish = resolve; });
  const f = fixture({ budgetMs: 30, response: () => held });
  const value = await body(await f.run(), 503);
  assert.equal(value.issue, "timeout");
  assert.equal(f.seen.reads[0].signal.aborted, true);
  finish(jEnvelope(DEFAULT_SCOPE, [jobicy()]));
  await setImmediate();
  assert.deepEqual(value.jobs, []);
});

const DETAIL_BASE = BASE + "/details";
const DETAIL_ROUTE = "src/app/api/sources/pilot/details/route.ts";
const detailJob = (extra = {}) => ({
  source: "jobicy", detailsId: "7", state: "ready", job: jobicy(),
  descriptionCompleteness: "full", descriptionHtml: "<p>Synthetic content.</p>", ...extra,
});
function detailsFixture(opts = {}) {
  const f = fixture(opts);
  const { createSourcePilotDetailHandler } = f.load(PILOT + "detail-handler.ts");
  const calls = [];
  const reader = typeof opts.details === "undefined" ? undefined : async (key, signal) => {
    calls.push({ key: JSON.parse(JSON.stringify(key)), signal });
    return typeof opts.details === "function" ? opts.details(key, signal) : opts.details;
  };
  const handle = createSourcePilotDetailHandler({
    environment: () => opts.env ?? ENV,
    identity: async () => opts.identity ?? AUTHENTICATED,
    readers: reader ? { jobicy: reader, himalayas: reader } : undefined,
    now: () => NOW, budgetMs: opts.budgetMs,
  });
  const run = (query = "?source=jobicy&id=7", init) => handle(new Request(DETAIL_BASE + query, init));
  return { ...f, run, calls };
}

test("details actual route has same private gate and no configured reader", async () => {
  const f = detailsFixture({ details: () => assert.fail("no runtime reader") });
  const route = f.load(DETAIL_ROUTE);
  const unavailable = await body(await route.GET(new Request(DETAIL_BASE + "?source=jobicy&id=7")), 503);
  assert.deepEqual(unavailable, { code: "details_unavailable", reason: "reader_not_configured" });
  assert.equal(f.seen.fetch, 0);
  assert.equal(f.calls.length, 0);
  await body(await route.OPTIONS(new Request(DETAIL_BASE + "?source=jobicy&id=7", { method: "OPTIONS" })), 405);
  const off = detailsFixture({ env: {}, details: detailJob() });
  await body(await off.run(), 404);
  const guest = detailsFixture({ identity: GUEST, details: detailJob() });
  await body(await guest.run(), 401);
  assert.equal(off.calls.length + guest.calls.length, 0);
});

test("detail selectors reject arbitrary URLs, unapproved kinds, duplicate IDs and invalid positive ints", async () => {
  const f = detailsFixture({ details: detailJob() });
  for (const query of ["?source=jobicy", "?source=jobicy&id=7&id=7", "?source=jobicy&id=0",
    "?source=jobicy&id=01", "?source=jobicy&id=9007199254740992",
    "?source=jobicy&id=7&url=https://example.test", "?source=jobicy&id=" + encodeURIComponent("https://jobicy.com/jobs/1-test"),
    "?source=himalayas&id=" + encodeURIComponent("https://himalayas.app/companies/fixture/jobs/qa"),
    "?source=himalayas&id=slug~company~job~extra", "?source=unsupported&id=7"]) {
    assert.deepEqual(await body(await f.run(query), 400), { code: "invalid_detail_id" });
  }
  assert.equal(f.calls.length, 0);
});

test("Jobicy full description preserves the last real section safely, has distinct original source link", async () => {
  const supplied = detailJob({
    descriptionHtml: '<h2>What we offer &amp; scope</h2><p>Review <strong>checkout APIs</strong>.</p>' +
      '<ul><li>Test in Chrome</li><li>Перевіряйте доступність</li></ul><!-- Fixture comment -->' +
      '<style>FIXTURE_STYLE</style><script>FIXTURE_SCRIPT</script>' +
      '<iframe src="https://example.test/embed">FIXTURE_IFRAME</iframe>' +
      '<object data="https://example.test/embed">FIXTURE_OBJECT</object>' +
      '<img src="https://example.test/logo" alt="FIXTURE_IMAGE">' +
      '<p>Last supplied paragraph &#8212; no truncation.</p>',
  });
  const f = detailsFixture({ details: supplied });
  const reply = await body(await f.run("?source=jobicy&id=7", { headers: { Cookie: "fixture_auth=not-real" } }));
  assert.equal(reply.detailsId, "7");
  assert.equal(reply.description.state, "complete");
  assert.deepEqual(reply.description.blocks, [
    { kind: "heading", text: "What we offer & scope" },
    { kind: "paragraph", text: "Review checkout APIs." },
    { kind: "list_item", text: "Test in Chrome" },
    { kind: "list_item", text: "Перевіряйте доступність" },
    { kind: "paragraph", text: "Last supplied paragraph — no truncation." },
  ]);
  assert.equal(reply.job.applicationLink, supplied.job.originalSourceUrl);
  assert.equal(reply.job.attribution.url, supplied.job.originalSourceUrl);
  assert.ok(!JSON.stringify(reply).includes("FIXTURE_"));
  assert.ok(!JSON.stringify(reply).includes("example.test"));
  assert.deepEqual(f.calls.map(({ key }) => key), [{ source: "jobicy", detailsId: "7",
    selector: { provider: "jobicy", kind: "numeric", id: "7" } }]);
});

test("unsupported, missing, excerpt-only and over-budget body stays unavailable instead of displaying a truncated claim", async () => {
  for (const [extra, reason] of [
    [{ descriptionCompleteness: "excerpt" }, "not_full"],
    [{ descriptionCompleteness: undefined }, "not_full"],
    [{ descriptionHtml: "" }, "empty"],
    [{ descriptionHtml: "<p>First bit</p><!-- incomplete" }, "unsupported_markup"],
    [{ descriptionHtml: "<p>First bit</p><script>FIXTURE_SCRIPT" }, "unsupported_markup"],
    [{ descriptionHtml: "<p>Unresolved &syntheticEntity;</p>" }, "unsupported_markup"],
    [{ descriptionHtml: "X".repeat(128 * 1024 + 1) }, "too_large"],
    [{ descriptionHtml: "<p>" + "y".repeat(100 * 1024) + "</p>" }, "too_large"],
    [{ descriptionHtml: "<p>Paragraph</p>".repeat(241) }, "too_large"],
  ]) {
    const f = detailsFixture({ details: detailJob(extra) });
    const result = await body(await f.run());
    assert.deepEqual(result.description, { state: "unavailable", blocks: [], reason });
    assert.equal(result.job.attribution.url, jobicy().originalSourceUrl);
  }
});

test("Himalayas structured selector keeps the exact native Apply apart from source credit", async () => {
  const item = hJob("9");
  const key = "slug~example-co~qa-9";
  const data = { source: "himalayas", detailsId: key, state: "ready", job: item,
    descriptionCompleteness: "full", descriptionHtml: "<p>Native full fixture.</p>" };
  const f = detailsFixture({ details: data });
  const result = await body(await f.run("?source=himalayas&id=" + key));
  assert.equal(result.job.applicationLink, item.applicationLink);
  assert.equal(result.job.attribution.url, item.source.href);
  assert.equal(result.job.attribution.distribution, "first_party_only");
  assert.deepEqual(f.calls[0].key.selector, { provider: "himalayas", kind: "slugs", company: "example-co", job: "qa-9" });
  const foreign = detailsFixture({ details: { ...data, job: { ...item, applicationLink: "https://example.test/apply" } } });
  assert.equal((await body(await foreign.run("?source=himalayas&id=" + key), 503)).code, "details_unavailable");
  const expired = detailsFixture({ details: { ...data, job: { ...item, expiresAt: "2026-12-13T09:00:00Z" } } });
  assert.equal((await body(await expired.run("?source=himalayas&id=" + key), 404)).code, "expired");
});

test("wrong source/request id and provider-row mismatch cannot publish another detail", async () => {
  for (const data of [
    detailJob({ detailsId: "8" }),
    detailJob({ source: "himalayas" }),
    detailJob({ job: jobicy("8") }),
  ]) {
    const f = detailsFixture({ details: data });
    assert.deepEqual(await body(await f.run(), 503), { code: "details_unavailable" });
  }
});

test("reported closed, missing, unobserved closure and upstream throttle remain distinct on details", async () => {
  for (const [extra, status, code] of [
    [{ state: "missing" }, 404, "details_not_found"],
    [{ state: "closed", evidence: "provider_confirmed_closed" }, 404, "closed"],
    [{ state: "closed", evidence: "absent_from_feed" }, 503, "details_unavailable"],
    [{ statuses: { outcome: "complete", failure: null, records: [{ externalId: "7", status: "closed", observed: true }] } }, 404, "closed"],
    [{ state: "backoff", retryAt: "2026-12-14T14:30:50.000Z" }, 429, "backoff"],
  ]) {
    const f = detailsFixture({ details: detailJob(extra) });
    const response = await f.run();
    assert.deepEqual(await body(response, status), { code });
    if (status === 429) assert.equal(response.headers.get("retry-after"), "50");
  }
});

test("details use the same hard deadline even if a synthetic reader never settles before it", async () => {
  let fail;
  const late = new Promise((_, reject) => { fail = reject; });
  const f = detailsFixture({ budgetMs: 30, details: () => late });
  assert.deepEqual(await body(await f.run(), 503), { code: "timeout" });
  assert.equal(f.calls[0].signal.aborted, true);
  fail(new Error("Losing detail transport"));
  await setImmediate();
});
