import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";

const { outputText } = ts.transpileModule(
  readFileSync(new URL("../src/server/cron/run-djinni-sync.ts", import.meta.url), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } },
);

class DjinniHtmlError extends Error {
  constructor(message, code) {
    super(message);
    this.code = code;
  }
}

// Load the real sync loop with a virtual clock, fixture pages and an in-memory writer.
// No network, database, global timer changes or credentials are needed.
function fixture(feeds) {
  let now = 0;
  const calls = [], writes = [], completed = [], errors = [], refreshed = [];
  const modules = {
    "@/server/connectors/djinni/client": {
      DjinniHtmlError,
      async searchDjinniVacancies({ keyword, page }) {
        calls.push([keyword, page]);
        const pages = feeds[keyword];
        const jobs = pages?.[page - 1];
        assert.ok(jobs, "Unexpected page: " + keyword + " " + page);
        if (jobs instanceof Error) throw jobs;
        return { jobs, hasNextPage: page < pages.length };
      },
    },
    "@/server/connectors/djinni/mapper": {
      mapDjinniVacancy(job) {
        now += job.mapMs ?? 0;
        return job;
      },
    },
    "@/server/services/parser-run-service": {
      createParserRun: async () => ({ id: "run" }),
      completeParserRun: async (_, report) => completed.push(report),
      logParserError: async (_, error) => errors.push(error),
    },
    "@/server/services/vacancy-persistence": {
      async persistVacancy(job, options) {
        assert.equal(options.skipUnchanged, true);
        assert.equal(options.precomputeMatch, false);
        if (job.fail) throw new Error("Fixture write failed");
        writes.push(job.externalId);
        now += job.writeMs ?? 0;
        return { action: job.action ?? "created" };
      },
    },
    "@/server/services/vacancy-access": {
      refreshSubscribedVacancies: async (source) => refreshed.push(source),
    },
  };
  const exports = {};
  runInNewContext(outputText, {
    exports, Date: { now: () => now }, Error,
    require(name) {
      assert.ok(Object.hasOwn(modules, name), "Unexpected import: " + name);
      return modules[name];
    },
  });
  return { sync: exports.runDjinniSync, calls, writes, completed, errors, refreshed };
}

const job = (externalId, extra) => ({ externalId, ...extra });

test("both categories get a first page and a write before a slow QA page consumes the budget", async () => {
  const f = fixture({
    QA: [[job("q1", { writeMs: 55_000 }), job("q2", { writeMs: 45_000 }), job("q3")]],
    "QA Automation": [[job("a1")]],
  });
  const result = await f.sync();
  assert.deepEqual(f.calls, [["QA", 1], ["QA Automation", 1]]);
  assert.deepEqual(f.writes, ["q1", "a1", "q2"]);
  assert.equal(result.status, "partial");
  assert.equal(result.fetchedCount, 4);
  assert.equal(result.acceptedCount, 3);
  assert.equal(f.completed[0].details.hasMore, true);
});

test("the deadline reached during mapping does not count an unpersisted final item", async () => {
  const f = fixture({ QA: [[job("q1", { mapMs: 99_999 }), job("q2", { mapMs: 1 })]] });
  const result = await f.sync({ keyword: " QA " });
  assert.deepEqual(f.calls, [["QA", 1]]);
  assert.deepEqual(f.writes, ["q1"]);
  assert.equal(result.status, "partial");
  assert.equal(result.acceptedCount, 1);
  assert.equal(f.completed[0].acceptedCount, 1);
  assert.equal(f.completed[0].details.hasMore, true);
});

test("each external ID is written once across categories, even across page boundaries", async () => {
  const f = fixture({
    QA: [[job("same")], [job("a1", { action: "updated" }), job("q2", { action: "duplicate" })], [job("q3")]],
    "QA Automation": [[job("a1", { action: "updated" }), job("same")]],
  });
  const result = await f.sync({ triggerType: "cron" });
  assert.deepEqual(f.calls, [["QA", 1], ["QA Automation", 1], ["QA", 2], ["QA", 3]]);
  assert.deepEqual(f.writes, ["same", "a1", "q2", "q3"]);
  assert.equal(result.status, "success");
  assert.equal(result.fetchedCount, 6);
  assert.equal(result.acceptedCount, 4);
  assert.equal(result.createdCount, 2);
  assert.equal(result.updatedCount, 1);
  assert.equal(result.duplicateCount, 1);
  assert.equal(result.acceptedCount, result.createdCount + result.updatedCount + result.duplicateCount);
  assert.equal(f.completed[0].details.pagesFetched, 4);
  assert.equal(f.completed[0].details.hasMore, false);
  assert.deepEqual(f.refreshed, ["djinni"]);
});

test("a page cap applies per category and unfinished categories make the run partial", async () => {
  const f = fixture({
    QA: [[job("q1")], [job("q2")], [job("q3")]],
    "QA Automation": [[job("a1")], [job("a2")]],
  });
  const result = await f.sync({ pages: 2 });
  assert.deepEqual(f.calls, [["QA", 1], ["QA Automation", 1], ["QA", 2], ["QA Automation", 2]]);
  assert.equal(result.status, "partial");
  assert.equal(result.acceptedCount, 4);
  assert.equal(f.completed[0].details.hasMore, true);
  assert.deepEqual(f.refreshed, []);
});

test("one custom keyword and an empty terminal page do not add requests", async () => {
  const f = fixture({ SDET: [[job("s1")], []] });
  const result = await f.sync({ keyword: " SDET " });
  assert.deepEqual(f.calls, [["SDET", 1], ["SDET", 2]]);
  assert.equal(result.status, "success");
  assert.equal(result.acceptedCount, 1);
});

test("a failed second fetch preserves available rows and still rejects with the provider error", async () => {
  const error = new DjinniHtmlError("Rate limited", "djinni_rate_limited");
  const f = fixture({ QA: [[job("q1"), job("q2")]], "QA Automation": [error] });
  await assert.rejects(f.sync({ triggerType: "cron" }), (reason) => reason === error);
  assert.deepEqual(f.writes, ["q1", "q2"]);
  assert.deepEqual(f.refreshed, []);
  assert.equal(f.errors[0].retryable, true);
  assert.equal(f.completed.length, 1);
  assert.equal(f.completed[0].status, "failed");
  assert.equal(f.completed[0].acceptedCount, 2);
});

test("a failed write is not accepted and is not reported as a success", async () => {
  const f = fixture({ QA: [[job("q1"), job("q2", { fail: true })]] });
  await assert.rejects(f.sync({ keyword: "QA" }), /Fixture write failed/);
  assert.deepEqual(f.writes, ["q1"]);
  assert.equal(f.completed[0].status, "failed");
  assert.equal(f.completed[0].acceptedCount, 1);
  assert.equal(f.completed[0].errorCount, 1);
});

test("finishing a write at the exact deadline defers the next page, not a completed feed", async () => {
  for (const more of [true, false]) {
    const pages = [[job("first", { writeMs: 100_000 })]];
    if (more) pages.push([job("later")]);
    const f = fixture({ QA: pages });
    const result = await f.sync({ keyword: "QA" });
    assert.deepEqual(f.calls, [["QA", 1]]);
    assert.deepEqual(f.writes, ["first"]);
    assert.equal(result.status, more ? "partial" : "success");
    assert.equal(f.completed[0].details.hasMore, more);
  }
});

// The client can wait between pages or back off after a 429. Check the real
// client against a fake clock and fake HTTP responses, not just the sync loop.
const clientCode = ts.transpileModule(
  readFileSync(new URL("../src/server/connectors/djinni/client.ts", import.meta.url), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } },
).outputText;

function clientFixture() {
  let now = 0, requests = 0;
  const exports = {};
  runInNewContext(clientCode, {
    exports, AbortController, URLSearchParams, Date: { now: () => now },
    require(name) {
      assert.equal(name, "@/lib/vacancy-description");
      return { vacancyDescriptionToText: (text) => text };
    },
    setTimeout(callback, ms) {
      // Run the page delay and retry backoff synchronously. The simulated
      // response arrives immediately, before its 15-second abort timer.
      if (ms < 15_000) {
        now += ms;
        callback();
      }
    },
    clearTimeout() {},
    async fetch() {
      requests++;
      if (requests === 1) return new Response("", { status: 429, headers: { "Retry-After": "1" } });
      return new Response('<script type="application/ld+json">{"@type":"JobPosting","title":"QA"}</script>');
    },
  });
  return { search: exports.searchDjinniVacancies, count: () => requests };
}

test("a page delay ending at the deadline does not start an HTTP request", async () => {
  const f = clientFixture();
  assert.equal(await f.search({ page: 2, deadline: 800 }), null);
  assert.equal(f.count(), 0);
});

test("a 429 retry starts only when the backoff ends before the deadline", async () => {
  const expired = clientFixture();
  assert.equal(await expired.search({ deadline: 1_000 }), null);
  assert.equal(expired.count(), 1);
  const available = clientFixture();
  const response = await available.search({ deadline: 1_001 });
  assert.equal(available.count(), 2);
  assert.equal(response.jobs[0].title, "QA");
});
