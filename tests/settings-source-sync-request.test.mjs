import assert from "node:assert/strict";
import test from "node:test";
import { createSourceSyncRequest } from "../src/features/vacancies/settings-source-sync-request.ts";
import { createJobicyManualRefresh } from "../src/features/vacancies/jobicy-manual-refresh.ts";

function deferred() {
  let resolve;
  const promise = new Promise(accept => { resolve = accept; });
  return { promise, resolve };
}

const validHref = "/settings?status=success&message=DOU%3A+%2B0+new%2C+0+updated#sources";

test("never-resolving POST clears busy, rereads status without resubmitting, ignores late success", async () => {
  const first = deferred(), second = deferred();
  const calls = [], updates = [], receipts = [];
  let reads = 0;
  const control = createSourceSyncRequest((path, options) => {
    calls.push({ path, options });
    return calls.length === 1 ? first.promise : second.promise;
  }, 5);
  const callbacks = { update: s => updates.push(s), confirmed: r => receipts.push(r), reread: () => reads++ };
  const early = control.run("all", callbacks);
  await control.run("dou", callbacks);
  assert.equal(calls.length, 1);
  assert.deepEqual(updates, [{ kind: "pending", source: "all" }]);
  await early;
  assert.equal(calls[0].options.signal.aborted, true);
  assert.equal(updates.at(-1).kind, "unconfirmed");
  assert.equal(reads, 1);
  assert.equal(calls.length, 1, "read-only timeout path never submits a second POST");
  const next = control.run("dou", callbacks);
  first.resolve(Response.json({ href: "/settings?status=error#sources" }));
  second.resolve(Response.json({ href: validHref }));
  await next;
  assert.deepEqual(receipts, [validHref]);
  assert.deepEqual(calls.map(x => x.path), ["/api/sources/sync?source=all", "/api/sources/sync?source=dou"]);
  assert.equal(reads, 1);
});

test("body decoding shares the timeout; invalid receipts never navigate", async () => {
  for (const output of [
    () => ({ ok: true, json: () => new Promise(() => {}) }),
    () => Response.json({ href: "//example.com/settings#sources" }),
    () => Response.json({ href: "/settings?next=/unexpected#sources" }),
    () => Response.json({ href: validHref }, { status: 503 }),
  ]) {
    const statuses = [];
    let reads = 0;
    const control = createSourceSyncRequest(async () => output(), 3);
    await control.run("all", { update: s => statuses.push(s.kind), confirmed: assert.fail, reread: () => reads++ });
    assert.deepEqual(statuses, ["pending", "unconfirmed"]);
    assert.equal(reads, 1);
  }
});

test("Jobicy body timeout releases the spinner, without extra provider calls or applying late success", async () => {
  const body = deferred();
  const updates = [];
  let calls = 0;
  const control = createJobicyManualRefresh(async () => {
    calls++;
    return { status: 200, json: () => body.promise };
  }, Date.now, 3);
  await control.run({ update: s => updates.push(s.kind), reread: assert.fail });
  body.resolve({ scope: { source: "jobicy", country: "UA", filter: "qa", version: 1 }, attempt: "complete" });
  await Promise.resolve();
  assert.deepEqual(updates, ["loading", "unconfirmed"]);
  assert.equal(calls, 1);
});
