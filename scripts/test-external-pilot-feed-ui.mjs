import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const repo = fileURLToPath(new URL("../", import.meta.url));
const executablePath = process.env.BROWSER_EXECUTABLE_PATH;
assert(executablePath && existsSync(executablePath), "Set BROWSER_EXECUTABLE_PATH to an existing browser.");
const evidence = process.env.PILOT_FEED_EVIDENCE ? resolve(process.env.PILOT_FEED_EVIDENCE) : null;
if (evidence) mkdirSync(evidence, { recursive: true });
const work = mkdtempSync(join(dirname(resolve(repo)), ".external-pilot-test-"));
let next;
let browser;
let log = "";

const serviceFixture = `
import { headers } from "next/headers";
import { makePilotFixturePreviews } from "@/features/vacancies/external-pilot-fixtures";
export async function fixtureEnvironment() {
  return { NODE_ENV: "development", JOB_SEARCH_EXTERNAL_FEED_FIXTURE: (await headers()).get("x-external-fixture") === "on" ? "synthetic" : undefined };
}
export async function fixturePreviews(qaType: string | undefined) {
  const scenario = (await headers()).get("x-external-fixture-state");
  return makePilotFixturePreviews(qaType).map((preview) => {
    if (preview.scope.source !== "himalayas") return preview;
    if (scenario === "outage") return { ...preview, state: "outage" as const, coverage: null, issue: "outage" as const, jobs: [] };
    if (scenario === "backoff") return { ...preview, state: "backoff" as const, coverage: null, issue: "backoff" as const, jobs: [] };
    if (scenario === "stale") return { ...preview, state: "stale" as const };
    return preview;
  });
}
const newest = "2026-12-14T09:00:00Z";
const rows = Array.from({ length: 12 }, (_, index) => ({
  id: "fixture-owned-" + index, externalId: "123" + index, source: index % 2 ? "djinni" : "dou",
  title: index === 0 ? "Manual QA Engineer" : "Owned fixture role " + index, companyName: "Owned fixture",
  vacancyUrl: "https://example.invalid/owned-" + index, locationNormalized: "Test region", workFormat: "remote",
  salaryMin: null, salaryMax: null, salaryCurrency: null, rawSalary: null,
  qaType: "manual", experienceLevel: "middle", isRelevant: true,
  publishedAt: new Date(index === 0 ? newest : Date.parse("2026-12-12T08:00:00Z") - index * 3600000),
  discoveredAt: new Date(newest), updatedAt: new Date(newest), description: "Synthetic owned posting.", isNew: false,
}));
export async function listVacancySummaries(params: { search?: string; source?: string; sort?: string; limit?: number; offset?: number }) {
  const filters = rows.filter((row) => (!params.source || params.source === "all" || row.source === params.source) &&
    (!params.search || row.title.toLowerCase().includes(params.search.toLowerCase())));
  if (params.sort === "oldest") filters.reverse();
  return filters.slice(params.offset ?? 0, (params.offset ?? 0) + (params.limit ?? 10));
}
export async function getVacancyStats() { return { relevant: rows.length }; }
export async function getVacancyFacetCounts() { return { sources: [{value:"dou",count:6},{value:"djinni",count:6}], qaTypes: [], workFormats: [] }; }
export async function listAppliedVacancyIds() { return ["fixture-owned-0"]; }
export async function listHiddenVacancyIds() { return []; }
export async function listApplicationsByVacancyIds(ids: string[]) {
  return new Map(ids.includes("fixture-owned-0") ? [["fixture-owned-0", {
    vacancyId: "fixture-owned-0", applicationDate: new Date(newest), responseStatus: "no_response" as const, responseDate: null, notes: null,
  }]] : []);
}
export async function listCachedResumeMatchesForVacancies(visible: {id: string}[]) {
  return new Map(visible.map(({ id }) => [id, { matchPercentage: 95 }]));
}
export async function findRelatedVacancyStatuses() { return new Map(); }
`;

function configureWorktree() {
  for (const name of ["src", "public", "package.json", "tsconfig.json", "next.config.ts", "next-env.d.ts", "postcss.config.mjs", "components.json"]) {
    if (existsSync(join(repo, name))) cpSync(join(repo, name), join(work, name), { recursive: true });
  }
  symlinkSync(join(repo, "node_modules"), join(work, "node_modules"), "dir");
  const page = join(work, "src/app/vacancies/page.tsx");
  const source = readFileSync(page, "utf8");
  const serviceImports = /^import\s+\{([\s\w,]+)\}\s+from\s+"@\/server\/services\/(?:vacancy-query-service|resume-match-service|vacancy-duplicate-status|application-service|vacancy-library-service)";$/gm;
  assert.equal([...source.matchAll(serviceImports)].length, 5);
  assert(source.includes("isExternalFixtureEnabled(process.env)") && source.includes("fixture.makePilotFixturePreviews(qaType)"));
  writeFileSync(page, 'import { fixtureEnvironment, fixturePreviews } from "./_pilot-ui-fixture";\n' + source
    .replace(serviceImports, 'import {$1} from "./_pilot-ui-fixture";')
    .replace("isExternalFixtureEnabled(process.env)", "isExternalFixtureEnabled(await fixtureEnvironment())")
    .replace("fixture.makePilotFixturePreviews(qaType)", "(await fixturePreviews(qaType))"));
  writeFileSync(join(work, "src/app/vacancies/_pilot-ui-fixture.ts"), serviceFixture);
  const details = join(work, "src/features/vacancies/external-pilot-fixtures.ts");
  const fixture = readFileSync(details, "utf8");
  const marker = "  await new Promise<void>((resolve) => setTimeout(resolve, 120));";
  assert(fixture.includes(marker));
  writeFileSync(details, fixture.replace(marker, `
  const overrides = globalThis as typeof globalThis & { __pilotOutcome?: "closed" | "missing" | "unavailable" | "backoff"; __pilotDelay?: number; __pilotInvocations?: number };
  overrides.__pilotInvocations = (overrides.__pilotInvocations ?? 0) + 1;
  const outcome = overrides.__pilotOutcome;
  await new Promise<void>((resolve) => setTimeout(resolve, overrides.__pilotDelay ?? 120));
  if (outcome) return { kind: outcome, retryAt: "2026-12-14T12:15:00.000Z" };
`));
}

async function start() {
  const reserve = createServer();
  await new Promise((resolve, reject) => {
    reserve.once("error", reject);
    reserve.listen(0, "127.0.0.1", resolve);
  });
  const port = reserve.address().port;
  await new Promise((resolve) => reserve.close(resolve));
  const origin = "http://127.0.0.1:" + port;
  next = spawn(process.execPath, [join(repo, "node_modules/next/dist/bin/next"), "dev", "--webpack", "--hostname", "127.0.0.1", "--port", String(port)], {
    cwd: work, env: { HOME: process.env.HOME, PATH: process.env.PATH, NEXT_TELEMETRY_DISABLED: "1", CI: "1" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  for (const pipe of [next.stdout, next.stderr]) pipe.on("data", (data) => { log = (log + data.toString()).slice(-9000); });
  for (let n = 0; n < 90; n++) {
    if (next.exitCode !== null) throw Error(log);
    try {
      const res = await fetch(origin + "/vacancies", { signal: AbortSignal.timeout(15000) });
      assert.equal(res.status, 200);
      return origin;
    } catch (error) {
      if (error instanceof assert.AssertionError) throw error;
      await new Promise((r) => setTimeout(r, 250));
    }
  }
  throw Error("Local fixture did not start. " + log);
}

const wait = { timeout: 5500 };
try {
  configureWorktree();
  const origin = await start();
  browser = await puppeteer.launch({ executablePath, headless: true, args: [
    "--no-sandbox", "--disable-background-networking", "--disable-component-update", "--no-first-run",
  ] });
  console.log(await browser.version(), "loopback Next dev fixture");
  const page = await browser.newPage();
  const errors = [], blocked = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.setRequestInterception(true);
  page.on("request", (request) => {
    const u = new URL(request.url());
    if (u.protocol === "data:" || (u.origin === origin && request.method() === "GET" && !u.pathname.startsWith("/api/"))) {
      void request.continue();
    } else {
      blocked.push(request.method() + " " + u.origin + u.pathname);
      void request.abort();
    }
  });
  await page.evaluateOnNewDocument(() => {
    if (!localStorage.getItem("job-search-language")) localStorage.setItem("job-search-language", "en");
    if (!localStorage.getItem("job-search-theme")) localStorage.setItem("job-search-theme", "light");
  });
  const card = '[data-testid="external-pilot-card"]';
  const jobicy = card + '[data-pilot-source="jobicy"]';
  const himalayas = card + '[data-pilot-source="himalayas"]';
  const dialog = '[role="dialog"]';
  const locale = async (language, theme) => page.evaluate((l, t) => {
    localStorage.setItem("job-search-language", l); localStorage.setItem("job-search-theme", t);
  }, language, theme);
  const go = async (path, enabled = true, state = "default") => {
    await page.setExtraHTTPHeaders({ "x-external-fixture": enabled ? "on" : "off", "x-external-fixture-state": state });
    const res = await page.goto(origin + path, { waitUntil: "load", timeout: 35000 });
    assert.equal(res.status(), 200);
  };
  const snap = (name) => evidence ? page.screenshot({ path: join(evidence, name + ".png"), captureBeyondViewport: false }) : Promise.resolve();
  const checkedText = async (selector, text) => page.waitForFunction(
    (selector, text) => [...document.querySelectorAll(selector)].some((node) => node.innerText.includes(text)), wait, selector, text,
  ).catch(async (error) => {
    const observed = await page.evaluate((selector) => [...document.querySelectorAll(selector)].map((node) => node.innerText.slice(0, 300)), selector);
    throw Error(`${selector}: expected ${text}, observed ${JSON.stringify(observed)}`, { cause: error });
  });
  const overflow = async () => assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
  const open = async (selector, keyboard = false) => {
    const control = await page.waitForSelector(selector + ' button[aria-label^="Detail"],' + selector + ' button[aria-label^="Деталі"]', wait);
    if (keyboard) { await control.focus(); await page.keyboard.press("Enter"); }
    else await control.click();
    await page.waitForSelector(dialog, wait);
    return control;
  };
  const sourceTrigger = 'details form button[role="combobox"][aria-label="Source"]';
  const openSource = async () => {
    await page.click("details summary");
    const trigger = await page.waitForSelector(sourceTrigger, { visible: true, ...wait });
    await trigger.focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(selector => {
      const id = document.querySelector(selector)?.getAttribute("aria-controls");
      const list = id && document.getElementById(id);
      return list?.getAttribute("role") === "listbox" && list.offsetWidth > 0 && list.contains(document.activeElement);
    }, wait, sourceTrigger);
    const id = await trigger.evaluate(button => button.getAttribute("aria-controls"));
    return '[role="listbox"][id=' + JSON.stringify(id) + ']';
  };
  const close = async () => { await page.keyboard.press("Escape"); await page.waitForSelector(dialog, { hidden: true, ...wait }); };

  await page.setViewport({ width: 1440, height: 920 });
  await go("/vacancies", false);
  await checkedText("main h2", "Relevant Vacancies");
  assert.equal(await page.$$(card).then((cards) => cards.length), 0);
  assert.equal(await page.$$('[data-testid="external-pilot-feed-notice"]').then((notes) => notes.length), 0);
  assert.equal(await page.$$('#vacancy-list [data-slot="card"]').then((cards) => cards.length), 10);
  assert.match(await page.$eval("#vacancy-list", (element) => element.innerText), /Applied|Applied on/);
  const nativeSources = await openSource();
  assert.doesNotMatch(await page.$eval(nativeSources, (element) => element.innerText), /Jobicy|Himalayas/);
  await page.keyboard.press("Escape");
  await page.waitForSelector(nativeSources, { hidden: true, ...wait });
  console.log("PASS 1440 EN off: same owned cards/actions/pagination and no external source options");
  await locale("uk", "dark");

  await page.setViewport({ width: 320, height: 805, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  await go("/vacancies");
  await checkedText("main h2", "Релевантні вакансії");
  assert.ok(await page.$eval("html", (element) => element.classList.contains("dark")));
  const order = await page.$$eval('#vacancy-list [data-slot="card"]', (cards) =>
    cards.map((node) => node.getAttribute("data-pilot-source") ?? node.querySelector('[data-slot="card-title"]')?.textContent?.trim()));
  assert.equal(order.length, 12);
  assert.deepEqual(order.slice(0, 3), ["Manual QA Engineer", "jobicy", "Owned fixture role 1"]);
  assert.equal(order.at(-1), "himalayas");
  assert.match(await page.$eval("#vacancy-list", (element) => element.innerText), /1–10/);
  assert.equal(await page.$eval(jobicy + ' [data-pilot-outbound="action"]', (node) => node.getAttribute("href")),
    "https://jobicy.com/jobs/999991-synthetic-quality-role?ref=fixture%20only");
  assert.equal(await page.$eval(himalayas + ' [data-pilot-outbound="action"]', (node) => node.getAttribute("href")),
    "https://himalayas.app/companies/fixture-mobile/jobs/mobile-test?src=demo%20only#apply");
  assert.equal(await page.$eval(himalayas + ' [data-pilot-outbound="attribution"]', (node) => node.getAttribute("href")),
    "https://himalayas.app/companies/fixture-mobile/jobs/mobile-test");
  assert.doesNotMatch(await page.$eval(jobicy, (node) => node.innerText), /Відгук ·|Match|Applied|Сховати|Зберегти/);
  assert.match(await page.$eval(himalayas, (node) => node.innerText), /Україна: перевірте умови/);
  assert.equal(await page.evaluate(() => globalThis.__pilotInvocations), undefined);
  await overflow();
  await snap("320-uk-dark-mixed-feed");
  const trigger = await open(jobicy, true);
  await checkedText(dialog, "Full synthetic source text ends here.");
  assert.match(await page.$eval(dialog, (node) => node.textContent), /<em>kept as text<\/em>/);
  assert.equal(await page.$$(dialog + ' [data-testid="external-pilot-description"] em').then((nodes) => nodes.length), 0);
  assert.equal(await page.$$(dialog + " ul li").then((nodes) => nodes.length), 2);
  assert.equal(await page.$eval(dialog, (node) => node.scrollWidth <= node.clientWidth), true);
  await page.keyboard.press("Tab");
  assert.equal(await page.$eval(dialog, (node) => node.contains(document.activeElement)), true);
  await snap("320-uk-dark-jobicy-details");
  await close();
  assert.equal(await trigger.evaluate((node) => node === document.activeElement), true);
  console.log("PASS 320 UK dark mixed native page: provider identity and order, original hrefs/details blocks, no internal actions, Tab/Escape focus");
  await locale("en", "light");

  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  await go("/vacancies", true, "outage");
  await checkedText("main h2", "Relevant Vacancies");
  await checkedText('[data-testid="external-pilot-feed-notice"]', "Couldn’t load listings from Himalayas.");
  assert.equal(await page.$$('#vacancy-list [data-slot="card"]').then((cards) => cards.length), 11);
  await go("/vacancies?source=external-himalayas", true, "backoff");
  await checkedText("#vacancy-list", "No results available to show");
  assert.doesNotMatch(await page.$eval("#vacancy-list", (node) => node.innerText), /No external vacancies for these filters/);
  await go("/vacancies", true, "stale");
  await checkedText(himalayas, "Previously fetched");
  await open(himalayas);
  await checkedText(dialog, "The description is unavailable in this preview.");
  await close();
  await go("/vacancies");
  await page.evaluate(() => { globalThis.__pilotOutcome = "closed"; });
  await open(jobicy);
  await checkedText(dialog, "Listing closed");
  assert.equal(await page.$$(jobicy + ' [data-pilot-outbound="action"],' + dialog + ' [data-pilot-outbound="action"]').then((nodes) => nodes.length), 0);
  await close();
  await go("/vacancies?page=2");
  assert.equal(await page.$$(card).then((cards) => cards.length), 0);
  assert.equal(await page.$$('#vacancy-list [data-slot="card"]').then((cards) => cards.length), 2);
  await go("/vacancies");
  const pilotSources = await openSource();
  assert.deepEqual(await page.$$eval(pilotSources + ' [role="option"]', options =>
    options.slice(-2).map(option => option.textContent.trim())), ["Jobicy", "Himalayas"]);
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await page.waitForSelector(pilotSources, { hidden: true, ...wait });
  assert.deepEqual(await page.$eval("details form", form => new FormData(form).getAll("source")), ["external-himalayas"]);
  await Promise.all([page.waitForNavigation({ waitUntil: "load" }), page.click('form[action="/vacancies"] button[type="submit"]')]);
  await checkedText(himalayas, "Updated on Himalayas");
  assert.equal(await page.$$('#vacancy-list [data-slot="card"]').then((cards) => cards.length), 1);
  await overflow();
  await snap("390-en-light-source-filter");
  console.log("PASS 390 EN: actual Source keyboard filter, stale/429/outage, unavailable vs closed, native page 2 remains unchanged");

  await page.setViewport({ width: 1440, height: 920, isMobile: false, hasTouch: false, deviceScaleFactor: 1 });
  await go("/vacancies");
  await checkedText(jobicy, "Published");
  await page.evaluate(() => { globalThis.__pilotOutcome = "unavailable"; globalThis.__pilotDelay = 700; });
  await open(jobicy);
  await checkedText(dialog, "Loading details");
  await close();
  await page.evaluate(() => { globalThis.__pilotOutcome = undefined; globalThis.__pilotDelay = 40; });
  await open(jobicy);
  await checkedText(dialog, "Full synthetic source text ends here.");
  await new Promise((resolve) => setTimeout(resolve, 760));
  assert.match(await page.$eval(dialog, (node) => node.innerText), /Full synthetic source text ends here/);
  assert.doesNotMatch(await page.$eval(dialog, (node) => node.innerText), /Couldn’t load/);
  await snap("1440-en-light-details");
  await overflow();
  console.log("PASS 1440 EN on: delayed old Details response ignored after close/reopen");
  assert.deepEqual(blocked, [], "No provider/API or mutation requests should be attempted.");
  assert.deepEqual(errors, []);
  console.log("PASS no browser errors, external or API requests; all DB services and external documents mocked");
} catch (error) {
  console.error(log);
  throw error;
} finally {
  await browser?.close();
  if (next && next.exitCode === null) {
    await new Promise((resolve) => {
      const deadline = setTimeout(resolve, 2500);
      next.once("exit", () => { clearTimeout(deadline); resolve(); });
      next.kill("SIGTERM");
    });
  }
  rmSync(work, { recursive: true, force: true });
}
