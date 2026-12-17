import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";
import test from "node:test";
import * as react from "react";
import * as jsxRuntime from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

const now = Date.parse("2026-12-14T16:00:00Z");
const scope = { provider: "jobicy", country: "UA", filter: "qa", version: 1 };
const snapshotAt = "2026-12-14T15:40:00Z";
const url = id => `https://jobicy.com/jobs/${id}-synthetic-qa?utm_source=fixture#apply`;
const job = (externalId, changes = {}) => ({
  source: "jobicy", externalId, title: "Synthetic QA engineer", company: "Fixture company",
  sourceUrl: url(externalId), applicationUrl: url(externalId),
  attribution: { label: "Jobicy", distribution: "first_party_private" },
  geography: { target: "UA", providerSignal: "unknown", independentlyConfirmed: false, needsReview: true },
  publishedAt: "2026-12-14T12:00:00Z", updatedAt: null, expiresAt: null,
  checkedAt: null, availability: "unknown", salary: { min: null, max: null, currency: null, period: null },
  ...changes,
});
const ready = (rows = [], extra = {}) => ({ kind: "ready", scope, freshness: "fresh", fence: "41", snapshotAt,
  coverage: "complete", rows: rows.map(job => ({ job, state: "unknown" })), ...extra });
const complete = { state: "complete", blocks: [{ kind: "heading", text: "Synthetic duties" },
  { kind: "paragraph", text: "Review interface behavior." }, { kind: "list_item", text: "Test the search." }], reason: null };
const detail = (row, changes = {}) => ({
  scope, fence: "41", source: "jobicy", externalId: row.externalId, detailsId: row.externalId,
  sourceUrl: row.sourceUrl, applicationUrl: row.applicationUrl, description: complete, ...changes,
});
const json = value => JSON.parse(JSON.stringify(value));
const file = name => new URL(`../${name}`, import.meta.url);
const dependencies = {
  "@/features/vacancies/domains": "src/features/vacancies/domains.ts",
  "./domains": "src/features/vacancies/domains.ts",
  "@/features/vacancies/types": "src/features/vacancies/types.ts",
  "./external-pilot-feed": "src/features/vacancies/external-pilot-feed.ts",
  "@/features/vacancies/external-pilot-feed": "src/features/vacancies/external-pilot-feed.ts",
  "@/features/vacancies/external-pilot-fixtures": "src/features/vacancies/external-pilot-fixtures.ts",
  "@/features/vacancies/jobicy-snapshot-view": "src/features/vacancies/jobicy-snapshot-view.ts",
  "@/features/vacancies/list-navigation": "src/features/vacancies/list-navigation.ts",
  "@/features/vacancies/feed-empty": "src/features/vacancies/feed-empty.ts",
};
const transpiled = new Map();
class FixtureClock extends Date { static now() { return now; } }
function load(path, { services, env = {}, modules = {} } = {}) {
  const context = createContext({ Date: FixtureClock, URL, URLSearchParams, TextEncoder, process: { env },
    fetch() { throw Error("Network is not part of a Jobicy view"); } });
  const loaded = new Map();
  const component = (type, props, key) => ({ type, props, key });
  function open(name) {
    if (loaded.has(name)) return loaded.get(name);
    const exports = {};
    loaded.set(name, exports);
    if (!transpiled.has(name)) transpiled.set(name, ts.transpileModule(readFileSync(file(name), "utf8"), {
      fileName: name, compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
    }).outputText);
    const productionCode = transpiled.get(name);
    const fn = runInContext(`(function(exports,require){${productionCode}\n})`, context, { filename: name });
    fn(exports, specifier => {
      if (Object.hasOwn(modules, specifier)) return modules[specifier];
      if (specifier === "react/jsx-runtime") return { jsx: component, jsxs: component, Fragment: "Fragment" };
      if (specifier === "@/server/connectors/external-source-stage3/jobicy-pilot-runtime") {
        return { getJobicyPilotVacancies: async () => ({ snapshot: null, allowRefresh: false, allowDetails: false }) };
      }
      if (specifier === "next/link") return { default: "Link" };
      if (specifier === "@/components/ui/button") return { buttonVariants: () => "" };
      if (dependencies[specifier]) return open(dependencies[specifier]);
      if (specifier === "@/features/vacancies/labels") return { formatVacancyFacetLabel: String };
      if (specifier.startsWith("@/components/")) return new Proxy({}, { get: (_obj, key) => String(key) });
      if (services && specifier.startsWith("@/server/services/")) return services;
      if (specifier === "node:crypto") return { createHash };
      throw Error(`Unexpected import: ${specifier}`);
    });
    return exports;
  }
  return open(path);
}
const modelPath = "src/features/vacancies/jobicy-snapshot-view.ts";
const { projectJobicySelection: project, hasJobicySnapshotSlot, cachedJobicyModal, jobicyFilterSource } = load(modelPath);
const { externalLocationKnown } = load(dependencies["./external-pilot-feed"]);

test("null, off and denied never expose a slot, while unavailable is not empty", () => {
  for (const input of [null, { kind: "off" }, { kind: "denied" }]) {
    assert.equal(hasJobicySnapshotSlot(input), false);
    assert.equal(project(input, {}, now), null);
  }
  assert.equal(project({ kind: "unavailable" }, {}, now).state, "unavailable");
  assert.equal(project(ready(), {}, now).state, "empty");
  for (const coverage of ["unknown", "bounded"]) assert.equal(project(ready([], { coverage }), {}, now).state, "incomplete");
  assert.equal(project(ready([], { freshness: "stale" }), {}, now).state, "stale");
  assert.equal(project(ready([job("1")]), { search: "no synthetic match" }, now).state, "filtered_empty");
});

test("canonical selection deduplicates same provider IDs, suppresses expired or excluded and does not promote same title", () => {
  const a = job("1");
  const expired = job("2", { expiresAt: new Date(now).toISOString() });
  const excluded = job("3", { geography: { ...a.geography, providerSignal: "ukraine_excluded" } });
  const rows = project(ready([a, expired, excluded, a, ...Array.from({ length: 8 }, (_, i) => job(String(4 + i)))]),
    { source: "external-jobicy", workFormat: "remote" }, now).rows;
  assert.deepEqual(Array.from(rows, r => r.job.externalId), ["1", "4", "5", "6", "7", "8", "9", "10", "11"]);
  assert(rows.every(r => r.job.title === a.title));
  for (const filters of [{ qaType: "automation" }, { qaType: "manual" }, { onlyRelevant: true }, { source: "djinni" }]) {
    assert.equal(project(ready([a]), filters, now).rows.length, 0);
  }
  assert.equal(jobicyFilterSource("external-himalayas"), undefined);
  assert.equal(jobicyFilterSource("external-jobicy"), "external-jobicy");
  assert.equal(jobicyFilterSource("djinni"), "djinni");
});

test("scope, chronology and native URL coherence fail closed as unavailable", () => {
  const a = job("1");
  for (const input of [
    ready([a], { scope: { ...scope, country: "PL" } }),
    ready([a], { fence: "" }),
    ready([a], { snapshotAt: "2026-12-14T16:01:00Z" }),
    ready([job("1", { source: "himalayas" })]),
    ready([job("1", { applicationUrl: "https://example.invalid/apply" })]),
    ready([job("1", { applicationUrl: url("2") })]),
    ready([job("1", { externalId: "invalid-opaque" })]),
  ]) assert.equal(project(input, {}, now).state, "unavailable");
});

test("no active, independently confirmed, or geo-positive claim without explicit coherent evidence", () => {
  const geo = { ...job("1").geography, providerSignal: "ukraine", needsReview: false };
  const checkedAt = "2026-12-14T15:30:00Z";
  const explicit = job("1", { geography: geo, availability: "active", checkedAt });
  const run = (job, state = "active", freshness = "fresh") =>
    project(ready([], { freshness, rows: [{ job, state }] }), {}, now).rows[0];
  assert.equal(run(explicit).job.availability, "active");
  assert.equal(run(explicit).job.eligibility.independentlyConfirmed, false);
  assert.equal(externalLocationKnown(run(explicit).job), true);
  assert.equal(externalLocationKnown(run({ ...explicit, geography: { ...geo, needsReview: true } }).job), false);
  assert.equal(externalLocationKnown(run(job("2")).job), false);
  for (const stamp of [null, "2026-12-14T14:30:00Z", "2026-12-14T16:02:00Z", "no date"]) {
    assert.equal(run({ ...explicit, checkedAt: stamp }).job.availability, "unknown");
  }
  assert.equal(run({ ...explicit, publishedAt: "2026-12-14T15:31:00Z" }).job.availability, "unknown");
  assert.equal(run(explicit, "unknown").job.availability, "unknown");
  assert.equal(run(explicit, "stale").job.availability, "unknown");
  const retained = run(explicit, "active", "stale");
  assert.equal(retained.job.availability, "unknown");
  assert.equal(retained.freshness, "stale");
  assert.equal(externalLocationKnown(retained.job), false);
});

test("only exact cache scope, fence, provider, IDs and URLs expose a full structured description", () => {
  const a = job("1");
  const passed = project(ready([a], { details: [detail(a)] }), {}, now);
  const visible = passed.rows[0];
  assert.equal(visible.job.applicationLink, a.applicationUrl);
  assert.equal(visible.job.attribution.url, a.sourceUrl);
  assert.strictEqual(passed.fullDetails.get("1"), complete);
  const modal = cachedJobicyModal(visible, passed.fullDetails.get("1"), "jobicy", "1");
  assert.equal(modal.detail.job.applicationLink, a.applicationUrl);
  assert.strictEqual(modal.detail.description, complete);
  assert.equal(cachedJobicyModal(visible, complete, "himalayas", "1").kind, "unavailable");
  assert.equal(cachedJobicyModal(visible, complete, "jobicy", "2").kind, "unavailable");

  for (const changes of [{ fence: "40" }, { scope: { ...scope, filter: "manual-qa" } }, { source: "himalayas" },
    { externalId: "2" }, { detailsId: "2" }, { sourceUrl: url("2") }, { applicationUrl: url("2") },
    { description: { ...complete, blocks: [] } }, { description: { ...complete, blocks: [{ kind: "raw_html", text: "none" }] } },
    { description: { ...complete, blocks: [{ kind: "paragraph", text: "Ж".repeat(50_000) }] } }]) {
    const readout = project(ready([a], { details: [detail(a, changes)] }), {}, now);
    assert.equal(readout.fullDetails.has("1"), false);
    const fallback = cachedJobicyModal(readout.rows[0], null, "jobicy", "1");
    assert.equal(fallback.detail.description.state, "unavailable");
    assert.equal(fallback.detail.job.applicationLink, a.applicationUrl);
  }
});

test("actual /vacancies view defaults off, preserves synthetic old fixtures, and shares native query/window/counts", async t => {
  const rows = Array.from({ length: 13 }, (_, idx) => ({ id: `native-${idx}`,
    publishedAt: new Date(Date.parse("2026-12-14T13:00:00Z") - idx * 30 * 60_000), discoveredAt: null }));
  const snapshotJob = job("1");
  const snapshot = ready([snapshotJob], { details: [detail(snapshotJob)] });
  async function render(search, supply = null, env = { NODE_ENV: "production" }, mayRefresh = false, mayReadDetail = false, selectedDomains = ["qa"]) {
    const calls = [];
    const services = {
      async getUserSearchPreferences() { return { selectedDomains, selectedStacks: [], customKeywords: [] }; },
      async listVacancySummaries(params) { calls.push(json(params)); return rows.slice(params.offset, params.offset + params.limit); },
      async getVacancyStats() { return { relevant: 13 }; },
      async getVacancyFacetCounts() { return { sources: [], domains: [], qaTypes: [], workFormats: [] }; },
      async listHiddenVacancyIds() { return ["synthetic-hidden"]; },
      async listAppliedVacancyIds() { return []; },
      async listCachedResumeMatchesForVacancies() { return new Map(); },
      async listApplicationsByVacancyIds() { return new Map(); },
      async findRelatedVacancyStatuses() { return new Map(); },
    };
    const view = load("src/app/vacancies/page.tsx", { services, env, modules: {
      "@/server/connectors/external-source-stage3/jobicy-pilot-runtime": {
        getJobicyPilotVacancies: async () => ({ snapshot: supply, allowRefresh: mayRefresh, allowDetails: mayReadDetail }),
      },
    } });
    const props = { searchParams: Promise.resolve(search) };
    const root = await view.default(props);
    const all = [];
    function walk(el) {
      if (Array.isArray(el)) { el.forEach(walk); return; }
      if (el && typeof el === "object") { all.push(el); walk(el.props?.children); }
    }
    walk(root);
    const match = type => all.filter(el => el.type === type);
    const window = match("JobicyWindow")[0];
    return { calls, chips: match("Link").map(el => el.props.href), window: window && { key: window.key, positions: json(window.props.positions) },
      cards: match("VacancyCardWithActions").map(el => [el.props.vacancy.id, el.props.detailsHref]),
      dates: match("VacancyCardWithActions").map(el => el.props.showDiscoveryDate),
      nativeCount: match("PageIntro")[0].props.meta.props.children[1].props.children[0].props.children,
      external: match("JobicySnapshotCard").map(el => el.props),
      order: all.filter(el => ["VacancyCardWithActions", "JobicySnapshotCard"].includes(el.type)).map(el => el.key),
      synthetic: match("ExternalPilotFixtureCard").map(el => el.props.row.job.source),
      notice: match("JobicySnapshotNotice").at(0)?.props.state,
      showRefresh: match("JobicySnapshotNotice").at(0)?.props.showRefresh ?? false,
      pager: json(match("VacancyFeedPagination").map(el => el.props)), filters: json(match("VacancyFilters")[0].props) };
  }
  for (const params of [{}, { page: "2" }, { source: "djinni", workFormat: "remote", sort: "oldest" }]) {
    const off = await render(params, null, { NODE_ENV: "production", JOB_SEARCH_EXTERNAL_FEED_FIXTURE: "synthetic" });
    const enabled = await render(params, snapshot);
    for (const field of ["calls", "cards", "nativeCount", "pager"]) assert.deepEqual(enabled[field], off[field]);
    assert.equal(off.external.length, 0);
    assert.equal(off.synthetic.length, 0);
    assert.equal(off.filters.externalPilotEnabled, false);
    assert.equal(enabled.filters.externalJobicyOnly, true);
    assert.equal(enabled.external.length, Object.keys(params).length === 0 ? 1 : 0);
  }
  await t.test("shared QA cards follow the saved directions and the selected tab, including stale links", async () => {
    for (const [selected, query, expected] of [
      [["backend"], {}, 0], [["frontend"], { itDomain: "qa" }, 0],
      [["backend", "qa"], { itDomain: "backend" }, 0],
      [["backend", "qa"], { itDomain: "qa" }, 1],
      [["backend", "qa"], {}, 1], [["qa"], {}, 1],
      [["backend"], { source: "external-jobicy" }, 0],
    ]) {
      const result = await render(query, snapshot, undefined, true, true, selected);
      assert.equal(result.external.length, expected, JSON.stringify({selected, query}));
      if (result.calls.length) {
        assert.deepEqual(result.calls[0].allowedDomains, selected);
        assert.ok(!result.calls[0].itDomain || result.calls[0].itDomain === "all" ||
          selected.includes(result.calls[0].itDomain), "foreign-domain URL must not expand native results");
      }
    }
  });
  await t.test("switching from a QA role to a different selected tab drops stale QA filters", async () => {
    const result = await render({ itDomain: "qa", qaType: "manual", subSpecialization: "manual_qa" }, snapshot,
      undefined, true, true, ["qa", "backend"]);
    const link = result.chips.find(href => href?.includes("itDomain=backend"));
    assert.ok(link);
    assert.doesNotMatch(link, /qaType=|subSpecialization=/);
  });
  // Facets must agree in the server call, selected values, cards and return URLs.
  const defaults = await render({});
  const withSnapshot = json(await render({}, snapshot));
  for (const value of ["retired", "", ["manual", "manual"], ["old", "all"]]) {
    const query = { qaType: value, experienceLevel: value, workFormat: value, source: value, sort: value };
    assert.deepEqual(await render(query), defaults);
    assert.deepEqual(json(await render(query, snapshot)), withSnapshot);
  }
  for (const source of ["external-jobicy", "external-himalayas"]) {
    assert.deepEqual(await render({ source }), defaults, "inactive providers are not selectable");
  }
  assert.deepEqual(json(await render({ source: "external-himalayas" }, snapshot)), withSnapshot);
  const valid = { qaType: "mixed", experienceLevel: "unknown", workFormat: "remote", source: "dou", sort: "oldest" };
  const filtered = await render(valid);
  for (const [key, value] of Object.entries(valid)) {
    assert.equal(filtered.calls[0][key], value);
    assert.equal(filtered.filters[key], value);
  }
  assert.match(filtered.pager[0].nextHref, /qaType=mixed.*source=dou.*page=2#vacancy-list$/);
  await t.test("recently found keeps the native window, appends unranked Jobicy and round-trips filters", async () => {
    const params = { search: "QA", workFormat: "remote", sort: "discovered" };
    const supply = ready([job("1"), job("2", { publishedAt: "2026-12-14T15:00:00Z" })]);
    const first = await render(params, supply);
    assert.equal(first.calls[0].sort, "discovered");
    assert.equal(first.filters.sort, "discovered");
    assert.equal(first.nativeCount, defaults.nativeCount);
    assert.deepEqual(first.order, [...rows.slice(0, 10).map(r => r.id), "external:jobicy:1", "external:jobicy:2"]);
    assert.deepEqual(first.dates, Array(10).fill(true));
    assert.equal(defaults.dates.some(Boolean), false);
    const list = "/vacancies?search=QA&workFormat=remote&sort=discovered&limit=10&page=";
    const from = href => new URL(href, "https://fixture.invalid").searchParams.get("fromList");
    assert.equal(from(first.cards[0][1]), list + "1#vacancy-list");
    assert.equal(first.pager[0].nextHref, list + "2#vacancy-list");
    const second = await render({ ...params, page: "2" }, supply);
    assert.equal(second.calls[0].offset, 10);
    assert.deepEqual(second.order, rows.slice(10).map(r => r.id));
    assert.equal(second.pager[0].previousHref, list + "1#vacancy-list");
    assert.equal(from(second.cards[0][1]), list + "2#vacancy-list");
    const filtered = await render({ ...params, onlyRelevant: "true", limit: "20", source: "dou" }, supply);
    assert.equal(filtered.calls[0].onlyRelevant, true);
    assert.equal(filtered.filters.onlyRelevant, true);
    assert.equal(filtered.filters.limit, 20);
    assert.equal(filtered.external.length, 0);
    const jobicy = await render({ source: "external-jobicy", sort: "discovered" }, supply);
    assert.deepEqual(jobicy.calls, []);
    assert.equal(jobicy.filters.sort, "newest");
    assert.deepEqual(jobicy.order, ["external:jobicy:2", "external:jobicy:1"]);
    assert.deepEqual(await render({ sort: ["discovered", "oldest"] }), defaults);
  });
  await t.test("Jobicy reveals only a frozen, sorted selection, leaving every native row and link alone", async () => {
    const jobs = Array.from({ length: 16 }, (_, i) => job(String(i + 1), {
      title: "Manual QA", publishedAt: new Date(now - (i + 2) * 30 * 60_000).toISOString(),
    }));
    const selected = ready(jobs, { coverage: "bounded" });
    const mixed = await render({}, selected, undefined, false, true);
    for (const field of ["calls", "cards", "nativeCount", "pager"]) assert.deepEqual(mixed[field], defaults[field]);
    const keys = jobs.map(item => "external:jobicy:" + item.externalId);
    assert.deepEqual(mixed.window.positions.map(index => mixed.order[index]), keys);
    assert(mixed.external.every(card => card.detailFence === "41" && card.description === null));
    assert.equal(mixed.external.at(-1).row.job.applicationLink, url("16"));
    const initial = (model, language) => {
      const { JobicyWindow } = load("src/components/vacancies/jobicy-window.tsx", { modules: {
        react, "react/jsx-runtime": jsxRuntime, "@/components/ui/button": { Button: "button" },
        "@/components/providers/language-provider": { useLanguage: () => ({ language }) },
      } });
      return renderToStaticMarkup(react.createElement(JobicyWindow, {
        positions: model.window.positions, children: model.order.map(id => react.createElement("i", { key: id }, id)),
      }));
    };
    const ids = html => Array.from(html.matchAll(/<i>(.*?)<\/i>/g), match => match[1]);
    const uk = initial(mixed, "uk");
    assert.match(uk, /показано 6 із 16 у цій вибірці/);
    assert.match(uk, /Показати ще вакансії Jobicy/);
    assert.deepEqual(ids(uk), mixed.order.filter(id => !keys.slice(6).includes(id)));
    const oldest = await render({ source: "external-jobicy", sort: "oldest" }, selected);
    const en = initial(oldest, "en");
    assert.match(en, /Show more Jobicy listings/);
    assert.deepEqual(ids(en), keys.slice().reverse().slice(0, 6));
    assert.deepEqual(oldest.pager, []);
    assert.deepEqual(oldest.calls, []);

    const key = async (query, value = selected) => (await render(query, value)).window?.key;
    const base = await key({});
    assert.match(base, /^[0-9a-f]{64}$/);
    assert.equal(await key({ jobicyIds: "999", cursor: "ignored" }), base);
    for (const query of [{ qaType: "manual" }, { search: "QA" }, { workFormat: "remote" },
      { experienceLevel: "unknown" }, { source: "external-jobicy" }, { sort: "oldest" }, { limit: "11" }]) {
      const next = await key(query);
      assert(next && next !== base, JSON.stringify(query));
    }
    for (const change of [{ fence: "42" }, { snapshotAt: "2026-12-14T15:41:00Z" },
      { freshness: "stale" }, { rows: ready([...jobs.slice(0, -1), job("17")]).rows }]) {
      assert.notEqual(await key({}, { ...selected, ...change }), base);
    }
    for (const change of [{ source: "dou" }, { page: "2" }, { onlyRelevant: "true" }, { qaType: "automation" }]) {
      assert.equal(await key(change), undefined);
    }
    const stale = await render({}, { ...selected, freshness: "stale" }, undefined, false, true);
    assert.equal(stale.notice, "stale");
    assert(stale.external.every(card => card.detailFence === null && card.row.job.availability === "unknown"));
    for (const value of [null, { kind: "off" }, { kind: "denied" }, { kind: "unavailable" }, ready(jobs.slice(0, 6))]) {
      assert.equal(await key({}, value), undefined);
    }
    const excluded = { ...jobs[6].geography, providerSignal: "ukraine_excluded" };
    const six = ready([...jobs.slice(0, 6), jobs[5], job("7", { geography: excluded }),
      job("8", { expiresAt: new Date(now).toISOString() })]);
    assert.equal(await key({}, six), undefined, "duplicates, expired or excluded rows do not make a continuation");
    assert(await key({}, ready(jobs.slice(0, 7))));
    assert.equal(project(ready(Array.from({ length: 51 }, (_, i) => job(String(i + 1)))), {}, now).state, "unavailable");
  });
  const yes = await render({}, snapshot);
  assert.equal(yes.showRefresh, false, "read readiness alone does not authorize refresh");
  assert.equal(yes.external[0].detailFence, null, "read readiness alone does not mount lazy detail");
  const cachedSnapshot = ready([snapshotJob]);
  const detailOnly = await render({}, cachedSnapshot, undefined, false, true);
  assert.equal(detailOnly.showRefresh, false, "detail capability is independent of writes");
  assert.equal(detailOnly.external[0].detailFence, cachedSnapshot.fence);
  assert.equal(detailOnly.external[0].description, null);
  const preloaded = await render({}, snapshot, undefined, true, true);
  assert.equal(preloaded.external[0].description.state, "complete");
  assert.equal(preloaded.external[0].detailFence, null, "preloaded details do not carry a request fence");
  const aged = await render({}, { ...cachedSnapshot, freshness: "stale" }, undefined, true, true);
  assert.equal(aged.notice, "stale");
  assert.equal(aged.external[0].detailFence, null, "stale rows don't start a lazy request");
  assert.equal((await render({ page: "2" }, cachedSnapshot, undefined, true, true)).external.length, 0);
  assert.equal((await render({}, { kind: "denied" }, undefined, true, true)).external.length, 0);
  const writable = params => render(params, snapshot, undefined, true);
  assert.equal((await writable({})).showRefresh, true);
  assert.equal((await writable({ source: "external-jobicy" })).showRefresh, true);
  assert.equal((await writable({ source: "djinni" })).showRefresh, false);
  assert.equal((await writable({ page: "2" })).showRefresh, false);
  for (const value of [null, { kind: "off" }, { kind: "denied" }]) {
    assert.equal((await render({}, value, undefined, true)).showRefresh, false);
  }
  const stale = await render({}, { ...snapshot, freshness: "stale" }, undefined, true);
  assert.equal(stale.notice, "stale");
  assert.equal(stale.showRefresh, true);
  const unavailable = await render({}, { kind: "unavailable" }, undefined, true);
  assert.equal(unavailable.notice, "unavailable");
  assert.equal(unavailable.showRefresh, true);
  assert.deepEqual(unavailable.cards, yes.cards);
  assert.equal(yes.nativeCount, 13);
  assert.equal(yes.external[0].description.state, "complete");
  assert.equal(yes.order[3], "external:jobicy:1");
  assert.match(yes.pager[0].nextHref, /page=2#vacancy-list$/);
  const bad = await render({}, { kind: "unavailable" });
  assert.deepEqual(bad.cards, yes.cards);
  assert.equal(bad.notice, "unavailable");
  const ext = await render({ source: "external-jobicy" }, snapshot);
  assert.deepEqual(ext.calls, []);
  assert.deepEqual(ext.pager, []);
  assert.equal(ext.cards.length, 0);
  const dev = await render({}, null, { NODE_ENV: "development", JOB_SEARCH_EXTERNAL_FEED_FIXTURE: "synthetic" });
  assert.deepEqual(dev.synthetic, ["jobicy", "himalayas"]);
  assert.equal(dev.filters.externalJobicyOnly, false);
});

test("UA/EN discovery choice is available without JS only for the native or mixed feed", () => {
  const modules = {
    react, "react/jsx-runtime": jsxRuntime, "next/link": { default: "a" },
    "lucide-react": { SlidersHorizontalIcon: () => null },
    "@/components/ui/native-select": { NativeSelect: "select" },
    "@/components/ui/input": { Input: "input" },
    "@/components/ui/badge": { Badge: "span" },
    "@/components/ui/button": { Button: "button", buttonVariants: () => "" },
    "@/features/vacancies/labels": load("src/features/vacancies/labels.ts"),
    "@/lib/utils": { cn: () => "" },
  };
  modules["@/components/common/get-filter-select"] = load("src/components/common/get-filter-select.tsx", { modules });
  for (const language of ["uk", "en"]) {
    modules["@/components/providers/language-provider"] = { useLanguage: () => ({ language }) };
    const { VacancyFilters } = load("src/components/vacancies/vacancy-filters.tsx", { modules });
    const render = (props = {}) => renderToStaticMarkup(react.createElement(VacancyFilters, {
      sort: "discovered", onlyRelevant: true, limit: 20, externalPilotEnabled: true, ...props,
    }));
    for (const source of ["all", "djinni"]) {
      const html = render({ source });
      assert.equal(html.match(/name="sort"/g)?.length, 1);
      assert.match(html, /value="discovered" selected=""/);
      assert(html.includes(language === "uk" ? "Знайдені останніми" : "Recently found"));
      assert.match(html, /name="onlyRelevant" value="true"/);
      assert.match(html, /name="limit" value="20"/);
    }
    for (const props of [{ source: "external-jobicy" }, { basePath: "/hidden" }]) {
      const html = render(props);
      assert.doesNotMatch(html, /value="discovered"/);
      assert.match(html, /value="newest" selected=""/);
    }
  }
});

test("hidden route ignores unsupported filters and keeps a literal search for all in page and detail links", async () => {
  const rows = Array.from({ length: 12 }, (_, index) => ({
    id: String(index), title: index < 11 ? "All roles" : "Other", discoveredAt: new Date(now - index),
    qaType: "manual", experienceLevel: "middle", workFormat: "remote", source: index ? "dou" : "djinni",
  }));
  const view = load("src/app/hidden/page.tsx", { services: {
    listHiddenVacancySummaries: async () => rows,
    listApplicationsByVacancyIds: async () => new Map(),
    listCachedResumeMatchesForVacancies: async () => new Map(),
  } });
  async function render(params) {
    const root = await view.default({ searchParams: Promise.resolve(params) });
    const nodes = [];
    function visit(node) {
      if (Array.isArray(node)) node.forEach(visit);
      else if (node?.props) { nodes.push(node); visit(node.props.children); }
    }
    visit(root);
    const matching = name => nodes.filter(item => item.type === name).map(item => item.props);
    return json({ filters: matching("VacancyFilters")[0], cards: matching("VacancyCardWithActions").map(card => card.detailsHref),
      pages: matching("Link").map(link => link.href) });
  }
  const defaults = await render({});
  assert.equal(defaults.cards.length, 10);
  for (const value of ["retired", "", "external-jobicy", "external-himalayas", ["dou", "dou"]]) {
    assert.deepEqual(await render({ qaType: value, experienceLevel: value, workFormat: value, source: value, sort: value }), defaults);
  }
  const filtered = await render({ source: "djinni", qaType: "manual", experienceLevel: "middle", workFormat: "remote" });
  assert.equal(filtered.cards.length, 1);
  assert.equal(filtered.filters.source, "djinni");
  const exact = await render({ search: "all", source: "external-jobicy" });
  assert.deepEqual(exact.pages, ["/hidden?search=all&sort=newest&page=2#hidden-list"]);
  assert.equal(new URL(exact.cards[0], "https://fixture.invalid").searchParams.get("fromList"), "/hidden?search=all&sort=newest&page=1#hidden-list");
  assert.equal((await render({ search: "all", page: "2" })).cards.length, 1);
});

test("actual snapshot notice mounts a control only on the explicit server capability", () => {
  const { JobicySnapshotNotice } = load("src/components/vacancies/jobicy-snapshot-notice.tsx");
  assert.equal(JobicySnapshotNotice({ state: "ready" }), null);
  assert.equal(JobicySnapshotNotice({ state: "ready", showRefresh: true }).type, "JobicyRefreshControl");
  for (const state of ["stale", "unavailable", "empty", "filtered_empty", "incomplete"]) {
    const idle = JobicySnapshotNotice({ state });
    assert.equal(idle.props["data-jobicy-state"], state);
    assert.equal(idle.props.children[0].props.children, "Jobicy");
    assert.equal(typeof idle.props.children[1].props.children.props.en, "string");
    assert.equal(typeof idle.props.children[1].props.children.props.uk, "string");
    assert.equal(idle.props.children.length, 3);
    assert.equal(idle.props.children.at(-1), null);
    assert.equal(JobicySnapshotNotice({ state, showRefresh: true }).props.children.at(-1).type, "JobicyRefreshControl");
  }
});

test("age-only Jobicy snapshots are stale without implying a failed refresh", () => {
  const { JobicySnapshotNotice } = load("src/components/vacancies/jobicy-snapshot-notice.tsx");
  const model = project(ready([job("1")], { freshness: "stale" }), {}, now);
  assert.equal(model.state, "stale");
  const message = JobicySnapshotNotice({ state: model.state }).props.children[1].props.children.props;
  assert.equal(message.en, "Any Jobicy listings shown are from an earlier update. Their availability has not been confirmed.");
  assert.equal(message.uk, "Показані вакансії Jobicy завантажено раніше. Їхня актуальність не підтверджена.");
});

test("Jobicy direction filter uses explicit role words across the cached selection", () => {
  const many = Array.from({ length: 6 }, (_, i) => job(String(i + 1)));
  const snapshot = ready([...many, job("7", { title: "Senior Manual QA" }),
    job("8", { title: "Automation QA" }), job("9", { title: "SDET" }),
    job("10", { title: "Інженер з автоматизації тестування" }), job("11", { title: "Мануальний тестувальник" }),
    job("12", { title: "Manual & Automation QA" }),
    job("13", { title: "Ручне й автоматизоване тестування" })]);
  const ids = (qaType, search) => Array.from(project(snapshot, { qaType, search }, now).rows, r => r.job.externalId);
  assert.deepEqual(ids("manual"), ["7", "11"]);
  assert.deepEqual(ids("automation"), ["8", "9", "10"]);
  assert.deepEqual(ids("mixed"), ["12", "13"]);
  assert.deepEqual(ids("unknown"), ["1", "2", "3", "4", "5", "6"]);
  assert.deepEqual(ids("unknown", "manual"), []);
  assert.deepEqual(ids("invalid"), []);
  assert.deepEqual(ids("automation", "sdet"), ["9"]);
  assert.deepEqual(ids("manual", "sdet"), []);
  assert.deepEqual(ids("all"), Array.from({ length: 13 }, (_, index) => String(index + 1)));
});
