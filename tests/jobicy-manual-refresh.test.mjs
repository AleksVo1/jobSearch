import assert from "node:assert/strict";
import test from "node:test";
import { createJobicyManualRefresh } from "../src/features/vacancies/jobicy-manual-refresh.ts";

const scope = { source: "jobicy", country: "UA", filter: "qa", version: 1 };
const reply = (status, payload, headers = {}) => Response.json(payload, { status, headers });
const outcome = (status, attempt, headers) => reply(status, { scope, attempt, diagnostic: "OPAQUE_SYNTHETIC_DO_NOT_SHOW" }, headers);
const deferred = () => {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
};
function witness() {
  const updates = [];
  let reads = 0;
  return { updates, reads: () => reads, callbacks: {
    update: state => updates.push(state),
    reread: () => { reads++; },
  } };
}

test("passive mount, bodyless same-origin click once, then reread only the existing view", async () => {
  const w = witness();
  const calls = [];
  const held = deferred();
  const controller = createJobicyManualRefresh((...args) => { calls.push(args); return held.promise; });
  assert.equal(calls.length, 0);
  assert.equal(w.reads(), 0);
  const pending = controller.run(w.callbacks);
  await controller.run(w.callbacks);
  assert.equal(calls.length, 1);
  assert.deepEqual(w.updates, [{ kind: "loading" }]);
  const [[path, init]] = calls;
  assert.equal(path, "/api/sources/pilot/jobicy/refresh");
  assert.equal(init.signal.aborted, false);
  assert.deepEqual({ ...init, signal: undefined }, {
    method: "POST", credentials: "same-origin", mode: "same-origin", cache: "no-store", redirect: "error", signal: undefined,
  });
  assert.equal(w.reads(), 0);
  held.resolve(outcome(200, "complete"));
  await pending;
  assert.deepEqual(w.updates, [{ kind: "loading" }, { kind: "complete" }]);
  assert.equal(w.reads(), 1);
});

test("429 respects valid Retry-After without a timer, retry at the eligible deliberate click only", async () => {
  let time = 1_000_000;
  let calls = 0;
  const w = witness();
  const c = createJobicyManualRefresh(() => ++calls === 1
    ? Promise.resolve(outcome(429, "backoff", { "Retry-After": "60" }))
    : Promise.resolve(outcome(200, "partial")), () => time);
  await c.run(w.callbacks);
  assert.deepEqual(w.updates.at(-1), { kind: "backoff", retryAt: 1_060_000 });
  await c.run(w.callbacks);
  time = 1_059_999;
  await c.run(w.callbacks);
  assert.equal(calls, 1);
  assert.equal(w.reads(), 0);
  time++;
  await Promise.resolve();
  assert.equal(calls, 1);
  await c.run(w.callbacks);
  assert.equal(calls, 2);
  assert.equal(w.reads(), 1);
  assert.deepEqual(w.updates.at(-1), { kind: "partial" });
  for (const token of [null, "2.4", "0", "2678401", "99999999", "opaque"]) {
    const w = witness();
    let dispatched = 0, unknownTime = 1_000_000;
    const c = createJobicyManualRefresh(async () => {
      dispatched++;
      return new Response(null, { status: 429, headers: token ? { "Retry-After": token } : {} });
    }, () => unknownTime);
    await c.run(w.callbacks);
    assert.deepEqual(w.updates.at(-1), { kind: "backoff", retryAt: null });
    unknownTime += 365 * 24 * 60 * 60 * 1000;
    await c.run(w.callbacks);
    assert.equal(dispatched, 1, "unknown timing never enables another POST in this view");
    assert.equal(w.reads(), 0);
  }
});

test("exact 31-day server cooldown is finite and does not enable a premature deliberate POST", async () => {
  const started = 1_000_000;
  const max = 31 * 24 * 60 * 60 * 1000;
  let time = started, calls = 0;
  const w = witness();
  const c = createJobicyManualRefresh(async () => {
    calls++;
    return calls === 1 ? outcome(429, "backoff", { "Retry-After": "2678400" }) : outcome(200, "complete");
  }, () => time);
  await c.run(w.callbacks);
  assert.deepEqual(w.updates.at(-1), { kind: "backoff", retryAt: started + max });
  time = started + max - 1;
  await c.run(w.callbacks);
  assert.equal(calls, 1);
  time++;
  assert.equal(calls, 1, "elapsing a cooldown alone cannot start a POST");
  await c.run(w.callbacks);
  assert.equal(calls, 2);
});

test("409/known unavailable/unknown failures stay distinct; do not show server diagnostics or reread", async () => {
  const examples = [
    [() => outcome(409, "pending"), "busy"],
    [() => outcome(503, "unconfirmed"), "unconfirmed"],
    [() => reply(503, { code: "unavailable", error: "opaque" }), "unavailable"],
    [() => reply(401, { code: "auth_required" }), "unavailable"],
    [() => reply(403, { code: "same_origin_required" }), "unavailable"],
    [() => reply(404, { code: "not_found" }), "unavailable"],
    [() => reply(408, { code: "request_aborted" }), "unconfirmed"],
    [() => reply(200, { scope: { ...scope, country: "PL" }, attempt: "complete" }), "unconfirmed"],
    [() => outcome(503, "complete"), "unconfirmed"],
    [() => new Response("opaque-provider/gateway", { status: 200 }), "unconfirmed"],
    [() => { throw new Error("opaque-provider/network"); }, "unconfirmed"],
  ];
  for (const [fn, wanted] of examples) {
    const w = witness();
    const c = createJobicyManualRefresh(async () => fn());
    await c.run(w.callbacks);
    assert.deepEqual(w.updates, [{ kind: "loading" }, { kind: wanted }]);
    assert.equal(w.reads(), 0);
  }
});

test("cancellation at dispatch or unmount does not fetch or report obsolete success/error", async () => {
  let requests = 0;
  const c = createJobicyManualRefresh(() => { requests++; throw new Error("no dispatch allowed"); });
  await c.run({ update: () => c.cancel(), reread: () => assert.fail("no view reread") });
  assert.equal(requests, 0);
  for (const [oldStatus, oldOutcome] of [[200, "complete"], [503, "unconfirmed"]]) {
    const oldest = deferred(), current = deferred(), seen = [];
    const c = createJobicyManualRefresh((_path, { signal }) => {
      seen.push(signal);
      return (seen.length === 1 ? oldest : current).promise;
    });
    const past = witness(), next = witness();
    const first = c.run(past.callbacks);
    c.cancel();
    assert.equal(seen[0].aborted, true);
    const second = c.run(next.callbacks);
    oldest.resolve(outcome(oldStatus, oldOutcome));
    await first;
    assert.deepEqual(past.updates, [{ kind: "loading" }]);
    assert.deepEqual(next.updates, [{ kind: "loading" }]);
    assert.equal(past.reads(), 0);
    current.resolve(outcome(200, "partial"));
    await second;
    assert.deepEqual(next.updates, [{ kind: "loading" }, { kind: "partial" }]);
    assert.equal(next.reads(), 1);
  }
});
