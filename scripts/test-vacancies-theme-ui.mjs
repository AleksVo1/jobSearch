import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const repo = fileURLToPath(new URL("../", import.meta.url));
const evidenceDir = process.env.VACANCIES_EVIDENCE_DIR ? resolve(process.env.VACANCIES_EVIDENCE_DIR) : null;
const performanceOnly = process.argv.includes("--performance-only");
const serveOnly = process.argv.includes("--serve");
const requestedPort = Number(process.env.VACANCIES_FIXTURE_PORT || 0);
assert(Number.isInteger(requestedPort) && requestedPort >= 0 && requestedPort <= 65535, "Invalid fixture port.");
const externalFixture = process.env.VACANCIES_FIXTURE_URL ? new URL(process.env.VACANCIES_FIXTURE_URL) : null;
if (externalFixture) assert(externalFixture.protocol === "http:" && externalFixture.hostname === "127.0.0.1", "Fixtures must stay on 127.0.0.1.");
const browserPath = process.env.BROWSER_EXECUTABLE_PATH ||
  ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/chromium", "/usr/bin/google-chrome"].find(existsSync);
if (!performanceOnly && !serveOnly) assert(browserPath, "Set BROWSER_EXECUTABLE_PATH before running this test.");
if (evidenceDir) mkdirSync(evidenceDir, { recursive: true });

const sandbox = mkdtempSync(join(tmpdir(), "vacancies-theme-fixture-"));
let next;
let browser;

const fixture = `
import { headers } from "next/headers";
const publishedAt = new Date("2026-12-09T10:00:00Z");
const roles = [
  ["fixture-a", "Manual QA Engineer", "Fixture Studio", "djinni", "manual", "middle", "remote"],
  ["fixture-b", "Automation QA Engineer", "Fixture Tech", "dou", "automation", "senior", "hybrid"],
  ["fixture-c", "Координатор тестування мобільних застосунків", "Команда тестових даних", "robota", "mixed", "middle", "remote"],
  ["fixture-d", "FixtureRoleWithAnUnbrokenArtificialNameForSmallScreens", "FixtureCompanyWithAnUnbrokenArtificialNameForSmallScreens", "djinni", "unknown", "unknown", "office"],
].map(([id, title, companyName, source, qaType, experienceLevel, workFormat], index) => ({
  id, title, companyName, source, qaType, experienceLevel, workFormat,
  locationNormalized: index === 2 ? null : "Kyiv (test data)",
  vacancyUrl: "https://example.invalid/" + id, publishedAt, discoveredAt: publishedAt, updatedAt: publishedAt,
  salaryMin: index ? null : 1000, salaryMax: index ? null : 1300, salaryCurrency: "USD", rawSalary: null,
  isNew: index === 0, isRelevant: true,
  description: index === 3 ? "UnbrokenFixtureDescriptionOnlyForVerifyingWrappingOnNarrowScreens".repeat(3) :
    "SYNTHETIC: Verify the vacancy feed without reading a database or calling any external service.",
}));
export async function listVacancySummaries(params: { search?: string; source?: string; sort?: string; limit?: number; offset?: number }) {
  if ((await headers()).get("x-vacancies-fixture-state") === "empty") return [];
  const search = params.search?.trim().toLowerCase();
  const candidates = search === "fixture-paginated" ? Array.from({ length: 11 }, (_, index) => ({
    ...roles[0], id: "paging-fixture-" + index, title: "Fixture-paginated Test Role " + index,
  })) : roles;
  const filtered = candidates.filter(role =>
    (!params.source || params.source === "all" || params.source === role.source) &&
    (!search || (role.title + role.companyName).toLowerCase().includes(search)));
  if (params.sort === "oldest") filtered.reverse();
  return filtered.slice(params.offset ?? 0, (params.offset ?? 0) + (params.limit ?? 10));
}
export async function getVacancyStats() { return { relevant: roles.length }; }
export async function getVacancyFacetCounts() {
  const pairs = (...values: string[]) => values.map(value => ({ value, count: roles.filter(role => Object.values(role).includes(value)).length }));
  return { sources: pairs("djinni", "dou", "robota"), qaTypes: pairs("manual", "automation", "mixed"), workFormats: pairs("remote", "hybrid", "office") };
}
export async function listAppliedVacancyIds() { return ["fixture-a"]; }
export async function listHiddenVacancyIds() { return []; }
export async function listApplicationsByVacancyIds(ids: string[]) {
  return new Map(ids.includes("fixture-a") ? [["fixture-a", {
    vacancyId: "fixture-a", applicationDate: publishedAt, responseStatus: "no_response" as const, responseDate: null, notes: null,
  }]] : []);
}
export async function listCachedResumeMatchesForVacancies(_visible: unknown[]) {
  return new Map(roles.map((role, i) => [role.id, { matchPercentage: [96, 78, 57, 35][i] }]));
}
export async function findRelatedVacancyStatuses(_visible: unknown[], _applied: string[], _hidden: string[]) {
  return new Map([["fixture-a", { applied: true, hidden: true }]]);
}
`;

async function getOrigin() {
  if (externalFixture) return externalFixture.origin;
  const reserve = createServer();
  await new Promise((ready, fail) => {
    reserve.once("error", fail);
    reserve.listen(requestedPort, "127.0.0.1", ready);
  });
  const { port } = reserve.address();
  await new Promise(done => reserve.close(done));

  for (const name of ["src", "public", "package.json", "tsconfig.json", "next.config.ts", "next-env.d.ts", "postcss.config.mjs", "components.json"]) {
    if (existsSync(join(repo, name))) cpSync(join(repo, name), join(sandbox, name), { recursive: true });
  }
  symlinkSync(join(repo, "node_modules"), join(sandbox, "node_modules"), "dir");
  const pagePath = join(sandbox, "src/app/vacancies/page.tsx");
  const original = readFileSync(pagePath, "utf8");
  const sourceImports = /^import\s+\{([\s\w,]+)\}\s+from\s+"@\/server\/services\/(?:vacancy-query-service|resume-match-service|vacancy-duplicate-status|application-service|vacancy-library-service)";$/gm;
  assert.equal([...original.matchAll(sourceImports)].length, 5, "Fixture must replace all five server service imports.");
  writeFileSync(pagePath, original.replace(sourceImports, 'import {$1} from "./_theme-ui-fixture";'));
  writeFileSync(join(sandbox, "src/app/vacancies/_theme-ui-fixture.ts"), fixture);
  let log = "";
  next = spawn(process.execPath, [join(repo, "node_modules/next/dist/bin/next"), "dev", "--webpack", "--hostname", "127.0.0.1", "--port", String(port)], {
    cwd: sandbox,
    env: { HOME: process.env.HOME, PATH: process.env.PATH, NEXT_TELEMETRY_DISABLED: "1" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  for (const stream of [next.stdout, next.stderr]) stream.on("data", chunk => { log = (log + chunk).slice(-8000); });
  const origin = `http://127.0.0.1:${port}`;
  try {
    for (let tries = 0; tries < 100; tries++) {
      if (next.exitCode !== null) throw new Error(`Next exited: ${next.exitCode}`);
      let response;
      try { response = await fetch(`${origin}/vacancies`, { signal: AbortSignal.timeout(60000) }); } catch {}
      if (response) {
        assert.equal(response.status, 200);
        assert.match(await response.text(), /Manual QA Engineer/);
        return origin;
      }
      await new Promise(done => setTimeout(done, 250));
    }
    throw new Error("Local fixture did not start.");
  } catch (error) {
    console.error(log);
    throw error;
  }
}

async function timedRequests(origin) {
  const timings = [];
  const sizes = [];
  for (let n = 0; n < 6; n++) {
    const start = performance.now();
    const response = await fetch(`${origin}/vacancies`);
    const html = await response.text();
    assert.equal(response.status, 200);
    assert.match(html, /Manual QA Engineer/);
    if (n) {
      timings.push(Math.round(performance.now() - start));
      sizes.push(Buffer.byteLength(html));
    }
  }
  timings.sort((a, b) => a - b);
  console.log(JSON.stringify({ sample: "5 warm local Next dev SSR requests (fixture; not production)", medianMs: timings[2], maxMs: timings[4], htmlBytes: sizes }));
}

const searchBox = 'details input[name="search"]';
const menuTrigger = 'details button[aria-haspopup="listbox"]';
const fixtureCards = '#vacancy-list [data-slot="card"]';
const expectedCopy = {
  en: { filters: "Filters", title: "Relevant Vacancies", search: "Search by title or company", notFound: "No vacancies match these filters", emptyFeed: "No vacancies in your feed yet", emptyPage: "No vacancies on this page", error: "Couldn’t confirm the change. Refresh the list before trying again.", hide: "Hide" },
  uk: { filters: "Фільтри", title: "Релевантні вакансії", search: "Пошук за назвою або компанією", notFound: "За цими фільтрами вакансій немає", emptyFeed: "У стрічці ще немає вакансій", emptyPage: "На цій сторінці немає вакансій", error: "Не вдалося підтвердити зміну. Оновіть список перед повторною спробою.", hide: "Приховати" },
};
const sleep = ms => new Promise(done => setTimeout(done, ms));

async function snapshot(page, name) {
  if (evidenceDir) await page.screenshot({ path: join(evidenceDir, name + ".png"), fullPage: true });
}
async function attach(page, origin) {
  let hides = 0;
  await page.setRequestInterception(true);
  page.on("request", request => {
    const url = new URL(request.url());
    if (url.origin !== origin && url.href !== "about:blank") return void request.abort();
    if (url.pathname === "/api/vacancies/visibility") {
      assert.equal(request.method(), "POST");
      assert.equal(JSON.parse(request.postData()).vacancyId, "fixture-a");
      hides++;
      if (hides === 1) return void request.respond({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "OPAQUE_FIXTURE_REPLY" }) });
      if (hides === 2) return void request.respond({ status: 200, contentType: "text/html", body: "OPAQUE_FIXTURE_PARSE_FAILURE" });
      return void request.abort("failed");
    }
    if (url.pathname.startsWith("/api/")) return void request.abort();
    void request.continue();
  });
  return { count: () => hides, reset: () => { hides = 0; } };
}
async function waitText(page, selector, text) {
  try {
    await page.waitForFunction((selector, text) => document.querySelector(selector)?.textContent.includes(text), {}, selector, text);
  } catch (error) {
    const state = await page.evaluate(selector => ({
      url: location.href,
      lang: document.documentElement.lang,
      theme: getComputedStyle(document.documentElement).colorScheme,
      rendered: document.querySelector(selector)?.textContent.slice(0, 300),
      savedLanguage: localStorage.getItem("job-search-language"),
    }), selector);
    console.error({ selector, expected: text, ...state });
    throw error;
  }
}
async function assertColorToken(page, selector, token, property = "backgroundColor") {
  const result = await page.$eval(selector, (el, { token, property }) => {
    const sample = document.createElement("span");
    sample.style[property] = `var(--${token})`;
    (el.parentElement ?? document.body).append(sample);
    const colors = [getComputedStyle(el)[property], getComputedStyle(sample)[property]];
    sample.remove();
    return colors;
  }, { token, property });
  assert.equal(result[0], result[1], `${selector} must use ${token}, not a fixed color`);
}
async function contrast(page, selector) {
  return page.$eval(selector, el => {
    const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    const paint = style => { ctx.fillStyle = style; ctx.fillRect(0, 0, 1, 1); };
    const lum = bytes => [...bytes].slice(0, 3).map(x => x / 255).map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4).reduce((sum, x, i) => sum + x * [.2126, .7152, .0722][i], 0);
    const stack = [];
    for (let item = el; item; item = item.parentElement) stack.unshift(item);
    for (const item of stack) paint(getComputedStyle(item).backgroundColor);
    const bg = lum(ctx.getImageData(0, 0, 1, 1).data);
    paint(getComputedStyle(el).color);
    const fg = lum(ctx.getImageData(0, 0, 1, 1).data);
    return (Math.max(bg, fg) + .05) / (Math.min(bg, fg) + .05);
  });
}

async function runMatrix(origin) {
  browser = await puppeteer.launch({ executablePath: browserPath, headless: true, args: ["--no-sandbox", "--no-zygote", "--disable-dev-shm-usage", "--disable-gpu"] });
  const page = await browser.newPage();
  page.setDefaultTimeout(18000);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const hides = await attach(page, origin);
  let initScript;
  for (const width of [320, 390, 1440]) {
    for (const theme of ["light", "dark"]) {
      for (const language of ["en", "uk"]) {
        if (process.env.VACANCIES_MATRIX_FILTER && !`${width}-${theme}-${language}`.includes(process.env.VACANCIES_MATRIX_FILTER)) continue;
        if (initScript) await page.removeScriptToEvaluateOnNewDocument(initScript.identifier);
        await page.goto("about:blank");
        await page.setExtraHTTPHeaders({});
        errors.length = 0;
        hides.reset();
        await page.setViewport({ width, height: 900, deviceScaleFactor: 1, hasTouch: width < 500 });
        await page.emulateMediaFeatures([{ name: "prefers-color-scheme", value: theme === "dark" ? "light" : "dark" }]);
        initScript = await page.evaluateOnNewDocument((theme, language) => {
          localStorage.setItem("job-search-theme", theme);
          localStorage.setItem("job-search-language", language);
        }, theme, language);
        await page.goto(`${origin}/vacancies`, { waitUntil: "load" });
        const copy = expectedCopy[language];
        try {
          await page.waitForFunction((theme, language) => getComputedStyle(document.documentElement).colorScheme === theme && document.documentElement.lang === language, {}, theme, language);
        } catch (error) {
          console.error({ width, theme, language, errors, state: await page.evaluate(() => ({
            url: location.href, lang: document.documentElement.lang, scheme: getComputedStyle(document.documentElement).colorScheme,
            savedTheme: localStorage.getItem("job-search-theme"), savedLanguage: localStorage.getItem("job-search-language"),
            heading: document.querySelector("main h2")?.textContent,
          })) });
          throw error;
        }
        await waitText(page, "main h2", copy.title);
        await page.waitForFunction((searchBox, placeholder) => document.querySelector(searchBox)?.placeholder === placeholder, {}, searchBox, copy.search);
        await waitText(page, "details summary", copy.filters);
        await waitText(page, "aside [data-slot=card-title]", language === "uk" ? "Джерела" : "Sources");
        await waitText(page, "#vacancy-list [data-slot=card-title]", "Manual QA Engineer");
        assert.equal(await page.$$eval(fixtureCards, cards => cards.length), 4);
        await waitText(page, `${fixtureCards} [data-slot="badge"].bg-success:has(time)`, language === "uk" ? "Відгук" : "Applied");
        await assertColorToken(page, fixtureCards, "card");
        await assertColorToken(page, "main aside [data-slot=card]", "card");
        for (const [slot, token] of [["bg-success", "success"], ["bg-info", "info"], ["bg-warning", "warning"], ["bg-muted", "muted"]]) {
          const selector = `${fixtureCards} .${slot}`;
          await assertColorToken(page, selector, token);
          assert(await contrast(page, selector) >= 4.5, `${width} ${theme} ${language} ${token} text contrast`);
        }
        assert(await contrast(page, `${fixtureCards} [data-slot=card-content] p`) >= 4.5);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, "No horizontal document overflow before filters.");

        await page.$eval("details summary", el => el.focus());
        await page.keyboard.press("Enter");
        await page.waitForSelector(searchBox, { visible: true });
        await page.keyboard.press("Tab");
        assert.equal(await page.$eval(searchBox, el => el.matches(":focus-visible")), true, "Keyboard can reach the search box.");
        await assertColorToken(page, searchBox, "background");
        await page.keyboard.press("Tab");
        assert.equal(await page.$eval(menuTrigger, el => el.matches(":focus-visible") && getComputedStyle(el).outlineStyle !== "none"), true, "Custom filter focus is visible.");
        const triggerName = await page.$eval(menuTrigger, el => {
          const label = document.querySelector('label[for="' + el.id + '"]');
          if (!label || label.textContent !== el.getAttribute("aria-label")) return null;
          return [label.textContent, el.textContent.trim()].join(" ");
        });
        assert.equal(triggerName, language === "uk" ? "Напрям Усі" : "Type All");
        await page.keyboard.press("Enter");
        // Base UI portals its popup and can keep other, hidden lists mounted.
        await page.waitForFunction(selector => {
          const id = document.querySelector(selector)?.getAttribute("aria-controls");
          const list = id && document.getElementById(id);
          return list?.getAttribute("role") === "listbox" && list.offsetWidth > 0;
        }, { timeout: 7000 }, menuTrigger);
        const listId = await page.$eval(menuTrigger, el => el.getAttribute("aria-controls"));
        const listbox = '[role="listbox"][id=' + JSON.stringify(listId) + ']';
        const selected = listbox + ' [role="option"][aria-selected="true"]';
        await assertColorToken(page, selected, "primary");
        assert(await contrast(page, selected) >= 4.5);
        assert.deepEqual(await page.$$eval(listbox + ' [role="option"]', options => options.map(option => option.textContent.trim())), language === "uk"
          ? ["Усі", "Ручне тестування", "Автоматизація", "Ручне тестування й автоматизація", "Не вказано"]
          : ["All", "Manual", "Automation", "Manual + Automation", "Not specified"]);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, "No horizontal document overflow with menu.");
        await sleep(200);
        if ((width === 390 && language === "uk") || (width !== 390 && language === "en")) await snapshot(page, `feed-${width}-${theme}-${language}`);

        await page.waitForFunction(() => document.activeElement?.getAttribute("role") === "option");
        assert.equal(await page.$eval(selected, el => el.matches(":focus-visible") && getComputedStyle(el).outlineStyle !== "none"), true, "Opening the list focuses the selected option.");
        await page.keyboard.press("Escape");
        await page.waitForSelector(listbox, { hidden: true });
        assert.equal(await page.$eval(menuTrigger, el => el.matches(":focus-visible")), true, "Escape restores focus to the filter.");
        await page.keyboard.press("Enter");
        await page.waitForFunction(() => document.activeElement?.getAttribute("role") === "option");
        await page.keyboard.press("End");
        assert.equal(await page.evaluate(() => document.activeElement.nextElementSibling === null), true);
        await page.keyboard.press("Home");
        await page.keyboard.press("ArrowDown");
        assert.equal(await page.evaluate(() => document.activeElement.previousElementSibling.getAttribute("aria-selected")), "true");
        await page.keyboard.press("Enter");
        await page.waitForSelector(listbox, { hidden: true });
        await page.waitForFunction(selector => document.querySelector(selector)?.getAttribute("aria-expanded") === "false", {}, menuTrigger);
        assert.deepEqual(await page.$eval("details form", form => new FormData(form).getAll("qaType")), ["manual"], "Keyboard selects exactly one submitted filter value.");

        if (theme === "dark" && width !== 1440) {
          const hideSelector = `#vacancy-list button[aria-label="${copy.hide}"]`;
          for (let attempt = 1; attempt <= 3; attempt++) {
            await page.locator(hideSelector).click();
            await waitText(page, '#vacancy-list [role="alert"]', copy.error);
            assert.equal(hides.count(), attempt);
            assert.equal(await page.$$eval(fixtureCards, cards => cards.length), 4, "Failed optimistic hide restores the card.");
            assert.doesNotMatch(await page.$eval("#vacancy-list", el => el.textContent), /OPAQUE_FIXTURE_/);
            assert(await contrast(page, '#vacancy-list [role="alert"] span') >= 4.5, "Alert text remains readable.");
          }
          if (width === 390 && language === "uk") await snapshot(page, "error-390-dark-uk");
        }

        await page.goto(`${origin}/vacancies?search=fixture-missing`, { waitUntil: "load" });
        await waitText(page, "#vacancy-list", copy.notFound);
        await assertColorToken(page, fixtureCards, "card");
        assert.equal(await page.$eval("#vacancy-list a", el => el.getAttribute("href")), "/vacancies#vacancy-list");
        if (width === 320 && theme === "dark" && language === "en") await snapshot(page, "empty-320-dark-en");

        if (width === 390 && theme === "light" && language === "en") {
          await page.goto(`${origin}/vacancies?search=fixture-paginated`, { waitUntil: "load" });
          const next = 'nav[aria-label="Vacancy pages"] a:last-child';
          await page.waitForSelector(next);
          assert.match(await page.$eval(next, el => el.getAttribute("href")), /search=fixture-paginated.*page=2/);
          await page.locator(next).click();
          await waitText(page, "#vacancy-list", "Fixture-paginated Test Role 10");
        }

        if (width === 390) {
          await page.goto(`${origin}/vacancies?page=2&search=QA`, { waitUntil: "load" });
          await waitText(page, "#vacancy-list", copy.emptyPage);
          assert.match(await page.$eval("#vacancy-list a", el => el.getAttribute("href")), /search=QA.*page=1/);
          await page.setExtraHTTPHeaders({ "x-vacancies-fixture-state": "empty" });
          await page.goto(`${origin}/vacancies`, { waitUntil: "load" });
          await waitText(page, "#vacancy-list", copy.emptyFeed);
          assert.equal(await page.$eval("#vacancy-list a", el => el.getAttribute("href")), "/settings");
        }
        assert.deepEqual(errors, [], `${width} ${theme} ${language}: browser errors`);
        console.log(`PASS ${width}px ${theme} ${language}: surfaces, contrast, overflow, focus, menu, empty states`);
      }
    }
  }
  await page.close();
}

try {
  const origin = await getOrigin();
  if (serveOnly) {
    console.log(`VACANCIES_FIXTURE_READY ${origin}/vacancies`);
    await new Promise(done => {
      process.once("SIGINT", done);
      process.once("SIGTERM", done);
      next?.once("exit", done);
    });
  } else {
    await timedRequests(origin);
    if (!performanceOnly) await runMatrix(origin);
  }
} finally {
  if (browser) {
    await Promise.race([browser.close().catch(() => {}), sleep(5000)]);
    browser.process()?.kill();
  }
  if (next && next.exitCode === null) {
    await new Promise(done => {
      next.once("exit", done);
      next.kill();
      setTimeout(done, 3000).unref();
    });
  }
  rmSync(sandbox, { recursive: true, force: true });
}
