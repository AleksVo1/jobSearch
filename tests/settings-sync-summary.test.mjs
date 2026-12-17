import assert from "node:assert/strict";
import { test } from "node:test";
import { summarizeSync, ukrainianSyncSummary } from "../src/app/settings/sync-summary.ts";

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

test("the existing redirect remains readable in English and Ukrainian with mixed results", () => {
  const result = summarizeSync(names, [done("success", 7), rejected, done("partial", 3, 1)]);
  assert.equal(result.message, "DOU: +7 new, 0 updated · Djinni: sync failed · robota.ua: partial sync (+3 new, 0 updated, 1 error)");
  assert.equal(ukrainianSyncSummary(result.message),
    "DOU: додано: 7, оновлено: 0 · Djinni: не вдалося синхронізувати · robota.ua: синхронізацію завершено частково (додано: 3, оновлено: 0, помилок: 1)");
  assert.equal(ukrainianSyncSummary("Djinni: partial sync (+0 new, 12 updated, 2 errors)"),
    "Djinni: синхронізацію завершено частково (додано: 0, оновлено: 12, помилок: 2)");
  assert.equal(ukrainianSyncSummary("Djinni: partial sync (+0 new, 0 updated, 0 errors)"),
    "Djinni: синхронізацію завершено частково (додано: 0, оновлено: 0, помилок: 0)");
});

test("unrelated redirect notices are not translated as trusted source summaries", () => {
  for (const other of ["A personal workspace is required", "Other: sync failed",
    "Djinni: sync failed and more", "Djinni: +2 new, 0 updated · unknown"]) {
    assert.equal(ukrainianSyncSummary(other), null);
  }
});

test("shared Jobicy receipts join native outcomes in both languages without personal counts or false success", async () => {
  const { sourceSettingsHref, syncNotice } = await import("../src/app/settings/sync-summary.ts");
  const states = { updated: "success", partial: "partial", cached: "info", paused: "info", busy: "info", failed: "error" };
  const outcomes = [ok, partial, failed, rejected];
  const retryAt = "2099-12-15T13:01:02.000Z";
  const verifiedRetry = "2099-12-15T14:01:02.000Z";
  const current = { freshness: "fresh", canSync: true, retryAt: verifiedRetry };
  for (const [jobicy, status] of Object.entries(states)) {
    const single = syncNotice({ jobicy, retryAt }, current);
    assert.equal(single.status, status);
    assert.equal(single.retryAt?.toISOString() ?? null, jobicy === "updated" ? null : verifiedRetry);
    assert.match(single.uk, /^Jobicy: [а-яіїє]/u);
    assert.match(single.en, /^Jobicy: [a-z]/);
    assert.equal(syncNotice({ jobicy }, null), null);
    for (const a of outcomes) for (const b of outcomes) for (const c of outcomes) {
      const native = summarizeSync(names, [a, b, c]);
      const url = new URL(sourceSettingsHref({ ...native, jobicy, retryAt }), "https://local.invalid");
      const receipt = syncNotice(Object.fromEntries(url.searchParams), current);
      assert.equal(receipt.status === "success", native.status === "success" && jobicy === "updated");
      assert.equal(receipt.status === "error", native.status === "error" && jobicy === "failed");
      assert.equal(receipt.en, native.message + " · " + single.en);
      assert.equal(receipt.uk, ukrainianSyncSummary(native.message) + " · " + single.uk);
    }
  }
  const incomplete = syncNotice({ jobicy: "partial" }, { ...current, freshness: "unavailable" });
  assert.equal(incomplete.en, "Jobicy: partial sync; the selection was not updated");
  assert.equal(incomplete.uk, "Jobicy: синхронізацію завершено частково, добірку не оновлено");
  assert.equal(syncNotice({ jobicy: "updated" }, { ...current, freshness: "stale" }), null);
  assert.equal(syncNotice({ jobicy: "updated" }, { ...current, freshness: "unavailable" }), null);
  assert.equal(syncNotice({ jobicy: "cached" }, { ...current, freshness: "unavailable" }), null);
  assert.equal(syncNotice({ jobicy: "updated", status: "success", message: "DOU: sync failed" }, current), null);
  for (const check of [
    { ...current, retryAt: null }, { ...current, canSync: false }, { ...current, retryAt: "2020-01-01T00:00:00.000Z" },
  ]) {
    const historical = syncNotice({ jobicy: "cached", retryAt }, check);
    assert.equal(historical.en, "Jobicy: showing saved results");
    assert.equal(historical.retryAt, null);
  }
  for (const bad of ["constructor", "toString", "__proto__", ["updated", "failed"], "private", ""]) {
    assert.equal(sourceSettingsHref({ jobicy: bad, retryAt }), "/settings#sources");
    assert.equal(syncNotice({ jobicy: bad }, current), null);
  }
  for (const bad of ["private", [retryAt], "2026-02-31T00:00:00.000Z", "0"]) {
    assert.equal(sourceSettingsHref({ jobicy: "paused", retryAt: bad }), "/settings?jobicy=paused#sources");
  }
});

test("a concurrent native run is not a failed fetch or a successful zero-row sync in either language", async () => {
  const { syncNotice, sourceSettingsHref } = await import("../src/app/settings/sync-summary.ts");
  const busy = done("busy");
  for (const [results, status] of [[[busy, busy, busy], "info"], [[busy, ok, failed], "partial"]]) {
    const result = summarizeSync(names, results);
    assert.equal(result.status, status);
    const notice = syncNotice(Object.fromEntries(new URL(sourceSettingsHref(result), "https://local.invalid").searchParams));
    assert.equal(notice.status, status);
    assert.match(notice.en, /DOU: sync already in progress/);
    assert.match(notice.uk, /DOU: оновлення вже триває/);
    assert.equal(syncNotice({ ...result, status: "success" }), null);
  }
});
