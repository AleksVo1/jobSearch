import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { setImmediate } from "node:timers/promises";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";

const base = resolve(dirname(fileURLToPath(import.meta.url)), "../src/server/connectors");
const modules = new Map();
function load(file) {
  if (modules.has(file)) return modules.get(file);
  const exports = {};
  modules.set(file, exports);
  runInNewContext(ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText, {
    exports, Buffer, URL, Intl, TextDecoder, AbortController, Uint8Array,
    require(name) {
      assert.ok(["../external-source-stage2/project", "../external-source-stage2/shape", "./shape"].includes(name));
      return load(resolve(dirname(file), name + ".ts"));
    },
    fetch() { assert.fail("Fixture-only seam cannot use fetch"); },
  }, { filename: file });
  return exports;
}
const { createJobicyFixtureRefresh } = load(resolve(base, "external-source-stage3/jobicy-refresh.ts"));
const scope = { provider: "jobicy", country: "UA", filter: "qa", version: 1 };
const owner = "11111111-1111-4111-8111-111111111111";
const now = Date.parse("2026-12-14T16:00:00Z");
const at = (offset) => new Date(now + offset).toISOString();
const plain = (x) => JSON.parse(JSON.stringify(x));
const url = "https://jobicy.com/jobs/fixture-qa?utm_source=fixture";
const job = (externalId = "101", extra = {}) => ({
  source: "jobicy", externalId, title: "Synthetic QA", companyName: "Fixture",
  originalSourceUrl: url, vacancyUrl: url, publishedAt: at(-3600000), scheduledExpiryAt: at(86400000),
  locationRaw: "Ukraine", ukraineEligibility: { status: "eligible", evidence: "Ukraine" },
  candidateEmail: "test@example.invalid", availability: "active", checkedAt: at(-1000), ...extra,
});
const saved = (extra = {}) => ({
  source: "jobicy", externalId: "101", title: "Saved fixture QA", company: "Fixture",
  sourceUrl: url, applicationUrl: url, publishedAt: at(-3600000), expiresAt: at(86400000),
  geography: { target: "UA", providerSignal: "ukraine", needsReview: false, independentlyConfirmed: false },
  availability: "active", checkedAt: at(-5000), ...extra,
});
const emptySnapshot = () => ({ kind: "snapshot", freshness: "unavailable", fence: null, fetchedAt: null, jobs: null,
  latestAttempt: null, cooldownActive: false, retryAt: null });
const priorSnapshot = (jobs = [saved()], freshness = "fresh") => ({
  ...emptySnapshot(), freshness, fence: "9", fetchedAt: at(-1800000), jobs,
  latestAttempt: { fence: "9", at: at(-1800000), outcome: "complete" },
});
const bytes = (value) => new TextEncoder().encode(JSON.stringify(value));
const payload = (jobs = [], nextCursor = null, patch = {}) => ({
  success: true, statusCode: 200, jobs, jobCount: jobs.length, hasMore: nextCursor !== null, nextCursor, ...patch,
});
const reply = (req, body = payload([job()]), patch = {}) => ({
  scope, cursor: req.query.cursor, httpStatus: 200, retryAfter: null, body: bytes(body), ...patch,
});
function fake() {
  let ms = 0;
  const timers = new Map();
  function advance(duration) {
    const end = ms + duration;
    for (;;) {
      const next = [...timers.entries()].filter(([, timer]) => timer.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
      if (!next) break;
      ms = next[1].at;
      timers.delete(next[0]);
      next[1].stop();
    }
    ms = end;
  }
  const clock = {
    wall: () => now + ms, monotonic: () => ms,
    timer(ms, stop) {
      const key = Symbol("timer");
      timers.set(key, { at: clock.monotonic() + ms, stop });
      return () => timers.delete(key);
    },
    async wait(duration, signal) { if (!signal.aborted) advance(duration); },
  };
  const f = {
    trace: [], requests: [], writes: [], clock, advance,
    enabled: true, owner, authenticated: true, actor: owner,
    current: emptySnapshot(), lease: null, number: 0, nextStart: -1, reserved: -1000, attempt: 0,
    beforeFinish: null, beforeReserve: null, onRequest: null, onRead: null,
  };
  const originalNow = () => at(ms);
  const store = () => ({
    enabled: () => f.enabled,
    async read(scopeIn) {
      f.trace.push("read");
      assert.deepEqual(plain(scopeIn), scope);
      if (f.onRead) return f.onRead();
      return f.current;
    },
    async claim(scopeIn) {
      f.trace.push("claim");
      if (f.lease && Date.parse(f.lease.leaseUntil) > clock.wall()) return { kind: "blocked", reason: "busy", retryAt: f.lease.nextPassAt };
      if (f.nextStart > ms) return { kind: "blocked", reason: "hourly_limit", retryAt: at(f.nextStart) };
      f.lease = { scope: scopeIn, fence: String(++f.number + 10), startedAt: originalNow(), leaseUntil: at(ms + 30000), nextPassAt: at(ms + 3600000) };
      f.nextStart = ms + 3600000;
      f.attempt = 0;
      f.current = { ...f.current, freshness: f.current.jobs ? "stale" : "unavailable",
        latestAttempt: { fence: f.lease.fence, at: f.lease.startedAt, outcome: "running" } };
      return { kind: "granted", lease: f.lease };
    },
    async reserve(lease) {
      f.trace.push("reserve");
      if (f.beforeReserve) return f.beforeReserve(lease);
      if (f.lease?.fence !== lease.fence || Date.parse(lease.leaseUntil) <= clock.wall() + 5000) return { kind: "blocked", reason: "stale_lease", retryAt: null };
      assert.ok(ms - f.reserved >= 1000, "fixture enforces same provider spacing");
      f.reserved = ms;
      return { kind: "reserved", reservedAt: originalNow(), leaseUntil: lease.leaseUntil, attempt: ++f.attempt };
    },
    async finish(lease, completion) {
      f.trace.push("finish");
      f.writes.push(plain(completion));
      if (f.beforeFinish) return f.beforeFinish(lease, completion);
      const record = { kind: "recorded", outcome: completion.outcome, published: completion.outcome === "complete",
        recordedAt: originalNow(), cooldownActive: completion.outcome === "backoff",
        retryAt: completion.outcome === "backoff" && completion.retryAfterMs !== 2678400001 ? at(ms + (completion.retryAfterMs ?? 60000)) : null };
      f.current = { ...f.current, freshness: record.published ? "fresh" : f.current.jobs ? "stale" : "unavailable",
        fence: record.published ? lease.fence : f.current.fence,
        fetchedAt: record.published ? record.recordedAt : f.current.fetchedAt,
        jobs: record.published ? completion.jobs : f.current.jobs,
        latestAttempt: { fence: lease.fence, at: lease.startedAt, outcome: completion.outcome },
        cooldownActive: record.cooldownActive, retryAt: record.retryAt,
      };
      f.lease = null;
      return record;
    },
  });
  f.worker = (override = {}) => createJobicyFixtureRefresh({
    mode: "synthetic", clock, enabled: () => f.enabled, owner: () => f.owner,
    identity: async () => ({ authenticated: f.authenticated, ownerKey: f.actor, user: { id: f.actor } }),
    store, normalizeRow: (x) => x,
    async request(req) {
      assert.deepEqual(Object.keys(req).sort(), ["query", "scope", "signal"]);
      assert.deepEqual(plain(req.scope), scope);
      assert.equal(req.query.count, 16);
      assert.equal(req.query.order, "newest");
      assert.equal(req.query.geo, "ukraine,anywhere");
      assert.equal(req.query.tag.length, 136);
      assert.ok(Object.isFrozen(req.query));
      f.trace.push("request");
      f.requests.push(req.query.cursor);
      return f.onRequest ? f.onRequest(req, f.requests.length) : reply(req);
    },
    ...override,
  });
  f.run = () => f.worker()(new AbortController().signal);
  return f;
}

test("disabled, missing owner, guest and other owner never even open the store", async () => {
  for (const [prop, value, expected] of [
    ["enabled", false, "disabled"], ["owner", null, "denied"], ["authenticated", false, "denied"],
    ["actor", "22222222-2222-4222-8222-222222222222", "denied"],
  ]) {
    const f = fake();
    f[prop] = value;
    const r = await f.worker({ store() { assert.fail("must not open store"); } })(new AbortController().signal);
    assert.equal(r.attempt, expected);
    assert.deepEqual(f.trace, []);
  }
});

test("complete terminal case recovers exactly two pages with canonical scope and actually writes only clean metadata once", async () => {
  const f = fake();
  f.onRequest = (req, n) => n === 1 ? reply(req, payload([job("101")], "opaque+/next==")) : reply(req, payload([job("102")]));
  const a = await f.run();
  assert.equal(a.attempt, "complete");
  assert.equal(a.view.freshness, "fresh");
  assert.notEqual(a.view.snapshotAt, a.view.jobs[0].publishedAt);
  assert.deepEqual(plain(a.view.jobs.map(x => [x.externalId, x.availability, x.checkedAt])), [["101", "unknown", null], ["102", "unknown", null]]);
  assert.deepEqual(f.requests, [null, "opaque+/next=="]);
  assert.deepEqual(f.trace, ["read", "claim", "reserve", "request", "reserve", "request", "finish"]);
  assert.equal(f.writes.length, 1);
  assert.ok(!JSON.stringify(f.writes).includes("test@example.invalid"));
  const repeat = await f.run();
  assert.equal(repeat.attempt, "blocked");
  assert.equal(repeat.reason, "hourly_limit");
  assert.equal(f.requests.length, 2);
});

test("explicit empty terminal can publish []; malformed zero and a zero-page cursor fail closed", async () => {
  const yes = fake();
  yes.onRequest = (req) => reply(req, payload());
  assert.deepEqual(plain((await yes.run()).view.jobs), []);
  assert.deepEqual(yes.writes, [{ outcome: "complete", jobs: [] }]);
  for (const data of [payload([], null, { success: "false" }), payload([], null, { success: false }),
    payload([], null, { jobCount: 1 }), payload([], "next"), payload([], null, { jobs: [null] })]) {
    const f = fake();
    f.current = priorSnapshot();
    f.onRequest = (req) => reply(req, data);
    const a = await f.run();
    assert.equal(a.attempt, "outage");
    assert.equal(a.view.freshness, "stale");
    assert.equal(a.view.fence, "9");
    assert.equal(a.view.snapshotAt, at(-1800000));
    assert.equal(a.view.jobs[0].availability, "unknown");
    assert.equal(f.requests.length, 1);
    assert.deepEqual(f.writes, [{ outcome: "outage" }]);
  }
});

test("page cap and repeated cursor never replace last good or fetch a fourth page", async () => {
  for (const repeats of [false, true]) {
    const f = fake();
    f.current = priorSnapshot();
    f.onRequest = (r, n) => reply(r, payload([job(String(n + 100))], repeats ? "same" : "page-" + n));
    const result = await f.run();
    assert.equal(result.attempt, "partial");
    assert.equal(result.view.fence, "9");
    assert.equal(result.view.freshness, "stale");
    assert.equal(f.requests.length, repeats ? 2 : 3);
    assert.deepEqual(f.writes, [{ outcome: "partial" }]);
  }
});

test("partial retention uses precise known expiry only; underlying last-good fence and unrelated cards stay", async () => {
  const f = fake();
  f.current = priorSnapshot([saved(), saved({ externalId: "102" })]);
  f.onRequest = (req, n) => n === 1 ? reply(req, payload([job("101", { scheduledExpiryAt: at(-1) })], "next"))
    : reply(req, null, { httpStatus: 502, body: null });
  const result = await f.run();
  assert.equal(result.attempt, "partial");
  assert.deepEqual(plain(result.view.jobs.map(x => x.externalId)), ["102"]);
  assert.deepEqual(plain(f.current.jobs.map(x => x.externalId)), ["101", "102"]);
  assert.equal(f.current.fence, "9");
  assert.equal(f.current.fetchedAt, at(-1800000));
});

test("empty history on failure is unavailable, not an empty successful row set", async () => {
  const f = fake();
  f.onRequest = (req) => reply(req, null, { body: null, httpStatus: 500 });
  const result = await f.run();
  assert.equal(result.attempt, "outage");
  assert.deepEqual(plain(result.view), { freshness: "unavailable", fence: null, snapshotAt: null, jobs: null });
});

test("two workers using the same fake lease produce only one request and one finish", async () => {
  const f = fake();
  let release;
  f.onRequest = (req) => new Promise((resolve) => { release = () => resolve(reply(req)); });
  const first = f.run();
  const second = f.run();
  await setImmediate();
  assert.equal(f.requests.length, 1);
  release();
  const results = await Promise.all([first, second]);
  assert.deepEqual(results.map(x => x.attempt).sort(), ["blocked", "complete"]);
  assert.equal(f.writes.length, 1);
});

test("429 parses delta/date/fallback or indefinite pause; no second request or auth escalation", async () => {
  for (const [retryAfter, retryAfterMs] of [["7200", 7200000], [new Date(now + 180000).toUTCString(), 180000],
    [null, null], ["unknown", null], ["99999999999999", 2678400001]]) {
    const f = fake();
    f.current = priorSnapshot();
    f.onRequest = (req) => reply(req, null, { httpStatus: 429, retryAfter, body: null });
    const result = await f.run();
    assert.equal(result.attempt, "backoff");
    assert.equal(result.view.freshness, "stale");
    assert.deepEqual(f.writes, [{ outcome: "backoff", retryAfterMs }]);
    assert.equal((await f.run()).reason, "cooldown");
    assert.equal(f.requests.length, 1);
  }
});

test("failed fenced 429 write interrupts and cannot cause extra requests on the next manual click", async () => {
  const f = fake();
  f.current = priorSnapshot();
  f.beforeFinish = () => ({ kind: "blocked", reason: "unavailable", retryAt: null });
  f.onRequest = (req) => reply(req, null, { httpStatus: 429, retryAfter: "180", body: null });
  assert.equal((await f.run()).attempt, "interrupted");
  assert.equal((await f.run()).reason, "pending");
  f.advance(3600000);
  f.current.latestAttempt = { ...f.current.latestAttempt, outcome: "interrupted" };
  const result = await f.run();
  assert.equal(result.reason, "needs_reconciliation");
  assert.equal(f.requests.length, 1);
  assert.equal(f.writes.length, 1);
});

test("read denied, missing permit, and ambiguous ledger cannot request", async () => {
  const noDb = fake();
  noDb.onRead = () => { throw new Error("secret"); };
  assert.equal((await noDb.run()).attempt, "blocked");
  assert.deepEqual(noDb.trace, ["read"]);
  const denied = fake();
  denied.beforeReserve = () => ({ kind: "blocked", reason: "unavailable" });
  assert.equal((await denied.run()).attempt, "interrupted");
  assert.deepEqual(denied.trace, ["read", "claim", "reserve"]);
  const ambiguous = fake();
  ambiguous.current = { ...priorSnapshot(), latestAttempt: { fence: "9", at: at(-1), outcome: "mystery" } };
  assert.equal((await ambiguous.run()).reason, "attempt_unconfirmed");
  assert.deepEqual(ambiguous.trace, ["read"]);
});

test("flag changed after reserve or a lease too close to expiry prevents request", async () => {
  const disabled = fake();
  disabled.beforeReserve = (lease) => {
    disabled.enabled = false;
    return { kind: "reserved", attempt: 1, reservedAt: at(0), leaseUntil: lease.leaseUntil };
  };
  assert.equal((await disabled.run()).reason, "disabled_during_pass");
  assert.deepEqual(disabled.trace, ["read", "claim", "reserve"]);
  const short = fake();
  short.beforeReserve = (lease) => ({ kind: "reserved", attempt: 1, reservedAt: at(24999), leaseUntil: lease.leaseUntil });
  assert.equal((await short.run()).reason, "lease_budget");
  assert.equal(short.requests.length, 0);
  assert.equal(short.writes.length, 1);
  const tooLate = fake();
  tooLate.beforeReserve = (lease) => ({ kind: "reserved", attempt: 1, reservedAt: at(25001), leaseUntil: lease.leaseUntil });
  assert.equal((await tooLate.run()).reason, "lease_budget");
  assert.equal(tooLate.requests.length, 0);
});

test("ignoring AbortSignal in a late body cannot publish its result or cause unhandled rejection", async () => {
  const f = fake();
  let reject;
  f.onRequest = () => new Promise((_, failure) => { reject = failure; });
  const active = f.run();
  await setImmediate();
  f.advance(4100);
  const a = await active;
  assert.equal(a.attempt, "outage");
  reject(new Error("late fixture failure"));
  await setImmediate();
  assert.deepEqual(f.writes, [{ outcome: "outage" }]);
  assert.equal(f.requests.length, 1);
});

test("bad cursor/scope binding, oversized body, stale finish and oversized page never complete", async () => {
  for (const variant of [
    (req) => reply(req, payload([job()]), { scope: { ...scope, filter: "manual-qa" } }),
    (req) => reply(req, payload([job()]), { cursor: "wrong" }),
    (req) => reply(req, payload([job()]), { body: new Uint8Array(2 * 1024 * 1024 + 1) }),
    (req) => reply(req, payload(Array.from({ length: 17 }, (_, n) => job(String(n + 101))))),
    (req) => reply(req, payload([job()], "x".repeat(2049))),
  ]) {
    const f = fake();
    f.onRequest = variant;
    assert.equal((await f.run()).attempt, "outage");
    assert.deepEqual(f.writes, [{ outcome: "outage" }]);
  }
  const f = fake();
  f.current = priorSnapshot();
  f.beforeFinish = () => ({ kind: "blocked", reason: "stale_lease", retryAt: null });
  const stale = await f.run();
  assert.equal(stale.attempt, "interrupted");
  assert.equal(stale.view.fence, "9");
  assert.equal(f.writes.length, 1, "one fenced completion attempt, never retry the write");
});

test("wrong provider row and caller cancellation cannot write a new snapshot", async () => {
  const wrong = fake();
  wrong.current = priorSnapshot();
  wrong.onRequest = (req) => reply(req, payload([job("101", { source: "dou" })]));
  const extra = await wrong.run();
  assert.equal(extra.attempt, "partial");
  assert.equal(extra.view.fence, "9");
  assert.deepEqual(wrong.writes, [{ outcome: "partial" }]);

  const abort = fake();
  const caller = new AbortController();
  let resolveLate;
  abort.onRequest = (req) => new Promise((resolve) => { resolveLate = () => resolve(reply(req)); });
  const work = abort.worker()(caller.signal);
  await setImmediate();
  caller.abort();
  assert.equal((await work).attempt, "aborted");
  resolveLate();
  await setImmediate();
  assert.deepEqual(abort.writes, [{ outcome: "aborted" }]);
});

test("PostgreSQL six-digit timestamps are accepted as bounded DB times, not fabricated provider observations", async () => {
  const f = fake();
  const db = (offset) => at(offset).replace(".000Z", ".123456+00:00");
  f.current = { ...priorSnapshot(), fetchedAt: db(-1800000) };
  f.beforeReserve = (lease) => ({ kind: "reserved", attempt: 1, reservedAt: db(0), leaseUntil: lease.leaseUntil });
  f.beforeFinish = (_lease, completion) => ({ kind: "recorded", outcome: completion.outcome, published: true,
    recordedAt: db(1000), cooldownActive: false, retryAt: null });
  const value = await f.run();
  assert.equal(value.attempt, "complete");
  assert.equal(value.view.snapshotAt, "2026-12-14T16:00:01.123Z");
  assert.equal(value.view.jobs[0].checkedAt, null);
});

test("valid same-ID cursor overlap does not duplicate a card, malformed duplicate is not silently discarded", async () => {
  for (const bad of [false, true]) {
    const f = fake();
    f.current = priorSnapshot();
    f.onRequest = (req, n) => n === 1 ? reply(req, payload([job("101")], "next"))
      : reply(req, payload([job("101", bad ? { source: "dou" } : {})]));
    const a = await f.run();
    assert.equal(a.attempt, bad ? "partial" : "complete");
    assert.equal(a.view.jobs.length, 1);
    assert.equal(f.writes.length, 1);
  }
});

test("an interrupted completion cannot display a snapshot past the original 24-hour TTL", async () => {
  const f = fake();
  f.current = { ...priorSnapshot([saved()], "stale"), fetchedAt: at(-86400000 + 1) };
  f.beforeFinish = () => ({ kind: "blocked", reason: "unavailable", retryAt: null });
  f.onRequest = (req) => { f.advance(2); return reply(req); };
  const result = await f.run();
  assert.equal(result.attempt, "interrupted");
  assert.equal(result.view.freshness, "unavailable");
  assert.equal(f.requests.length, 1);
  assert.equal(f.writes.length, 1);
});
