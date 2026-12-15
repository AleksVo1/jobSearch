import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import * as summaries from "../src/app/settings/sync-summary.ts";
import * as sources from "../src/features/vacancies/types.ts";
import * as display from "../src/server/services/displayed-run-status.ts";
import { WORKSPACE_ROUTE_ROOTS } from "../src/lib/seo/indexing.ts";
import { publicPagePaths } from "../src/lib/workspace-theme.ts";

const read = path => readFileSync(new URL("../src/" + path, import.meta.url), "utf8");

// Exercise the real query projection and server actions without credentials, network or writes.
function load(path, modules) {
  const { outputText } = ts.transpileModule(read(path), { fileName: path, compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX,
  } });
  const exports = {};
  runInNewContext(outputText, { exports, require: key => {
    assert.ok(Object.hasOwn(modules, key), "Unexpected dependency: " + key);
    return modules[key];
  } });
  return exports;
}

test("one Settings entry, anchored dashboard link, history and private-only routes", () => {
  const sidebar = read("components/layout/app-sidebar.tsx");
  assert.equal(sidebar.match(/href: "\/settings"/g)?.length, 1);
  assert.doesNotMatch(sidebar, /href: "\/sources"/);
  assert.match(read("app/dashboard/page.tsx"), /href="\/settings#sources"/);
  assert.match(read("app/settings/page.tsx"), /id="sources"[\s\S]*href="\/parser-runs"/);
  for (const slug of ["settings", "sources", "parser-runs"]) {
    assert.ok(WORKSPACE_ROUTE_ROOTS.includes(slug));
    assert.ok(!publicPagePaths.includes("/" + slug));
  }
});

test("legacy bookmarks preserve valid sync outcomes, but never forward raw errors or unrelated parameters", async () => {
  const { default: legacy } = load("app/sources/page.tsx", {
    "next/navigation": { redirect(url) { throw new Error(url); } }, "@/app/settings/sync-summary": summaries,
  });
  await assert.rejects(legacy({}), { message: "/settings#sources" });
  for (const [status, message] of [
    ["success", "DOU: +0 new, 0 updated"], ["partial", "Djinni: partial sync (+0 new, 0 updated, 0 errors)"],
    ["error", "robota.ua: sync failed"], ["error", "Source not specified"], ["error", "A personal workspace is required"],
  ]) {
    const params = { status, message };
    const href = "/settings?" + new URLSearchParams(params) + "#sources";
    await assert.rejects(legacy({ searchParams: Promise.resolve({ ...params, next: "private" }) }), { message: href });
    assert.match(summaries.syncNotice(params).uk, /[а-яіїє]/);
  }
  assert.equal(summaries.syncNotice({ status: "success", message: "DOU: sync failed" }), null);
  for (const message of ["private", ["private"], "DOU: sync failed · private"]) {
    assert.equal(summaries.syncNotice({ status: "error", message }), null);
    assert.equal(summaries.sourceSettingsHref({ status: "error", message }), "/settings?status=error#sources");
  }
});

function sourceFixture() {
  const newest = new Date("2026-12-14T09:04:00Z"), earlier = new Date("2026-12-14T07:12:00Z");
  const run = (source, status, details) => ({ source, status, details, startedAt: newest, finishedAt: newest, acceptedCount: 3 });
  const tables = {
    parserRuns: [run("dou", "partial", { deferred: 4 }), run("djinni", "partial", { hasMore: true }),
      run("robota", "success", { deferred: 0 }), { ...run("dou", "success", {}), startedAt: earlier, finishedAt: earlier }],
    parserErrors: [], vacancies: [{ source: "dou", count: 12 }],
  };
  const reads = [];
  const db = { select: () => ({ from(table) {
    reads.push(table);
    return {
      orderBy: () => ({ limit: async n => table.slice(0, n) }),
      where([owner, pattern]) {
        assert.equal(owner, "workspace-A"); assert.equal(pattern, "manual-%");
        return { groupBy: async () => table };
      },
    };
  } }) };
  const service = load("server/services/source-monitoring-service.ts", {
    "drizzle-orm": { desc: () => null, sql: () => null, and: (...v) => v, notLike: (_, pattern) => pattern },
    "@/lib/db": { getDb: () => db }, "@/lib/db/schema": tables, "@/lib/auth/identity": { resolveOwnerKey: async () => "workspace-A" },
    "@/features/vacancies/types": sources, "@/server/services/vacancy-access": { vacancyOwnedBy: owner => owner },
    "./displayed-run-status": display,
  });
  return { tables, service, reads, newest, earlier };
}

test("one log snapshot covers all cards, no partial run becomes a full sync, missing deferred is not zero", async () => {
  const { tables, service, reads, newest, earlier } = sourceFixture();
  const { statuses: [dou, djinni, robota] } = await service.getParserOverview(12);
  assert.deepEqual(reads, [tables.parserRuns, tables.parserErrors, tables.vacancies]);
  assert.equal(dou.vacancyCount, 12); assert.equal(dou.lastRunAt, newest); assert.equal(dou.lastFullSuccessAt, earlier);
  assert.equal(djinni.lastFullSuccessAt, null); assert.equal(robota.lastFullSuccessAt, newest);
  assert.deepEqual([dou, djinni, robota].map(s => s.latestRunStats.deferredCount), [4, null, 0]);
  for (const value of [-1, 1.5, "0", null, Number.MAX_SAFE_INTEGER + 1]) {
    tables.parserRuns[0].details = { deferred: value };
    assert.equal((await service.getParserOverview()).statuses[0].latestRunStats.deferredCount, null);
  }
});

test("an active retry supersedes historical errors; stale or interrupted runs never publish placeholder counts", async () => {
  const { service, earlier, newest } = sourceFixture();
  const zeros = { fetchedCount: 0, acceptedCount: 0, updatedCount: 0, createdCount: 0, duplicateCount: 0, errorCount: 0 };
  const run = { ...zeros, source: "dou", id: "retry", status: "running", startedAt: newest, finishedAt: null };
  const readStatus = async (fields, age = 0) => (await service.listSourceStatuses({
    runs: [{ ...run, ...fields }, { ...run, id: "old", status: "failed", startedAt: earlier, finishedAt: earlier }],
    errors: [{ source: "dou", parserRunId: "old", occurredAt: earlier, message: "old failure" }],
    now: newest.getTime() + age,
  }))[0];
  const retry = await readStatus({}, 299_999);
  assert.equal(retry.state, "running");
  assert.equal(retry.latestErrorMessage, null);
  assert.equal(retry.latestRunStats, null);
  const stale = await readStatus({}, 300_000);
  assert.equal(stale.state, "error");
  assert.equal(stale.latestRunStats, null);
  const failed = { status: "failed", finishedAt: newest };
  assert.equal((await readStatus(failed)).latestRunStats, null);
  assert.equal((await readStatus({ ...failed, durationMs: 12, details: { errorCode: "sync_stale_timeout" } })).latestRunStats, null);
  assert.equal((await readStatus({ ...failed, durationMs: 0, errorCount: 1 })).latestRunStats.fetchedCount, 0);
  for (const status of ["success", "partial"]) {
    const result = await readStatus({ status, finishedAt: newest, details: { deferred: 0 } });
    assert.equal(result.latestRunStats.fetchedCount, 0);
    assert.equal(result.latestRunStats.deferredCount, 0);
    assert.equal(result.latestRunStats.errorCount, 0);
  }
});

test("all and individual actions re-check ownership; only success or partial may update this workspace", async () => {
  let owner = "default";
  const called = [], writes = [];
  const sync = source => async ({ triggerType }) => {
    assert.equal(triggerType, "manual"); called.push(source);
    if (source === "robota") throw new Error("private detail");
    return { status: source === "dou" ? "success" : "partial", createdCount: 1, updatedCount: 2, errorCount: 0 };
  };
  const jsx = (type, props) => ({ type, props });
  const { default: settings } = load("app/settings/page.tsx", {
    "react/jsx-runtime": { jsx, jsxs: jsx }, "lucide-react": {}, "next/link": {}, "next/cache": { revalidatePath() {} },
    "next/navigation": { redirect(url) { throw new Error(url); } },
    "@/components/common/job-text": {}, "@/components/source-sync-button": {}, "@/components/settings/sync-schedule-status": {},
    "@/components/ui/button": { buttonVariants: () => "" }, "@/lib/utils": { cn: () => "" },
    "@/features/vacancies/types": sources, "./sync-summary": summaries, "./source-card": {},
    "@/server/cron/automatic-sync-schedule": { isAutomaticSyncConfigured: () => false },
    "@/server/cron/run-dou-sync": { runDouSync: sync("dou") }, "@/server/cron/run-djinni-sync": { runDjinniSync: sync("djinni") },
    "@/server/cron/run-robota-sync": { runRobotaSync: sync("robota") },
    "@/server/services/source-monitoring-service": { getParserOverview: async () => ({ statuses: [], runs: [] }) },
    "@/lib/auth/identity": { resolveOwnerKey: async () => owner, getCurrentIdentity: async () => ({ authenticated: false }) },
    "@/server/services/vacancy-access": { addSourceToPersonalFeed: async (key, source) => writes.push([key, source]) },
  });
  function form(node) {
    if (node?.type === "form") return node.props.action;
    return [node?.props?.children].flat().filter(Boolean).map(form).find(Boolean);
  }
  const action = form(await settings({}));
  const submit = value => action(new URLSearchParams({ source: value }));
  await assert.rejects(submit("all"), /A\+personal\+workspace\+is\+required#sources$/);
  owner = "workspace-B";
  await assert.rejects(submit("unsupported"), /Source\+not\+specified#sources$/);
  assert.equal(called.length, 0);
  await assert.rejects(submit("dou"), /status=success&message=DOU.*#sources$/);
  await assert.rejects(submit("all"), error => error.message.includes("status=partial") && !error.message.includes("private"));
  assert.deepEqual(called, ["dou", "dou", "djinni", "robota"]);
  assert.deepEqual(writes, [["workspace-B", "dou"], ["workspace-B", "dou"], ["workspace-B", "djinni"]]);
});
