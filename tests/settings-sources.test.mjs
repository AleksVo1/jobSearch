import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import * as summaries from "../src/app/settings/sync-summary.ts";
import * as domains from "../src/features/vacancies/domains.ts";
import * as sources from "../src/features/vacancies/types.ts";
import * as historyCopy from "../src/app/parser-runs/history-copy.ts";
import * as display from "../src/server/services/displayed-run-status.ts";
import { WORKSPACE_ROUTE_ROOTS } from "../src/lib/seo/indexing.ts";
import { publicPagePaths } from "../src/lib/workspace-theme.ts";

const read = path => readFileSync(new URL("../src/" + path, import.meta.url), "utf8");

// Exercise the real query projection and server actions without credentials, network or writes.
function load(path, modules, globals = {}) {
  const { outputText } = ts.transpileModule(read(path), { fileName: path, compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX,
  } });
  const exports = {};
  runInNewContext(outputText, { exports, ...globals, require: key => {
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
      where(condition) {
        if (condition.allowed) {
          return { orderBy: () => ({ limit: async n => table.filter(item => condition.allowed.includes(item.source)).slice(0, n) }) };
        }
        const [owner, pattern] = condition;
        assert.equal(owner, "workspace-A"); assert.equal(pattern, "manual-%");
        return { groupBy: async () => table };
      },
    };
  } }) };
  const service = load("server/services/source-monitoring-service.ts", {
    "drizzle-orm": { desc: () => null, sql: () => null, inArray: (_, allowed) => ({ allowed }), and: (...v) => v, notLike: (_, pattern) => pattern },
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

function settingsFixture(viewer, jobicy = {}, renderModules = {}) {
  const called = [], writes = [];
  const sync = source => async ({ triggerType }) => {
    assert.equal(triggerType, "manual"); called.push(source);
    if (source === "robota") throw new Error("private detail");
    return { status: source === "dou" ? "success" : "partial", createdCount: 1, updatedCount: 2, errorCount: 0 };
  };
  const jsx = (type, props) => ({ type, props });
  const modules = {
    "react/jsx-runtime": { jsx, jsxs: jsx }, "lucide-react": {}, "next/link": {}, "next/cache": { revalidatePath() {} },
    "next/navigation": { redirect(url) { throw new Error(url); } },
    "@/components/common/job-text": {}, "@/components/source-sync-button": { SourceSyncForm: "form" }, "@/components/settings/sync-schedule-status": {},
    "@/components/settings/search-preferences-draft": { SearchPreferencesDraft: "section", UnsavedSearchPreferencesNotice: "p" },
    "@/components/vacancies/domain-preferences-card": { DomainPreferencesCard: () => null },
    "@/components/ui/button": { buttonVariants: () => "" }, "@/lib/utils": { cn: () => "" },
    "@/features/vacancies/types": sources,
    "@/features/vacancies/domains": domains,
    "./sync-summary": summaries, "./source-card": {},
    "@/server/cron/automatic-sync-schedule": { isAutomaticSyncConfigured: () => false },
    "@/server/cron/run-dou-sync": { runDouSync: sync("dou") }, "@/server/cron/run-djinni-sync": { runDjinniSync: sync("djinni") },
    "@/server/cron/run-robota-sync": { runRobotaSync: sync("robota") },
    "@/server/services/source-monitoring-service": { getParserOverview: async () => ({ statuses: [], runs: [] }) },
    "@/server/services/user-search-preferences-service": {
      getUserSearchPreferences: async () => ({ selectedDomains: ["qa"], selectedStacks: [], customKeywords: [] }),
      saveUserSearchPreferences: async () => ({ selectedDomains: ["qa"], selectedStacks: [], customKeywords: [] }),
    },
    "@/lib/auth/identity": { resolveOwnerKey: async () => viewer.owner, getCurrentIdentity: async () => viewer },
    "@/server/services/jobicy-source-sync": jobicy,
    "@/server/services/vacancy-access": { addSourceToPersonalFeed: async (key, source) => writes.push([key, source]) },
    ...renderModules,
  };
  modules["@/components/source-sync-button"].SourceSyncForm ??= "form";
  modules["./source-sync-service"] = load("app/settings/source-sync-service.ts", modules);
  const { default: settings } = load("app/settings/page.tsx", modules);
  function form(node) {
    if (node?.type === "form") return node.props.action;
    return [node?.props?.children].flat().filter(Boolean).map(form).find(Boolean);
  }
  return { called, writes, action: async () => form(await settings({})), page: searchParams => settings({ searchParams }) };
}

const actionField = "$ACTION_ID_40" + "0123abcdef".repeat(4);
const otherActionField = "$ACTION_ID_40" + "f".repeat(40);

test("source picker accepts only one allowed source and at most one exact optional framework marker", () => {
  const put = pairs => {
    const form = new FormData();
    for (const [key, value] of pairs) form.append(key, value);
    return summaries.parseSourceSyncForm(form, sources.vacancySources);
  };
  for (const value of [...sources.vacancySources, "all", "jobicy"]) {
    assert.equal(put([["source", value]]), value, "decoded no-JS submission");
    assert.equal(put([[actionField, ""], ["source", value]]), value, "hydrated submission");
    assert.equal(put([["source", value], [actionField, "not part of the action contract"]]), value);
  }
  for (const pairs of [
    [], [[actionField, "jobicy"]], [["source", ""]], [["source", "Jobicy"]], [["source", "jobicy "]],
    [["source", "external-jobicy"]], [["source", new File(["jobicy"], "jobicy")]],
    [["source", "jobicy"], ["source", "jobicy"]], [["source", "jobicy"], ["source", "dou"]],
    [["source", "jobicy"], [actionField, ""], [otherActionField, ""]],
    [["source", "jobicy"], [actionField, ""], [actionField, "duplicate"]],
  ]) assert.equal(put(pairs), null);
  for (const key of ["$ACTION_ID_", "$ACTION_REF_0", "$ACTION_0:0", actionField.slice(0, -1), actionField + "0",
    "$ACTION_ID_" + "a".repeat(40), "$ACTION_ID_" + "A".repeat(42), "$ACTION_ID_" + "g".repeat(42), actionField + "\n", "ownerKey", "Source", "0"]) {
    assert.equal(put([["source", "jobicy"], [key, ""]]), null, key);
  }
});

test("only visible Settings with an active native run polls status and never submits an update", () => {
  let pending = false, cleanup, tick, listener, reads = 0;
  const browser = {
    visibilityState: "visible",
    addEventListener(event, cb) { assert.equal(event, "visibilitychange"); listener = cb; },
    removeEventListener(event, cb) { assert.equal(event, "visibilitychange"); assert.equal(cb, listener); listener = null; },
  };
  const { SyncProgress } = load("components/source-sync-button.tsx", {
    "react/jsx-runtime": { jsx: () => null },
    "react": {
      useEffect(effect) { cleanup = effect(); },
      createContext(value) { return value; }, useContext(value) { return value; },
    },
    "@/components/settings/search-preferences-draft": { useSearchPreferencesDraft: () => null },
    "@/features/vacancies/settings-source-sync-request": {},
    "react-dom": { useFormStatus: () => ({ pending }) },
    "next/navigation": { useRouter: () => ({ refresh: () => reads++ }) },
    "lucide-react": {}, "@/components/ui/button": {}, "@/components/providers/language-provider": { useLanguage: () => ({ t: () => "" }) },
    "@/components/settings/search-preferences-draft": { useSearchPreferencesDraft: () => null },
  }, { document: browser, window: {
    setInterval(cb, delay) { assert.equal(delay, 15000); tick = cb; return 1; },
    clearInterval(id) { assert.equal(id, 1); tick = null; },
  } });
  SyncProgress({ monitorRunning: false }); assert.equal(tick, undefined);
  pending = true; SyncProgress({ monitorRunning: true }); assert.equal(tick, undefined);
  pending = false; SyncProgress({ monitorRunning: true }); assert.equal(reads, 0);
  tick(); assert.equal(reads, 1);
  browser.visibilityState = "hidden"; tick(); listener(); assert.equal(reads, 1);
  browser.visibilityState = "visible"; listener(); assert.equal(reads, 2);
  cleanup(); assert.equal(tick, null); assert.equal(listener, null);
});

test("a busy parser does not prevent other native sources from refreshing; busy rows aren't attached", async () => {
  // Identify the actual submit control in the server-rendered tree.
  const SyncButton = () => null;
  let statuses = sources.vacancySources.map(source => ({ source, configured: true, mode: "direct", latestRunStatus: "running" }));
  const { action, page, writes, called } = settingsFixture({ owner: "workspace-A", authenticated: true }, {}, {
    "@/components/source-sync-button": { SourceSyncButton: SyncButton },
    "@/server/services/source-monitoring-service": { getParserOverview: async () => ({ statuses, runs: [] }) },
    "@/server/cron/run-dou-sync": { runDouSync: async () => ({ status: "busy", createdCount: 0, updatedCount: 0, errorCount: 0 }) },
  });
  const find = (node, predicate) => predicate(node) ? node : [node?.props?.children].flat(2).filter(Boolean).map(n => find(n, predicate)).find(Boolean);
  const button = async () => find(await page(), n => n?.type === SyncButton && n.props.source === "all");
  assert.equal((await button()).props.disabled, true);
  statuses = statuses.map(s => s.source === "dou" ? s : { ...s, latestRunStatus: "success" });
  assert.equal((await button()).props.disabled, false);
  const run = await action();
  await assert.rejects(run(new URLSearchParams({ source: "all" })), /DOU%3A\+sync\+already\+in\+progress/);
  assert.deepEqual(called, ["djinni", "robota"]);
  assert.deepEqual(writes, [["workspace-A", "djinni"]]);
});

test("all and individual actions re-check ownership; only success or partial may update this workspace", async () => {
  const viewer = { owner: "default", authenticated: false };
  const { called, writes, action } = settingsFixture(viewer);
  const run = await action();
  const submit = value => run(new URLSearchParams({ source: value }));
  await assert.rejects(submit("all"), /A\+personal\+workspace\+is\+required#sources$/);
  viewer.owner = "workspace-B";
  await assert.rejects(submit("unsupported"), /Source\+not\+specified#sources$/);
  assert.equal(called.length, 0);
  await assert.rejects(run(new URLSearchParams([[actionField, ""], ["source", "dou"]])), /status=success&message=DOU.*#sources$/);
  await assert.rejects(submit("all"), error => error.message.includes("status=partial") && !error.message.includes("private"));
  assert.deepEqual(called, ["dou", "dou", "djinni", "robota"]);
  assert.deepEqual(writes, [["workspace-B", "dou"], ["workspace-B", "dou"], ["workspace-B", "djinni"]]);
});

test("Jobicy uses the signed-in session, never native writes, and Sync all keeps every native result", async () => {
  const viewer = { owner: "workspace-A", authenticated: true };
  let current = { canSync: true }, outcome = "cached";
  const retryAt = "2099-12-15T10:39:01.000Z";
  const requests = [];
  const { action, called, writes } = settingsFixture(viewer, {
    readJobicySourceStatus: async () => current,
    requestJobicySourceSync: async (...args) => {
      requests.push([viewer.owner, args]);
      if (outcome === "throw") throw Error("private cause");
      return { outcome, retryAt };
    },
  });
  const run = await action();
  async function submit(input) {
    const error = await run(new URLSearchParams(input)).catch(e => e);
    assert.match(error.message, /^\/settings\?.*#sources$/);
    assert.doesNotMatch(error.message, /private|workspace-/);
    return Object.fromEntries(new URL(error.message, "https://local.invalid").searchParams);
  }
  for (const bad of ["source=jobicy&source=dou", "source=all&source=jobicy", "source=jobicy&ownerKey=foreign", "source=external-jobicy",
    [["source", "jobicy"], [actionField, ""], [otherActionField, ""]]]) {
    assert.equal((await submit(bad)).message, "Source not specified");
  }
  assert.equal(requests.length + called.length, 0);
  viewer.authenticated = false;
  viewer.owner = "anonymous:B";
  assert.equal((await submit("source=jobicy")).status, "error");
  assert.equal(requests.length, 0);
  viewer.authenticated = true;
  for (const name of ["workspace-A", "workspace-B"]) {
    viewer.owner = name;
    assert.deepEqual(await submit(name === "workspace-A" ? "source=jobicy" : [[actionField, ""], ["source", "jobicy"]]), { jobicy: "cached", retryAt });
  }
  assert.equal(writes.length + called.length, 0);
  assert.deepEqual(requests, [["workspace-A", []], ["workspace-B", []]]);

  const all = await submit("source=all");
  assert.equal(requests.length, 3);
  assert.deepEqual(called, ["dou", "djinni", "robota"]);
  assert.deepEqual(writes, [["workspace-B", "dou"], ["workspace-B", "djinni"]]);
  const notice = summaries.syncNotice(all, { freshness: "stale", canSync: true, retryAt });
  assert.equal(notice.status, "partial");
  assert.match(notice.uk, /^DOU: .* · Djinni: .* · robota.ua: .* · Jobicy: показуємо/);
  assert.match(notice.en, /Jobicy: showing saved results$/);
  outcome = "throw";
  assert.equal((await submit("source=all")).jobicy, "failed");
  for (current of [null, { canSync: false }]) {
    const native = await submit("source=all");
    assert.equal(native.jobicy, undefined);
    assert.equal(native.message, all.message);
  }
  assert.equal(called.length, 12);
  assert.equal(requests.length, 4);
  assert.ok(writes.every(([, source]) => source !== "jobicy"));
});

test("Settings separates the Jobicy check, retry and retained count from native run times in UK and EN", async () => {
  const jsx = await import("react/jsx-runtime");
  const { renderToStaticMarkup } = await import("react-dom/server");
  const icon = () => null;
  for (const locale of ["uk", "en"]) {
    const uk = locale === "uk";
    const base = {
      "react/jsx-runtime": jsx,
      "lucide-react": { Clock3Icon: icon, CircleDotIcon: icon, CircleCheckIcon: icon, CircleAlertIcon: icon, ChevronDownIcon: icon, RefreshCwIcon: icon },
      "@/components/common/job-text": { JobText: props => props[locale] },
    };
    const schedule = load("components/settings/sync-schedule-status.tsx", {
      ...base, "@/server/cron/automatic-sync-schedule": { AUTOMATIC_SYNC_TIMEZONE: "Europe/Kyiv", getAutomaticSyncTimes: () => [] },
    });
    const { JobicySourceCard } = load("app/settings/source-card.tsx", {
      ...base, "next/link": { default: "a" }, "@/components/settings/sync-schedule-status": schedule,
      "@/components/source-sync-button": { SourceSyncButton: () => jsx.jsx("button", { children: "Sync" }) },
    });
    const jobicy = { canSync: true, freshness: "fresh", selectedCount: 1, snapshotAt: "2026-12-15T21:52:04.000Z",
      latestAttempt: { at: "2026-12-15T21:51:59.000Z", outcome: "complete" }, retryAt: "2026-12-15T22:51:59.000Z" };
    const render = fields => renderToStaticMarkup(jsx.jsx(JobicySourceCard, { source: { ...jobicy, ...fields } }));
    const full = render({});
    const visible = full.split("<details")[0];
    assert.match(visible, uk ? /Оновлено/ : /Synced/);
    assert.match(visible, /23:52/);
    assert.match(visible, /00:52/); // ceil the cutoff: 00:51 would send the user back too early
    assert.doesNotMatch(visible, /23:51|16:25/);
    assert.match(full, /23:51/);
    assert.match(full, /<b[^>]*>1<\/b>/);
    assert.match(full, /source=external-jobicy/);
    assert.match(render({ selectedCount: 0 }), /<b[^>]*>0<\/b>/);
    assert.doesNotMatch(render({ freshness: "unavailable", selectedCount: null, snapshotAt: null, retryAt: null, latestAttempt: null }),
      /<time|<b[ >]|Оновлено|Synced/);
    for (const outcome of ["running", "partial", "failed", "backoff", "interrupted"]) {
      const old = render({ freshness: "stale", latestAttempt: { at: "2026-12-15T22:31:00Z", outcome }, retryAt: null });
      assert.match(old, /23:52/);
      assert.match(old, /00:31/);
      assert.doesNotMatch(old, /Оновлено|Synced|00:52/);
    }
    const native = renderToStaticMarkup(jsx.jsx(schedule.SyncScheduleStatus, {
      latestManualRunAt: new Date("2026-12-15T14:25:00Z"), latestAutomaticRunAt: null, automaticSyncConfigured: false,
    }));
    assert.match(native, /DOU.*Djinni.*robota\.ua.*16:25/);
    assert.doesNotMatch(native, /Jobicy/);

    const historical = "2099-12-15T20:10:11.000Z";
    const verified = "2099-12-15T20:22:23.000Z";
    const hidden = /Спробуйте оновити Jobicy після|Try Jobicy again after|2099-12-15T20:10:11/;
    const bookmark = { jobicy: "cached", retryAt: historical };
    const previous = uk ? /Попередній запит.*Jobicy: показуємо збережену добірку/ : /Previous request.*Jobicy: showing saved results/;
    const current = { ...jobicy, freshness: "stale", retryAt: null };
    const { page } = settingsFixture({ authenticated: true, owner: "fixture" }, {
      readJobicySourceStatus: async () => current,
    }, {
      ...base, "lucide-react": { HistoryIcon: icon, UserRoundIcon: icon, XIcon: icon },
      "next/link": { default: "a" },
      "@/components/source-sync-button": { SyncProgress: () => null },
      "./source-card": { JobicySourceCard },
      "@/components/settings/sync-schedule-status": schedule,
    });
    for (const state of [
      { latestAttempt: { ...jobicy.latestAttempt, outcome: "interrupted" }, retryAt: null, canSync: true },
      { latestAttempt: { ...jobicy.latestAttempt, outcome: "backoff" }, retryAt: null, canSync: true },
      { latestAttempt: jobicy.latestAttempt, retryAt: verified, canSync: false },
      { latestAttempt: jobicy.latestAttempt, retryAt: "2020-12-15T20:10:11Z", canSync: true },
    ]) {
      Object.assign(current, state);
      const html = renderToStaticMarkup(await page(Promise.resolve(bookmark)));
      assert.match(html, previous);
      assert.doesNotMatch(html, hidden);
    }
    Object.assign(current, { retryAt: verified, canSync: true });
    const html = renderToStaticMarkup(await page(Promise.resolve(bookmark)));
    assert.match(html, previous);
    assert.match(html, uk ? /Спробуйте оновити Jobicy після/ : /Try Jobicy again after/);
    assert.match(html, /dateTime="2099-12-15T20:22:23.000Z"/u);
    assert.doesNotMatch(html, /2099-12-15T20:10:11/u);
  }
});

test("history filters archived sources before limiting both logs", async () => {
  const { service, tables } = sourceFixture();
  const archived = Array.from({ length: 65 }, () => ({ source: "jooble" }));
  tables.parserRuns.unshift(...archived);
  tables.parserErrors.push(...archived, { source: "djinni" });
  assert.equal((await service.listRecentParserRuns(4)).length, 4);
  assert.equal((await service.listRecentParserErrors(20))[0].source, "djinni");
});

test("history preserves zero duration and localizes precision without exposing arbitrary text", () => {
  assert.deepEqual(historyCopy.durationLabel(0), { en: "0 ms", uk: "0 мс" });
  assert.deepEqual(historyCopy.durationLabel(1450), { en: "1.5 s", uk: "1,5 с" });
  for (const value of [null, -1, NaN]) assert.equal(historyCopy.durationLabel(value), null);
  for (const fn of [historyCopy.triggerLabel, historyCopy.errorReason, historyCopy.statusLabel]) {
    assert.doesNotMatch(JSON.stringify(fn("private detail")), /private detail/);
  }
});

test("History renders UK and EN measured, interrupted, empty and independently unavailable states", async () => {
  const jsx = await import("react/jsx-runtime");
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { service, tables, newest } = sourceFixture();
  const base = { ...tables.parserRuns[0], status: "success", durationMs: 0, fetchedCount: 0, details: { keywords: ["private detail"] } };
  const runs = Array.from({ length: 5 }, (_, i) => ({ ...base, id: String(i), triggerType: "manual" }));
  Object.assign(runs[1], { status: "running", finishedAt: null, triggerType: "cron" });
  Object.assign(runs[2], { status: "failed", details: { errorCode: "sync_stale_timeout" } });
  const errors = [{ id: "e", source: "djinni", code: "djinni_timeout", message: "private detail", retryable: true, occurredAt: newest }];
  for (const locale of ["uk", "en"]) {
    const uk = locale === "uk";
    const shared = {
      "react/jsx-runtime": jsx,
      "lucide-react": { ArrowLeftIcon: () => null, ChevronDownIcon: () => null },
      "@/components/common/job-text": { JobText: props => props[locale] },
    };
    const schedule = load("components/settings/sync-schedule-status.tsx", {
      ...shared, "@/server/cron/automatic-sync-schedule": { AUTOMATIC_SYNC_TIMEZONE: "Europe/Kyiv" },
    });
    async function render(rows, issues, params = {}) {
      const readRows = value => async n => {
        if (!value) throw Error("private detail");
        return value.slice(0, n);
      };
      const { default: history } = load("app/parser-runs/page.tsx", {
        ...shared, "next/link": { default: ({ href, children }) => jsx.jsx("a", { href, children }) },
        "@/components/settings/sync-schedule-status": schedule,
        "@/features/vacancies/types": sources, "@/components/ui/button": { buttonVariants: () => "" },
        "@/lib/utils": { cn: (...values) => values.join(" ") }, "./history-copy": historyCopy,
        "@/server/services/source-monitoring-service": {
          hasRecordedStats: service.hasRecordedStats, listRecentParserRuns: readRows(rows), listRecentParserErrors: readRows(issues),
        },
      });
      const html = renderToStaticMarkup(await history({ searchParams: Promise.resolve(params) }));
      assert.doesNotMatch(html, /private detail|djinni_timeout|bg-white|bg-slate-/);
      return html;
    }
    const compact = await render(runs, errors);
    assert.equal(compact.match(/<article /g)?.length, 3);
    assert.equal(compact.match(/<dl /g)?.length, 1, "only the completed run has metrics");
    assert.match(compact, /href="\/parser-runs\?runs=all"/);
    assert.match(compact, /11:04/); // 09:04 UTC in December
    assert.match(compact, uk ? /0 мс/ : /0 ms/);
    assert.match(compact, uk ? /Час очікування минув/ : /timed out/);
    assert.match(compact, uk ? /За розкладом/ : /Scheduled/);
    const expanded = await render(runs, null, { runs: "all" });
    assert.equal(expanded.match(/<article /g)?.length, 5);
    assert.match(expanded, /role="alert"/);
    assert.match(expanded, /href="\/parser-runs\?runs=all"/);
    assert.match(expanded, /href="\/parser-runs"/);
    const noRuns = await render(null, errors);
    assert.match(noRuns, /role="alert"/);
    assert.match(noRuns, /<details/);
    const empty = await render([], []);
    assert.doesNotMatch(empty, /role="alert"|<details|<article |runs=all/);
    assert.match(empty, uk ? /Оновлень ще не було/ : /No syncs yet/);
  }
});

test("saving only new directions never appends the previous default QA, and an empty selection cannot overwrite it", async () => {
  const owner = "synthetic-personal-workspace";
  const saved = [];
  const invalidated = [];
  let failWrite = true;
  const { page } = settingsFixture({ authenticated: true, owner }, { readJobicySourceStatus: async () => null }, {
    "next/cache": { revalidatePath(path) { invalidated.push(path); } },
    "@/server/services/user-search-preferences-service": {
      getUserSearchPreferences: async () => ({ selectedDomains: ["qa"], selectedStacks: [], customKeywords: [] }),
      saveUserSearchPreferences: async (prefs, key) => {
        if (failWrite) throw new Error("private fixture write failure");
        saved.push({ key, prefs: JSON.parse(JSON.stringify(prefs)) });
      },
    },
  });
  function findSave(node) {
    if (node?.props?.saveAction) return node.props.saveAction;
    return [node?.props?.children].flat().filter(Boolean).map(findSave).find(Boolean);
  }
  const save = findSave(await page({}));
  for (const invalid of [null, "retired"]) {
    const form = new FormData();
    if (invalid) form.append("selectedDomains", invalid);
    await assert.rejects(save(form), { message: "/settings#search-domains" });
    assert.equal(saved.length, 0);
  }
  const form = new FormData();
  form.append("selectedDomains", "mobile");
  form.append("selectedStacks", "flutter");
  await assert.rejects(save(form), { message: "/settings?prefs=error#search-domains" });
  assert.equal(saved.length, 0);
  assert.equal(invalidated.length, 0, "do not refresh a stale preference result after a rejected write");
  failWrite = false;
  await assert.rejects(save(form), { message: "/settings?prefs=saved#search-domains" });
  assert.deepEqual(saved, [{ key: owner, prefs: { selectedDomains: ["mobile"], selectedStacks: ["flutter"], customKeywords: [] } }]);
  for (const path of ["/settings", "/vacancies", "/dashboard"]) assert.ok(invalidated.includes(path));
});

test("manual source API uses the same server operation and responds with an uncached local receipt", async () => {
  const calls = [];
  const { POST } = load("app/api/sources/sync/route.ts", {
    "@/features/vacancies/types": sources,
    "@/app/settings/sync-summary": summaries,
    "@/app/settings/source-sync-service": { runSettingsSourceSync: async source => {
      calls.push(source);
      if (source === "dou") throw new Error("internal restriction");
      return "/settings?status=info&message=robota.ua%3A+sync+already+in+progress#sources";
    } },
  }, { Response, URL });
  const request = (suffix, origin = "http://fixture.invalid", site = "same-origin") =>
    new Request("http://fixture.invalid/api/sources/sync?" + suffix, { method: "POST", headers: { Origin: origin, "Sec-Fetch-Site": site } });
  const receipt = await POST(request("source=robota"));
  assert.equal(receipt.status, 200);
  assert.equal(receipt.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(await receipt.json(), { href: "/settings?status=info&message=robota.ua%3A+sync+already+in+progress#sources" });
  assert.equal((await POST(request("source=all&source=dou"))).status, 400);
  assert.equal((await POST(request("source=all", "http://unverified.invalid"))).status, 403);
  assert.equal((await POST(request("source=all", "http://fixture.invalid", "same-site"))).status, 403);
  const error = await POST(request("source=dou"));
  assert.equal(error.status, 503);
  assert.deepEqual(await error.json(), { code: "unconfirmed" });
  assert.deepEqual(calls, ["robota", "dou"]);
});
