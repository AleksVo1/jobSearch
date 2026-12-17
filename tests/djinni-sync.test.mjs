import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";

const { outputText } = ts.transpileModule(
  readFileSync(new URL("../src/server/cron/run-djinni-sync.ts", import.meta.url), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } },
);

class DjinniHtmlError extends Error {
  constructor(message, code, status) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

// Load the real sync loop with a virtual clock, fixture pages and an in-memory writer.
// No network, database, global timer changes or credentials are needed.
function fixture(feeds, client, lifecycle) {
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
        return { ...job, externalId: job.externalId ?? job.id };
      },
    },
    "@/server/services/parser-run-service": {
      createParserRun: async () => ({ id: "run" }),
      async completeParserRun(id, report, options) {
        completed.push(report);
        await lifecycle?.completeParserRun(id, report, options);
      },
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
  if (client) modules["@/server/connectors/djinni/client"] = client;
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

test("an unproven empty page cannot mark the run complete, even if the client returns it", async () => {
  const f = fixture({ SDET: [[job("s1")], []] });
  const result = await f.sync({ keyword: " SDET " });
  assert.deepEqual(f.calls, [["SDET", 1], ["SDET", 2]]);
  assert.equal(result.status, "partial");
  assert.equal(result.acceptedCount, 1);
  assert.equal(f.errors[0].code, "djinni_html_structure_error");
  assert.equal(f.completed[0].details.hasMore, true);
  assert.deepEqual(f.refreshed, []);
});

test("an unknown fetch failure preserves available rows without marking them complete", async () => {
  const error = new DjinniHtmlError("Unexpected response", "djinni_unknown");
  const f = fixture({ QA: [[job("q1"), job("q2")]], "QA Automation": [error] });
  await assert.rejects(f.sync({ triggerType: "cron" }), (reason) => reason === error);
  assert.deepEqual(f.writes, ["q1", "q2"]);
  assert.deepEqual(f.refreshed, []);
  assert.equal(f.errors[0].retryable, false);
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

function isolatedSource(path, modules = {}) {
  const code = ts.transpileModule(readFileSync(new URL("../src/" + path + ".ts", import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const exports = {};
  runInNewContext(code, {
    exports, URL, URLSearchParams,
    require(name) {
      assert.ok(Object.hasOwn(modules, name), "Unexpected import: " + name);
      return modules[name];
    },
  });
  return exports;
}

const linkModule = isolatedSource("server/connectors/djinni/job-url");

function clientFixture(responses, advance = (ms) => ms) {
  let now = 0;
  const requests = [];
  const exports = {};
  class Clock extends Date {
    static now() { return now; }
  }
  runInNewContext(clientCode, {
    exports, AbortController, URL, URLSearchParams, Date: Clock, Error,
    require(name) {
      if (name === "./job-url") return linkModule;
      assert.equal(name, "@/lib/vacancy-description");
      return { vacancyDescriptionToText: (text) => text };
    },
    setTimeout(callback, ms) {
      // The mock always responds immediately, before the 15-second abort timer.
      if (ms !== 15_000) {
        now += advance(ms);
        callback();
      }
    },
    clearTimeout() {},
    async fetch() {
      const response = responses[requests.length];
      requests.push(now);
      assert.ok(response, "Unexpected additional request");
      if (response instanceof Error) throw response;
      return response;
    },
  });
  return { client: exports, search: exports.searchDjinniVacancies, requests };
}

const posting = (id = "q1", more = false) => new Response(
  `<script type="application/ld+json">{"@type":"JobPosting","title":"QA","identifier":"${id}"}</script>`
    + (more ? '<a rel="next">Next</a>' : ""),
);
const limited = (value, headers = {}) => new Response("", {
  status: 429, headers: value === undefined ? headers : { ...headers, "Retry-After": value },
});

test("a page delay ending at the deadline does not start an HTTP request", async () => {
  const f = clientFixture([]);
  assert.equal(await f.search({ page: 2, deadline: 800 }), null);
  assert.deepEqual(f.requests, []);
});

test("a promised page without valid JobPosting data preserves previous rows and marks cron partial", async () => {
  for (const html of [
    "", "<html>Unexpected</html>", '<script type="application/ld+json">{bad</script><a rel="next">Next</a>',
    '<script type="application/ld+json">{"@type":"JobPosting"}</script>',
  ]) {
    const http = clientFixture([posting("q1", true), new Response(html)]);
    const f = fixture({}, http.client);
    const result = await f.sync({ keyword: "QA", triggerType: "cron" });
    assert.deepEqual(http.requests, [0, 800]);
    assert.deepEqual(f.writes, ["q1"]);
    assert.deepEqual(f.refreshed, ["djinni"]);
    assert.equal(result.status, "partial");
    assert.equal(result.acceptedCount, 1);
    assert.equal(result.errorCount, 1);
    assert.equal(f.completed.length, 1);
    assert.equal(f.completed[0].details.hasMore, true);
    assert.equal(f.completed[0].details.errorCode, "djinni_html_structure_error");
    assert.equal(f.errors[0].details.page, 2);
  }
});

test("a verified last page with real jobs still completes successfully", async () => {
  const http = clientFixture([posting("q1", true), posting("q2")]);
  const f = fixture({}, http.client);
  const result = await f.sync({ keyword: "QA" });
  assert.deepEqual(http.requests, [0, 800]);
  assert.deepEqual(f.writes, ["q1", "q2"]);
  assert.equal(result.status, "success");
  assert.equal(f.completed[0].details.hasMore, false);
  assert.equal(f.errors.length, 0);
});

test("no accepted rows means failed, never partial, for invalid HTML or a rate limit", async () => {
  for (const [first, code] of [[new Response(""), "djinni_html_structure_error"], [limited("120"), "djinni_rate_limited"]]) {
    const http = clientFixture([first]);
    const f = fixture({}, http.client);
    await assert.rejects(f.sync({ triggerType: "cron" }), { code });
    assert.deepEqual(http.requests, [0]);
    assert.deepEqual(f.refreshed, []);
    assert.deepEqual(f.writes, []);
    assert.equal(f.errors.length, 1);
    assert.equal(f.completed[0].status, "failed");
    assert.equal(f.completed[0].details.hasMore, true);
  }
});

test("HTTP 429 on a second category keeps and associates results without retrying too soon", async () => {
  const http = clientFixture([posting("q1", true), limited("120")]);
  const f = fixture({}, http.client);
  const result = await f.sync({ triggerType: "cron" });
  assert.deepEqual(http.requests, [0, 0]);
  assert.deepEqual(f.writes, ["q1"]);
  assert.deepEqual(f.refreshed, ["djinni"]);
  assert.equal(result.status, "partial");
  assert.equal(result.acceptedCount, 1);
  assert.equal(f.errors[0].retryable, true);
  assert.equal(f.errors[0].details.retryAfterMs, 120_000);
  assert.equal(f.errors[0].details.reason, "retry_exceeds_deadline");
  assert.equal(f.completed[0].details.errorCode, "djinni_rate_limited");
  assert.equal(f.completed[0].details.hasMore, true);
});

for (const [code, failure] of [
  ["djinni_timeout", () => Object.assign(new Error("Timed out"), { name: "AbortError" })],
  ["djinni_network_error", () => new TypeError("Connection closed")],
]) {
  test(code + " preserves the first category and refreshes only the established cron path", async () => {
    for (const triggerType of ["manual", "cron"]) {
      const http = clientFixture([posting("q1", true), failure()]);
      const f = fixture({}, http.client);
      const result = await f.sync({ triggerType });
      assert.deepEqual(http.requests, [0, 0]);
      assert.deepEqual(f.writes, ["q1"]);
      assert.deepEqual(f.refreshed, triggerType === "cron" ? ["djinni"] : []);
      assert.equal(result.status, "partial");
      assert.equal(result.acceptedCount, 1);
      assert.equal(result.errorCount, 1);
      assert.equal(f.errors[0].retryable, true);
      assert.equal(f.completed.length, 1);
      assert.equal(f.completed[0].details.errorCode, code);
      assert.equal(f.completed[0].details.hasMore, true);
    }
  });

  test(code + " fails without accepting or associating anything when the first request fails", async () => {
    const http = clientFixture([failure()]);
    const f = fixture({}, http.client);
    await assert.rejects(f.sync({ triggerType: "cron" }), { code });
    assert.deepEqual(http.requests, [0]);
    assert.deepEqual(f.writes, []);
    assert.deepEqual(f.refreshed, []);
    assert.equal(f.errors[0].retryable, true);
    assert.equal(f.completed[0].status, "failed");
    assert.equal(f.completed[0].acceptedCount, 0);
  });
}

test("a forbidden response stays a hard error even after a valid first category", async () => {
  const http = clientFixture([posting(), new Response("", { status: 403 })]);
  const f = fixture({}, http.client);
  await assert.rejects(f.sync({ triggerType: "cron" }), { code: "djinni_forbidden" });
  assert.deepEqual(http.requests, [0, 0]);
  assert.deepEqual(f.writes, ["q1"]);
  assert.deepEqual(f.refreshed, []);
  assert.equal(f.errors[0].retryable, false);
  assert.equal(f.completed[0].status, "failed");
});

test("a concurrent provider interruption never hides a persistence failure", async () => {
  for (const code of ["djinni_rate_limited", "djinni_timeout", "djinni_network_error", "djinni_html_structure_error"]) {
    const error = new DjinniHtmlError("Provider interrupted", code);
    const f = fixture({ QA: [[job("q1"), job("q2", { fail: true })]], "QA Automation": [error] });
    await assert.rejects(f.sync({ triggerType: "cron" }), /Fixture write failed/);
    assert.deepEqual(f.writes, ["q1"]);
    assert.deepEqual(f.refreshed, []);
    assert.equal(f.completed[0].status, "failed");
    assert.equal(f.completed[0].details.errorCode, "djinni_unexpected_error");
  }
});

test("one bounded retry honors numeric seconds and HTTP dates including clock skew", async () => {
  for (const [value, delay, headers] of [
    ["0", 1_000], ["1", 1_000], ["10", 10_000],
    [new Date(7_000).toUTCString(), 7_000],
    [new Date(3_000).toUTCString(), 5_000, { Date: new Date(-2_000).toUTCString() }],
  ]) {
    const f = clientFixture([limited(value, headers), posting()]);
    const response = await f.search({ deadline: delay + 1 });
    assert.deepEqual(f.requests, [0, delay]);
    assert.equal(response.jobs[0].title, "QA");
  }
});

test("an excessive, absent, invalid or unsafe Retry-After never becomes a shorter retry", async () => {
  for (const [value, deadline, reason] of [
    ["1", 1_000, "retry_exceeds_deadline"],
    ["120", 20_000, "retry_exceeds_deadline"],
    [new Date(120_000).toUTCString(), 20_000, "retry_exceeds_deadline"],
    ["11", 100_000, "retry_exceeds_wait_limit"],
    ...[undefined, "", "-1", "1.5", "tomorrow", "1e2", "99999999999999999999"].map(
      (raw) => [raw, 100_000, "missing_or_invalid_retry_after"],
    ),
  ]) {
    const f = clientFixture([limited(value)]);
    await assert.rejects(f.search({ deadline }), (error) =>
      error.code === "djinni_rate_limited" && error.status === 429 && error.details.reason === reason);
    assert.deepEqual(f.requests, [0]);
  }
});

test("a clock jump or the retry cap cannot cause another request", async () => {
  for (const elapsed of [999, 2_000]) {
    const f = clientFixture([limited("1")], () => elapsed);
    await assert.rejects(f.search({ deadline: 2_000 }), { code: "djinni_rate_limited" });
    assert.deepEqual(f.requests, [0]);
  }
  const f = clientFixture([limited("1"), limited("1")]);
  await assert.rejects(f.search({ deadline: 20_000 }), (error) => error.details.reason === "retry_limit_reached");
  assert.deepEqual(f.requests, [0, 1_000]);
});

const jobPage = (items, more = false) => new Response(
  `<script type="application/ld+json">${JSON.stringify({ "@graph": items.map(
    (item) => ({ "@type": "JobPosting", ...item }),
  ) })}</script>` + (more ? '<a rel="next">Next</a>' : ""),
);

test("sparse legitimate JobPosting records still work without optional fields", async () => {
  const http = clientFixture([jobPage([
    { title: " QA " }, { identifier: "q1" }, { identifier: 42 },
    { identifier: { value: "q2" } }, { identifier: { value: 43 } },
    { url: "https://djinni.co/jobs/123-example/" }, { identifier: "   ", url: "/jobs/456-test/" },
  ])]);
  const result = await http.search({ keyword: "QA" });
  assert.deepEqual(Array.from(result.jobs, (row) => row.id), [
    undefined, "q1", "42", "q2", "43", "https://djinni.co/jobs/123-example/", "/jobs/456-test/",
  ]);
  assert.equal(result.jobs[0].title, "QA");
  assert.equal(result.invalidJobCount, undefined);
});

test("empty schema nodes do not create placeholder vacancies", async () => {
  const http = clientFixture([jobPage([
    {}, { title: "  ", url: " ", identifier: "" }, { identifier: { value: {} } },
    { identifier: false }, { url: "not a link" }, { identifier: [], title: null },
  ])]);
  const f = fixture({}, http.client);
  await assert.rejects(f.sync({ triggerType: "cron" }), { code: "djinni_html_structure_error" });
  assert.deepEqual(f.writes, []);
  assert.deepEqual(f.refreshed, []);
  assert.equal(f.errors[0].details.invalidJobCount, 6);
  assert.equal(f.completed[0].status, "failed");
});

test("mixed records preserve valid neighbors, other categories and later pages but remain partial", async () => {
  const http = clientFixture([
    jobPage([{ identifier: "q1" }, {}, { title: "  " }, { identifier: "q2" }], true),
    posting("a1"), posting("q3"),
  ]);
  const f = fixture({}, http.client);
  const result = await f.sync({ triggerType: "cron" });
  assert.deepEqual(http.requests, [0, 0, 800]);
  assert.deepEqual(f.writes, ["q1", "a1", "q2", "q3"]);
  assert.deepEqual(f.refreshed, ["djinni"]);
  assert.equal(result.status, "partial");
  assert.equal(result.acceptedCount, 4);
  assert.equal(result.errorCount, 1);
  assert.equal(f.completed[0].details.hasMore, true);
  assert.equal(f.completed[0].details.invalidJobCount, 2);
  assert.equal(f.completed[0].details.errorCode, "djinni_html_structure_error");
});

test("typed upstream 5xx responses never retry; only a run with saved rows goes partial", async () => {
  for (const status of [500, 503, 599]) {
    const failure = () => new Response("upstream body", { status });
    const empty = clientFixture([failure()]);
    const first = fixture({}, empty.client);
    await assert.rejects(first.sync({ triggerType: "cron" }), { code: "djinni_http_error", status });
    assert.deepEqual(empty.requests, [0]);
    assert.deepEqual(first.refreshed, []);
    assert.equal(first.completed[0].status, "failed");
    const http = clientFixture([posting("q1"), failure()]);
    const f = fixture({}, http.client);
    const result = await f.sync({ triggerType: "cron" });
    assert.deepEqual(http.requests, [0, 0]);
    assert.deepEqual(f.writes, ["q1"]);
    assert.deepEqual(f.refreshed, ["djinni"]);
    assert.equal(result.status, "partial");
    assert.equal(f.errors[0].code, "djinni_http_error");
    assert.equal(f.errors[0].details.status, status);
    assert.equal(f.completed[0].details.hasMore, true);
  }
});

test("an unrelated status, non-integer or untyped 5xx cannot trigger a partial association", async () => {
  for (const [code, status] of [
    ["djinni_http_error", 404], ["djinni_http_error", 499], ["djinni_http_error", 600],
    ["djinni_http_error", "503"], ["djinni_http_error", 500.5], ["djinni_unknown", 503],
  ]) {
    const error = new DjinniHtmlError("Unexpected response", code, status);
    const f = fixture({ QA: [[job("q1")]], "QA Automation": [error] });
    await assert.rejects(f.sync({ triggerType: "cron" }), (reason) => reason === error);
    assert.deepEqual(f.writes, ["q1"]);
    assert.deepEqual(f.refreshed, []);
    assert.equal(f.completed[0].status, "failed");
  }
});

test("a relative detail link becomes usable without changing the source ID or content hash", async () => {
  const normalization = isolatedSource("server/services/vacancy-normalization", {
    "node:crypto": { createHash },
    "@/features/vacancies/domains": isolatedSource("features/vacancies/domains"),
    "@/lib/constants/vacancy": isolatedSource("lib/constants/vacancy"),
    "@/lib/dates/normalize-date": isolatedSource("lib/dates/normalize-date"),
  });
  const { mapDjinniVacancy } = isolatedSource("server/connectors/djinni/mapper", {
    "@/server/services/vacancy-normalization": normalization, "./job-url": linkModule,
  });
  const { safeExternalHref } = isolatedSource("lib/utils", { clsx: {}, "tailwind-merge": {} });
  for (const [url, identifier] of [
    ["/jobs/456-test/"], ["/jobs/457/"], ["/jobs/458-qa/?from=jobs#details", "stable-458"],
    ["https://djinni.co/jobs/459-original/"], ["https://example.org/jobs/460-test/"],
  ]) {
    const http = clientFixture([jobPage([{ identifier, url, title: "QA" }])]);
    const [job] = (await http.search({})).jobs;
    const original = normalization.normalizeVacancy({
      source: "djinni", externalId: identifier ?? url, title: "QA", vacancyUrl: url, payload: job,
    });
    const vacancy = mapDjinniVacancy(job);
    assert.equal(vacancy.externalId, original.externalId);
    assert.equal(vacancy.contentHash, original.contentHash);
    assert.equal(vacancy.payload.url, url);
    assert.equal(safeExternalHref(vacancy.vacancyUrl), new URL(url, "https://djinni.co").href);
  }
  const noLink = mapDjinniVacancy({ id: "461", title: "QA" });
  assert.equal(safeExternalHref(noLink.vacancyUrl), undefined);
});

test("never build an original link from unproven or invalid relative paths", () => {
  for (const url of [
    "/jobs/", "/jobs/qa/", "/jobs/123/../other/", "/jobs/123-%2Fother/",
    "/jobs/123/%2e%2e/", "/jobs/123%ZZ/", "//example.org/jobs/123/", "ftp://example.org/jobs/123",
    "/jobs/1 foo/", "/applications/123", "https://user@example.org/jobs/1",
  ]) assert.equal(linkModule.djinniSourceLink(url), undefined);
});

// Exercise the real run-completion and retention decision. Only database I/O is replaced.
function recordingLifecycle() {
  let purges = 0;
  const reports = [];
  const db = {
    select: () => ({ from: () => ({ where: () => ({ limit: async () => [] }) }) }),
    update: () => ({ set: (report) => ({ where: async () => reports.push(report) }) }),
  };
  const service = isolatedSource("server/services/parser-run-service", {
    "drizzle-orm": { and: () => true, eq: () => true },
    "./displayed-run-status": { NATIVE_RUN_TIMEOUT_MS: 300_000 },
    "@/lib/db": { getDb: () => db },
    "@/lib/db/schema": { parserRuns: {} },
    "@/server/services/vacancy-retention-service": { deleteExpiredVacancies: async () => ++purges },
  });
  return { ...service, reports, purges: () => purges };
}

test("recovering saved Djinni rows must not introduce an age purge on any interrupted pass", async () => {
  for (const second of [
    new Response(""), limited("120"), new Response("", { status: 503 }),
    new TypeError("Connection closed"), Object.assign(new Error("Timeout"), { name: "AbortError" }),
    jobPage([{ identifier: "a1" }, {}]),
  ]) {
    const lifecycle = recordingLifecycle();
    const http = clientFixture([posting("q1"), second]);
    const f = fixture({}, http.client, lifecycle);
    const result = await f.sync({ triggerType: "cron" });
    assert.equal(result.status, "partial");
    assert.equal(f.writes[0], "q1");
    assert.deepEqual(f.refreshed, ["djinni"]);
    assert.equal(lifecycle.reports.length, 1);
    assert.equal(lifecycle.reports[0].details.removedExpiredCount, 0);
    assert.equal(lifecycle.purges(), 0);
  }
});

test("retention defaults stay unchanged for clean syncs, ordinary page caps and other callers", async () => {
  const lifecycle = recordingLifecycle();
  const clean = fixture({ QA: [[job("q1")]] }, undefined, lifecycle);
  await clean.sync({ keyword: "QA" });
  assert.equal(lifecycle.purges(), 1);
  const capped = fixture({ QA: [[job("q1")], [job("q2")]] }, undefined, lifecycle);
  await capped.sync({ keyword: "QA", pages: 1 });
  assert.equal(lifecycle.purges(), 2);
  await lifecycle.completeParserRun("other", { status: "partial", acceptedCount: 1 });
  assert.equal(lifecycle.purges(), 3);
  await lifecycle.completeParserRun("other", { status: "partial", acceptedCount: 0 });
  await lifecycle.completeParserRun("other", { status: "failed", acceptedCount: 1 });
  assert.equal(lifecycle.purges(), 3);
});
