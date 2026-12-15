import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";

const root = new URL("../src/server/connectors/", import.meta.url);
const modules = new Map();
function load(file) {
  if (modules.has(file)) return modules.get(file);
  const exports = {};
  modules.set(file, exports);
  const source = readFileSync(new URL(file + ".ts", root), "utf8");
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  runInNewContext(js.outputText, { exports, Buffer, URL, Intl,
    require(name) {
      const routes = {
        "../external-source-stage2/project": "external-source-stage2/project",
        "../external-source-stage2/shape": "external-source-stage2/shape",
        "./shape": "external-source-stage2/shape",
      };
      assert.ok(Object.hasOwn(routes, name), "only frozen Stage 2 pure modules can be imported");
      return load(routes[name]);
    },
    fetch() { assert.fail("No provider fetch"); },
  }, { filename: file + ".ts" });
  return exports;
}
const { createJobicyCacheRead } = load("external-source-stage3/jobicy-cache-read");
const { projectStage2Snapshot } = load("external-source-stage2/project");
const plain = (x) => JSON.parse(JSON.stringify(x));
const NOW = Date.parse("2026-12-14T16:00:00Z");
const FETCHED = "2026-12-14T15:53:00.456789+00:00";
const CHECKED = "2026-12-14T15:52:00.000Z";
const OWNER = "10000000-0000-0000-0000-000000000001";
const OTHER_OWNER = "10000000-0000-0000-0000-000000000002";
const SCOPE = { provider: "jobicy", country: "UA", filter: "qa", version: 1 };
const URL_EXACT = "https://jobicy.com/jobs/101-fixture-qa?utm_source=api%20fixture#details";
const identity = { authenticated: true, ownerKey: OWNER, user: { id: OWNER } };
const select = { source: "jobicy", externalId: "101", fence: "41" };

function job(id = "101", extra = {}, status = null) {
  const url = id === "101" ? URL_EXACT : "https://jobicy.com/jobs/" + id + "-fixture-qa";
  const row = {
    source: "jobicy", externalId: id, title: "Synthetic QA", companyName: "Fictional Lab",
    originalSourceUrl: url, vacancyUrl: url, locationRaw: "Ukraine",
    ukraineEligibility: { status: "eligible", evidence: "Ukraine" },
    publishedAt: "2026-12-13T11:00:00Z", scheduledExpiryAt: "2026-12-15T00:00:00Z",
    salary: { min: 1200, currency: "USD", period: "monthly" }, ...extra,
  };
  const result = projectStage2Snapshot({
    version: 1, surface: "first_party_private", scope: SCOPE,
    result: { fetchedAt: "2026-12-14T15:53:00.456Z",
      feed: { outcome: "complete", pages: 1, invalid: 0, records: [row], failure: null } },
    observations: status ? { version: 1, kind: "jobicy_v2_statuses", scope: SCOPE, checkedAt: CHECKED,
      result: { outcome: "complete", failure: null, records: [{ externalId: id, status, observed: true }] } } : undefined,
  }, NOW);
  assert.equal(result.outcome, "complete");
  return plain(result.publish.jobs[0]);
}
function snapshot(rows = [job()], extra = {}) {
  return { kind: "snapshot", freshness: "fresh", fence: "41", fetchedAt: FETCHED, jobs: rows,
    latestAttempt: { fence: "41", at: FETCHED, outcome: "complete" }, cooldownActive: false, retryAt: null, ...extra };
}
function body(key, fields = {}, description = {}) {
  return { ...key, version: 1, surface: "first_party_private", completeness: "full", capped: false,
    description: { state: "complete", reason: null, blocks: [
      { kind: "heading", text: "What you will do" }, { kind: "list_item", text: "Test the fictional checkout flow" },
    ], ...description },
    ...fields };
}
function fixture({ state = snapshot(), detailOf = body, ...extra } = {}) {
  const calls = { identity: 0, snapshots: [], details: [] };
  const dep = {
    enabled: () => true, configuredOwner: () => OWNER, now: () => NOW,
    identity: async () => { calls.identity++; return identity; },
    snapshot: { read: async (scope) => { calls.snapshots.push(plain(scope)); if (state instanceof Error) throw state; return state; } },
    details: { find: async (key) => { calls.details.push(plain(key)); return detailOf(key); } },
    claim() { assert.fail("No claim"); }, reserve() { assert.fail("No reservation"); },
    finish() { assert.fail("No publication"); }, request() { assert.fail("No request"); }, queue() { assert.fail("No enqueue"); },
    ...extra,
  };
  return { read: createJobicyCacheRead(dep), calls };
}

test("default off, false, non-boolean or broken flag never reads identity or caches", async () => {
  for (const enabled of [undefined, () => false, () => "true", () => { throw new Error("fixture"); }]) {
    const { read, calls } = fixture({ enabled });
    assert.equal((await read.list()).kind, "off");
    assert.equal((await read.detail(select)).kind, "off");
    assert.deepEqual(calls, { identity: 0, snapshots: [], details: [] });
  }
});

test("guests, wrong-owner, owner/user mismatch or failed verification never access either store", async () => {
  for (const who of [{ authenticated: false, ownerKey: OWNER, user: null }, { authenticated: true, ownerKey: OTHER_OWNER, user: { id: OTHER_OWNER } },
    { authenticated: true, ownerKey: OWNER, user: { id: OTHER_OWNER } }, { authenticated: true, ownerKey: "default", user: null }, new Error("fixture")]) {
    const { read, calls } = fixture({ identity: async () => { if (who instanceof Error) throw who; return who; } });
    assert.equal((await read.list()).kind, "denied");
    assert.equal((await read.detail({ ...select, ownerKey: OWNER })).kind, "denied");
    assert.deepEqual(calls.snapshots, []);
    assert.deepEqual(calls.details, []);
  }
  for (const value of [null, "default", "anonymous:" + OWNER]) {
    const { read, calls } = fixture({ configuredOwner: () => value });
    assert.equal((await read.list()).kind, "denied");
    assert.equal(calls.identity, 0);
  }
});

test("only explicit complete fresh empty is represented as a successful zero", async () => {
  const { read, calls } = fixture({ state: snapshot([]) });
  const outcome = await read.list();
  assert.equal(outcome.kind, "ready");
  assert.equal(outcome.freshness, "fresh");
  assert.equal(outcome.coverage, "complete");
  assert.deepEqual(plain(outcome.scope), SCOPE);
  assert.equal(outcome.rows.length, 0);
  assert.equal(outcome.snapshotAt, FETCHED);
  assert.deepEqual(calls.snapshots, [SCOPE]);
  assert.deepEqual(calls.details, []);
});

test("missing binding, absent cache, DB failure, denied read and throttle are not zero or retried", async () => {
  const absent = fixture({ snapshot: undefined });
  assert.deepEqual(plain(await absent.read.list()), { kind: "unavailable", reason: "reader_not_configured", retryAt: null });
  for (const state of [new Error("private internal failure"), null, { kind: "blocked", reason: "unavailable" },
    snapshot(null, { freshness: "unavailable", fence: null, fetchedAt: null }),
    { kind: "blocked", reason: "cooldown", retryAt: "2026-12-14T16:48:01.543219+00:00" },
    snapshot(null, { freshness: "unavailable", cooldownActive: true, retryAt: "2026-12-14T16:48:01Z" })]) {
    const { read, calls } = fixture({ state });
    const out = await read.list();
    assert.equal(out.kind, "unavailable");
    assert.equal(Object.hasOwn(out, "rows"), false);
    assert.ok(!JSON.stringify(out).includes("private internal"));
    assert.deepEqual(calls.snapshots, [SCOPE]);
    assert.deepEqual(calls.details, []);
    if (state?.retryAt) {
      assert.equal(out.reason, "backoff");
      assert.equal(out.retryAt, state.retryAt);
    }
  }
});

test("keeps exact link and attribution; separates proved active, unknown, expiry and explicit exclusion", async () => {
  const expired = { ...job("103"), expiresAt: new Date(NOW).toISOString() };
  const excluded = job("104", { locationRaw: "Ukraine excluded", ukraineEligibility: { status: "not_eligible", evidence: "Ukraine excluded" } });
  const { read, calls } = fixture({ state: snapshot([job("101", {}, "active"), job("102"), expired, excluded]) });
  const out = await read.list();
  assert.equal(out.kind, "ready");
  assert.equal(out.freshness, "fresh");
  assert.deepEqual(plain(out.rows.map(({ state, job }) => [state, job.externalId])), [["active", "101"], ["unknown", "102"]]);
  const confirmed = out.rows[0].job;
  assert.equal(confirmed.sourceUrl, URL_EXACT);
  assert.equal(confirmed.applicationUrl, URL_EXACT);
  assert.equal(confirmed.checkedAt, CHECKED);
  assert.deepEqual(plain(confirmed.attribution), { label: "Jobicy", distribution: "first_party_private" });
  assert.equal(confirmed.geography.independentlyConfirmed, false);
  assert.equal(out.rows[1].job.checkedAt, null);
  assert.equal(calls.details.length, 0);
});

test("never invents active proof from cached status without evidence, future status, or pre-posting check", async () => {
  const rows = [
    { ...job("101"), availability: "active" },
    { ...job("102"), availability: "active", checkedAt: "2026-12-14T15:54:00Z" },
    { ...job("103"), availability: "active", checkedAt: "2026-12-12T10:00:00Z" },
    { ...job("104"), availability: "active", checkedAt: CHECKED, publishedAt: null },
    { ...job("105"), availability: "active", checkedAt: "2026-12-14T15:00:00Z" },
  ];
  const { read } = fixture({ state: snapshot(rows) });
  const outcome = await read.list();
  assert.equal(outcome.kind, "ready");
  assert.equal(outcome.rows.length, 5);
  assert.ok(outcome.rows.every(({ state, job }) => state === "unknown" && job.availability === "unknown" && job.checkedAt === null));
});

test("stale/failed/newer running/cooldown/one-hour views never preserve active status; no stale zero", async () => {
  const cached = [job("101", {}, "active")];
  for (const state of [snapshot(cached, { freshness: "stale" }), snapshot(cached, { cooldownActive: true }),
    snapshot(cached, { latestAttempt: { fence: "42", at: FETCHED, outcome: "running" } }),
    snapshot(cached, { latestAttempt: { fence: "42", at: FETCHED, outcome: "partial" } }),
    snapshot(cached, { fetchedAt: "2026-12-14T15:00:00.000000+00:00" })]) {
    const out = await fixture({ state }).read.list();
    assert.equal(out.kind, "ready");
    assert.equal(out.freshness, "stale");
    assert.equal(out.coverage, "unknown");
    assert.equal(out.rows[0].state, "stale");
    assert.equal(out.rows[0].job.availability, "unknown");
    assert.equal(out.cooldownActive, state.cooldownActive);
  }
  for (const state of [snapshot([], { freshness: "stale" }), snapshot([], { cooldownActive: true }),
    snapshot([], { fetchedAt: "2026-12-13T16:00:00.000000+00:00" }),
    snapshot(cached, { fetchedAt: "2026-12-14T16:00:00.001000+00:00" })]) {
    const out = await fixture({ state }).read.list();
    assert.equal(out.kind, "unavailable");
    assert.equal(Object.hasOwn(out, "rows"), false);
  }
});

test("wrong provider snapshots, duplicate IDs, invalid link/expiry and excessive rows fail only this addon", async () => {
  const a = job();
  for (const rows of [[{ ...a, source: "himalayas" }], [a, a], [{ ...a, sourceUrl: "https://example.invalid/jobs/101-fixture-qa" }],
    [{ ...a, expiresAt: "yesterday" }], Array.from({ length: 51 }, () => a)]) {
    const out = await fixture({ state: snapshot(rows) }).read.list();
    assert.deepEqual(plain(out), { kind: "unavailable", reason: "invalid_snapshot", retryAt: null });
  }
});

test("detail requires exact current matched scope/owner/ID/fence/raw timestamp and usable Stage 2 text", async () => {
  const { read, calls } = fixture();
  const out = await read.detail({ ...select, ownerKey: OTHER_OWNER, sourceUrl: "https://example.invalid/" });
  assert.equal(out.kind, "detail");
  assert.equal(out.row.job.applicationUrl, URL_EXACT);
  assert.equal(out.detail.applicationUrl, URL_EXACT);
  assert.equal(out.detail.sourceUrl, URL_EXACT);
  assert.equal(out.detail.blocks[1].text, "Test the fictional checkout flow");
  assert.deepEqual(calls.snapshots, [SCOPE]);
  assert.deepEqual(calls.details, [{ ownerKey: OWNER, scope: SCOPE, source: "jobicy", externalId: "101",
    fence: "41", snapshotAt: FETCHED, sourceUrl: URL_EXACT, applicationUrl: URL_EXACT }]);
  assert.ok(!JSON.stringify(out).includes(OWNER), "no owner in client DTO");
});

test("invalid selection, wrong provider/fence, absent or expired ID never calls the detail store", async () => {
  for (const selection of [null, { ...select, source: "himalayas" }, { ...select, externalId: "0101" },
    { ...select, fence: "9223372036854775808" }, { ...select, fence: "0" }]) {
    const { read, calls } = fixture();
    assert.deepEqual(plain(await read.detail(selection)), { kind: "unavailable", reason: "invalid_selection" });
    assert.deepEqual(calls.snapshots, []);
    assert.deepEqual(calls.details, []);
  }
  for (const [state, selection, reason] of [[snapshot(), { ...select, fence: "40" }, "snapshot_changed"],
    [snapshot(), { ...select, externalId: "102" }, "not_listed"],
    [snapshot([{ ...job(), expiresAt: new Date(NOW).toISOString() }]), select, "not_listed"]]) {
    const { read, calls } = fixture({ state });
    assert.deepEqual(plain(await read.detail(selection)), { kind: "unavailable", reason });
    assert.deepEqual(calls.snapshots, [SCOPE]);
    assert.deepEqual(calls.details, []);
  }
});

test("a detail record with wrong owner/scope/provider/ID/fence/stamp/exact URLs can't attach to the card", async () => {
  for (const change of [{ ownerKey: OTHER_OWNER }, { scope: { ...SCOPE, filter: "manual-qa" } },
    { source: "himalayas" }, { externalId: "102" }, { fence: "40" }, { snapshotAt: "2026-12-14T15:53:00.456Z" },
    { sourceUrl: URL_EXACT.replace("%20", "+") }, { applicationUrl: URL_EXACT + "x" }]) {
    const { read, calls } = fixture({ detailOf: (key) => body(key, change) });
    const result = await read.detail(select);
    assert.equal(result.reason, "body_unavailable");
    assert.equal(result.row.job.applicationUrl, URL_EXACT);
    assert.equal(Object.hasOwn(result, "detail"), false);
    assert.equal(calls.details.length, 1);
  }
});

test("missing/partial/capped/empty/HTML/oversized/restricted bodies remain unavailable with native link", async () => {
  const limits = [
    () => null, (key) => body(key, { completeness: "excerpt" }), (key) => body(key, { capped: true }),
    (key) => body(key, { capped: undefined }), (key) => body(key, { truncated: true }), (key) => body(key, {}, { truncated: true }),
    (key) => body(key, { syndicate: true }),
    (key) => body(key, {}, { blocks: [] }), (key) => body(key, {}, { blocks: [{ kind: "paragraph", text: "   " }] }),
    (key) => body(key, {}, { blocks: [{ kind: "paragraph", text: "<b>markup</b>" }] }),
    (key) => body(key, {}, { blocks: [{ kind: "paragraph", text: "x".repeat(32769) }] }),
    (key) => body(key, {}, { blocks: Array.from({ length: 241 }, () => ({ kind: "paragraph", text: "example" })) }),
    () => { throw new Error("sensitive repository message"); },
  ];
  for (const detailOf of limits) {
    const { read, calls } = fixture({ detailOf });
    const result = await read.detail(select);
    assert.equal(result.kind, "unavailable");
    assert.equal(result.reason, "body_unavailable");
    assert.equal(result.row.job.sourceUrl, URL_EXACT);
    assert.ok(!JSON.stringify(result).includes("sensitive repository message"));
    assert.equal(calls.details.length, 1);
  }
  const missing = await fixture({ details: undefined }).read.detail(select);
  assert.equal(missing.reason, "body_unavailable");
  assert.equal(missing.row.job.sourceUrl, URL_EXACT);
});

test("flag/owner changes discard late rows and bodies without retry or fallbacks", async () => {
  for (const change of ["off", "denied"]) {
    for (const when of ["identity", "snapshot", "detail"]) {
      let enabled = true, owner = OWNER;
      let reads = 0, bodies = 0;
      const flip = () => { if (change === "off") enabled = false; else owner = OTHER_OWNER; };
      const { read } = fixture({ enabled: () => enabled, configuredOwner: () => owner,
        identity: async () => { if (when === "identity") flip(); return identity; },
        snapshot: { read: async () => { reads++; if (when === "snapshot") flip(); return snapshot(); } },
        details: { find: async (key) => { bodies++; if (when === "detail") flip(); return body(key); } },
      });
      assert.equal((await read.detail(select)).kind, change);
      assert.equal(reads, when === "identity" ? 0 : 1);
      assert.equal(bodies, when === "detail" ? 1 : 0);
    }
  }
});

test("TTL/expiry is revalidated after a detail resolves, with no second read", async () => {
  let now = NOW;
  const { read, calls } = fixture({
    now: () => now, state: snapshot([{ ...job(), expiresAt: "2026-12-14T16:00:00.100Z" }]),
    detailOf: (key) => { now += 100; return body(key); },
  });
  assert.deepEqual(plain(await read.detail(select)), { kind: "unavailable", reason: "not_listed" });
  assert.deepEqual(calls.snapshots, [SCOPE]);
  assert.equal(calls.details.length, 1);
});

test("signed-in readers use the operator catalog without impersonation and never get a stale body", async () => {
  const audience = "signed-in";
  const viewer = { authenticated:true, ownerKey:OTHER_OWNER, user:{ id:OTHER_OWNER } };
  const first = fixture({ audience, identity:async()=>viewer });
  const detail = await first.read.detail(select);
  assert.equal(detail.kind,"detail");
  assert.equal(detail.detail.sourceUrl,URL_EXACT);
  assert.equal(first.calls.details[0].ownerKey,OWNER,"storage key is the operator catalog, not the viewer");
  for (const id of [OWNER,OTHER_OWNER]) assert(!JSON.stringify(detail).includes(id));
  assert.equal(viewer.user.id,OTHER_OWNER);
  const expired = fixture({ audience, identity:async()=>viewer, state:snapshot([{...job(),expiresAt:new Date(NOW).toISOString()}]) });
  assert.equal((await expired.read.list()).rows.length,0);
  assert.equal((await expired.read.detail(select)).reason,"not_listed");
  assert.deepEqual(expired.calls.details,[]);
  const stale = fixture({ audience, identity:async()=>viewer, state:snapshot([job()],{ freshness:"stale" }) });
  assert.equal((await stale.read.detail(select)).reason,"body_unavailable");
  assert.deepEqual(stale.calls.details,[]);
  let time=NOW;
  const turningStale=fixture({ audience, identity:async()=>viewer, now:()=>time, detailOf(key){
    time=Date.parse(FETCHED)+3_600_000;
    return body(key);
  } });
  const result=await turningStale.read.detail(select);
  assert.equal(result.reason,"body_unavailable");
  assert.equal(result.row.state,"stale");
  assert.equal(turningStale.calls.details.length,1);
  assert.equal(turningStale.calls.snapshots.length,1);
});
