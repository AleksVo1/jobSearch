import assert from "node:assert/strict";
import { test } from "node:test";
import { summarizeSync } from "../src/app/settings/sync-summary.ts";

const names = ["DOU", "Djinni", "robota.ua"];
const done = (status, createdCount = 0, errorCount = 0) => ({
  status: "fulfilled",
  value: { status, createdCount, updatedCount: 0, errorCount },
});
const ok = done("success");
const partial = done("partial");
const failed = done("failed");
const rejected = { status: "rejected", reason: new Error("internal provider detail") };

test("single source: no new roles is a legitimate success, distinct from a partial run", () => {
  assert.deepEqual(summarizeSync(["DOU"], [ok]), {status: "success", message: "DOU: +0 new, 0 updated"});
  const result = summarizeSync(["DOU"], [partial]);
  assert.equal(result.status, "partial");
  assert.match(result.message, /DOU: partial sync .*0 errors/);
});

test("returned failure and rejected action both show an error without raw details", () => {
  for (const outcome of [failed, rejected]) {
    assert.deepEqual(summarizeSync(["Djinni"], [outcome]), {
      status: "error",
      message: "Djinni: sync failed",
    });
  }
});

test("Sync all: identify every partial source, including budget stops with no errors", () => {
  const result = summarizeSync(names, [ok, partial, done("partial", 3, 1)]);
  assert.equal(result.status, "partial");
  assert.match(result.message, /Djinni: partial sync \(\+0 new, 0 updated, 0 errors\)/);
  assert.match(result.message, /robota\.ua: partial sync \(\+3 new, 0 updated, 1 error\)/);
});

test("Sync all: only three successes are green and only three failures are red", () => {
  const outcomes = [ok, partial, failed, rejected];
  for (const a of outcomes) for (const b of outcomes) for (const c of outcomes) {
    const batch = [a, b, c];
    const expected = batch.every(r => r === ok) ? "success"
      : batch.every(r => r === failed || r === rejected) ? "error" : "partial";
    assert.equal(summarizeSync(names, batch).status, expected);
  }
});

test("Sync all: completion order never reassigns a result to another source", async () => {
  let finishFirst;
  const first = new Promise(resolve => { finishFirst = resolve; });
  const batch = Promise.allSettled([first, Promise.reject(rejected.reason), Promise.resolve(partial.value)]);
  finishFirst(done("success", 7).value);
  const result = summarizeSync(names, await batch);
  assert.equal(result.status, "partial");
  assert.equal(result.message, "DOU: +7 new, 0 updated · Djinni: sync failed · robota.ua: partial sync (+0 new, 0 updated, 0 errors)");
});
