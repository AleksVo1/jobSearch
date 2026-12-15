import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import { z } from "zod";

function compile(path) {
  return ts.transpileModule(readFileSync(new URL("../src/" + path + ".ts", import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
}

const client = compile("server/connectors/robota/client");
const runner = compile("server/cron/run-robota-sync");
const ids = (count, start = 1) => Array.from({ length: count }, (_, i) => start + i);
const rows = (count) => ids(count).map((id) => ({ id }));

// Reload the actual client and cron module each time. Only completed run details
// and persisted vacancy dates survive a restart, not any module-level state.
function fixture(listings, config = {}) {
  const runs = [], known = new Map(), details = [], writes = [], pages = [];
  async function sync(triggerType = "manual") {
    let now = 0;
    const db = {
      select: () => ({
        from: (table) => ({
          where: () => table === "vacancies"
            ? Array.from(known, ([externalId, date]) => ({ externalId: String(externalId), date }))
            : { orderBy: () => ({ limit: (n) => {
              assert.equal(n, 1);
              return runs.filter(({ details }) => details?.robotaQueueV1 !== undefined).slice(-1);
            } }) },
        }),
      }),
    };
    const modules = {
      zod: { z },
      "drizzle-orm": { sql() {}, eq() {}, and() {}, desc() {}, isNotNull() {} },
      "@/lib/db": { getDb: () => db },
      "@/lib/db/schema": { parserRuns: "parserRuns", vacancies: "vacancies" },
      "@/lib/vacancy-description": { vacancyDescriptionToText: (text) => text },
      "@/server/connectors/robota/mapper": { mapRobotaVacancy: (row) => row },
      "@/server/services/parser-run-service": {
        createParserRun: async () => ({ id: String(runs.length) }),
        completeParserRun: async (_, payload) => runs.push(structuredClone(payload)),
        logParserError: async () => {},
      },
      "@/server/services/vacancy-persistence": {
        async persistVacancy(job, options) {
          assert.equal(options.precomputeMatch, false);
          assert.equal(options.skipUnchanged, true);
          if (config.failWrite === job.id) throw new Error("write failed");
          now += config.writeMs ?? 0;
          writes.push(job.id);
          const action = known.has(job.id) ? "duplicate" : "created";
          known.set(job.id, job.date);
          return { action };
        },
      },
      "@/server/services/vacancy-access": {
        async refreshSubscribedVacancies() {
          if (config.failRefresh) throw new Error("refresh failed");
        },
      },
    };
    async function fetch(url) {
      const { searchParams: params, pathname } = new URL(url);
      if (pathname.endsWith("/search")) {
        assert.equal(params.get("count"), "20");
        assert.equal(params.get("keyWords"), "QA Engineer");
        const page = Number(params.get("page"));
        pages.push(page);
        if (config.failPage === page) return { ok: false, status: 429 };
        const documents = listings.slice(20 * page, 20 * (page + 1));
        return { ok: true, json: () => ({ documents, total: listings.length }) };
      }
      const id = Number(params.get("id"));
      details.push(id);
      now += config.detailMs ?? 0;
      const status = config.http?.(id);
      if (status) return { ok: false, status };
      return { ok: true, json: () => ({
        id, name: "QA", companyName: "Fixture", notebookId: 1, description: "Role",
        isActive: !config.inactive?.(id), date: config.date ?? null,
      }) };
    }
    function load(code) {
      const exports = {};
      runInNewContext(code, {
        exports, Error, URLSearchParams, Date: { now: () => now }, AbortSignal: { timeout() {} }, fetch,
        require(name) {
          assert.ok(Object.hasOwn(modules, name), "Unexpected import: " + name);
          return modules[name];
        },
      });
      return exports;
    }
    modules["@/server/connectors/robota/client"] = load(client);
    return load(runner).runRobotaSync({ triggerType });
  }
  return { runs, known, details, writes, pages, sync };
}

test("60 undated listings: two cold starts reach 60 distinct IDs without extra requests", async () => {
  const f = fixture(rows(60));
  for (let run = 1; run <= 2; run++) {
    const report = await f.sync();
    assert.equal(report.status, "partial");
    assert.equal(report.fetchedCount, 60);
    assert.equal(report.acceptedCount, 48);
    assert.equal(report.duplicateCount + report.createdCount, 48);
    assert.equal(f.runs.at(-1).details.deferred, 12);
    assert.equal(f.details.length, 48 * run);
    assert.equal(new Set(f.details.slice(-48)).size, 48);
    assert.equal(f.pages.length, 3 * run);
  }
  assert.equal(f.known.size, 60);
});

test("known stale or missing dates must not crowd out 12 newly listed vacancies", async () => {
  const f = fixture(rows(60).map(({ id }) => ({ id, date: id % 2 ? "new" : null })), { date: "old" });
  for (const id of ids(48)) f.known.set(id, "old");
  await f.sync();
  await f.sync();
  assert.equal(f.known.size, 60);
  assert.equal(new Set(f.details).size, 60);
  assert.equal(f.details.length, 96);
});

test("the 8-page cap stays partial; 160 visible records rotate fairly with inactive and failed details", async () => {
  const f = fixture(rows(171), { inactive: (id) => id <= 32, http: (id) => id === 33 || id === 34 ? 503 : 0 });
  for (let i = 0; i < 4; i++) {
    const report = await f.sync();
    assert.equal(report.status, "partial");
    assert.equal(report.fetchedCount, 160);
    assert.equal(report.acceptedCount, report.createdCount + report.duplicateCount);
    const { hasMore, deferred, robotaQueueV1 } = f.runs.at(-1).details;
    assert.equal(hasMore, true);
    assert.equal(deferred, 112);
    assert.equal(robotaQueueV1.length, 160);
    assert.equal(new Set(robotaQueueV1).size, 160);
    assert.ok(robotaQueueV1.every((id) => Number.isSafeInteger(id) && id > 0 && id <= 160));
  }
  assert.equal(f.pages.length, 32);
  assert.equal(f.details.length, 192);
  assert.equal(new Set(f.details).size, 160);
  assert.equal(f.known.size, 126);
});

test("inactive records at the detail cap are not a timeout or proof of complete coverage", async () => {
  const f = fixture(rows(60), { inactive: () => true });
  const report = await f.sync();
  assert.equal(report.status, "partial");
  assert.equal(report.errorCount, 0);
  assert.equal(report.acceptedCount, 0);
  assert.equal(f.runs[0].details.deferred, 12);
  await f.sync();
  assert.equal(new Set(f.details).size, 60);
  assert.equal(f.writes.length, 0);
});

test("all failed details still rotate, and a search 429 cannot reset the prior checkpoint", async () => {
  const config = { http: (id) => id <= 48 ? 503 : 0 };
  const f = fixture(rows(60), config);
  await assert.rejects(f.sync(), { code: "robota_http_error" });
  assert.equal(f.runs[0].status, "failed");
  assert.equal(f.runs[0].fetchedCount, 60);
  assert.equal(f.runs[0].errorCount, 48);
  assert.equal(f.runs[0].details.deferred, 12);
  config.failPage = 0;
  await assert.rejects(f.sync(), { code: "robota_rate_limited" });
  assert.equal(f.runs[1].details.robotaQueueV1, undefined);
  assert.equal(f.details.length, 48);
  delete config.failPage;
  const report = await f.sync();
  assert.equal(report.status, "partial");
  assert.equal(report.createdCount, 12);
  assert.equal(report.errorCount, 36);
  assert.deepEqual(f.writes, ids(12, 49));
});

test("a detail 429 stops after the in-flight batch, retries once per future run", async () => {
  const config = { http: (id) => id === 1 ? 429 : 0 };
  const f = fixture(rows(7), config);
  const report = await f.sync();
  assert.equal(report.status, "partial");
  assert.equal(report.errorCount, 1);
  assert.deepEqual(f.details, [1, 2, 3]);
  assert.equal(f.runs[0].details.deferred, 4);
  delete config.http;
  assert.equal((await f.sync()).status, "success");
  assert.deepEqual(f.details.slice(3, 7), [4, 5, 6, 7]);
  assert.equal(f.details.filter((id) => id === 1).length, 2);
  assert.equal(f.known.size, 7);
});

test("expired provider and write budgets turn over pending jobs instead of repeating a prefix", async () => {
  const clientSlow = fixture(rows(7), { detailMs: 15_000 });
  const report = await clientSlow.sync();
  assert.equal(report.status, "partial");
  assert.equal(clientSlow.runs[0].details.deferred, 4);
  await clientSlow.sync();
  await clientSlow.sync();
  assert.equal(clientSlow.known.size, 7);

  const writeSlow = fixture(rows(6), { writeMs: 110_000 });
  for (let i = 0; i < 6; i++) {
    const report = await writeSlow.sync();
    assert.equal(report.status, "partial");
    assert.equal(report.acceptedCount, 1);
    assert.equal(writeSlow.runs[i].details.deferred, 5);
  }
  assert.deepEqual(writeSlow.writes, ids(6));
});

test("failed persistence counts committed rows only; the failing ID and remaining jobs are retried", async () => {
  const config = { failWrite: 3 };
  const f = fixture(rows(6), config);
  await assert.rejects(f.sync(), /write failed/);
  assert.equal(f.runs[0].status, "failed");
  assert.equal(f.runs[0].acceptedCount, 2);
  assert.equal(f.runs[0].createdCount, 2);
  assert.equal(f.runs[0].details.deferred, 4);
  delete config.failWrite;
  assert.equal((await f.sync()).status, "success");
  assert.deepEqual(f.writes.slice(2, 5), [4, 5, 6]);
  assert.equal(f.known.size, 6);
});

test("subscriber failure after writes remains failed and does not lose the next 12", async () => {
  const config = { failRefresh: true };
  const f = fixture(rows(60), config);
  await assert.rejects(f.sync("cron"), /refresh failed/);
  assert.equal(f.runs[0].status, "failed");
  assert.equal(f.runs[0].acceptedCount, 48);
  assert.equal(f.runs[0].details.deferred, 12);
  delete config.failRefresh;
  const report = await f.sync("cron");
  assert.equal(report.status, "partial");
  assert.equal(report.createdCount, 12);
  assert.equal(report.duplicateCount, 36);
  assert.equal(f.known.size, 60);
});

test("only changed IDs from the latest search are fetched, with room for fresh arrivals", async () => {
  const listings = rows(60);
  const f = fixture(listings, { date: "stable" });
  await f.sync();
  listings.splice(48, 1);
  listings[0].date = "stable";
  listings[1].date = "modified";
  listings.reverse();
  listings.push({ id: 61 });
  await f.sync();
  const second = f.details.slice(48);
  assert.equal(second.length, 48);
  assert.ok(!second.includes(49));
  assert.ok(!second.includes(1));
  assert.ok(second.includes(2));
  assert.ok(second.slice(0, 3).includes(61));
  assert.equal(f.runs[1].duplicateCount + f.runs[1].createdCount, 49);
});

test("invalid saved hints are discarded as a whole; unchanged or empty searches need no details", async () => {
  for (const hint of ["2", [2, 2], [2, null], [2, -1], [2, 1.5], [2, "3"], [2, 1e20], ids(161, 2)]) {
    const f = fixture(rows(3));
    f.runs.push({ details: { robotaQueueV1: hint } });
    await f.sync();
    assert.deepEqual(f.details, [1, 2, 3]);
  }
  const f = fixture([{ id: 1, date: "stable" }]);
  f.known.set(1, "stable");
  const report = await f.sync();
  assert.equal(report.status, "success");
  assert.equal(report.duplicateCount, 1);
  assert.deepEqual(f.details, []);
  const empty = fixture([]);
  assert.equal((await empty.sync()).status, "success");
  assert.deepEqual(empty.details, []);
});
