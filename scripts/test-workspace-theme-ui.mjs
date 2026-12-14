import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import puppeteer from "puppeteer-core";

const target = new URL(process.argv[2] || "http://127.0.0.1:31326/hr-agent");
assert(["127.0.0.1", "localhost"].includes(target.hostname), "Use a local app with fixture data.");
const executablePath = process.env.BROWSER_EXECUTABLE_PATH || ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/chromium", "/usr/bin/google-chrome"].find(existsSync);
assert(executablePath, "Set BROWSER_EXECUTABLE_PATH.");
const browser = await puppeteer.launch({ executablePath, headless: true, args: ["--no-sandbox"] });
const appearance = 'button[aria-label="Appearance"]';
const themeSelect = 'select[data-slot="native-select"][id]';
const languageSelect = 'header select[data-slot="native-select"]';
const context = {
  ai: { configured: false, model: null }, resume: null, vacancies: [], builderResumes: [],
  appliedVacancyIds: [], warnings: [], applications: { total: 0, noResponse: 0, replied: 0, rejected: 0, offers: 0, responseRate: null, recommendations: [] },
};

async function attachFixture(page, { noClient = false } = {}) {
  await page.setRequestInterception(true);
  page.on("request", request => {
    const url = new URL(request.url());
    if (url.origin !== target.origin) return void request.abort();
    if (noClient && url.pathname.startsWith("/_next/") && url.pathname.endsWith(".js")) return void request.abort();
    if (url.pathname.startsWith("/api/")) {
      const body = url.pathname === "/api/hr-agent" ? context : url.pathname === "/api/hr-agent/cases" ? { cases: [] } : {};
      return void request.respond({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
    }
    void request.continue();
  });
}

async function waitTheme(page, dark) {
  await page.waitForFunction(dark => document.documentElement.classList.contains("dark") === dark &&
     getComputedStyle(document.documentElement).colorScheme === (dark ? "dark" : "light"), {}, dark);
}

async function verifyInset(page, selector) {
  const measurement = await page.$eval(selector, select => {
    const icon = select.parentElement.querySelector('[data-slot="native-select-chevron"]');
    const a = select.getBoundingClientRect();
    const b = icon.getBoundingClientRect();
    const s = getComputedStyle(select);
    return { inset: a.right - b.right, padding: parseFloat(s.paddingInlineEnd), iconWidth: b.width, appearance: s.appearance };
  });
  assert.equal(measurement.appearance, "none");
  assert.equal(measurement.inset, 14);
  assert.equal(measurement.iconWidth, 16);
  assert.equal(measurement.padding, 43);
  assert(measurement.padding >= measurement.inset + measurement.iconWidth + 4, "Text and chevron must not overlap");
  return measurement.inset;
}

try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await attachFixture(page);
  await page.setViewport({ width: 1440, height: 900 });
  await page.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
  await page.goto(target.href, { waitUntil: "networkidle0" });
  await waitTheme(page, false);
  await page.locator(appearance).click();
  await page.waitForSelector(themeSelect, { visible: true });
  const desktopThemeInset = await verifyInset(page, themeSelect);
  const desktopLanguageInset = await verifyInset(page, languageSelect);
  await page.select(themeSelect, "dark");
  await waitTheme(page, true);
  assert.equal(await page.evaluate(() => localStorage.getItem("job-search-theme")), "dark");
  await page.reload({ waitUntil: "networkidle0" });
  await waitTheme(page, true);

  await page.locator(appearance).click();
  await page.select(themeSelect, "light");
  await page.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "dark" }]);
  await waitTheme(page, false);
  await page.select(themeSelect, "system");
  await waitTheme(page, true);
  await page.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
  await waitTheme(page, false);
  await page.keyboard.press("Escape");

  await page.setViewport({ width: 390, height: 844 });
  await page.locator('header [data-slot="sidebar-trigger"]').click();
  await page.locator(appearance).click();
  await page.waitForSelector(themeSelect, { visible: true });
  const mobileThemeInset = await verifyInset(page, themeSelect);
  const mobileLanguageInset = await verifyInset(page, languageSelect);
  await page.select(themeSelect, "dark");
  await waitTheme(page, true);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  await page.setViewport({ width: 320, height: 720 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  // No page errors in the tested Workspace. The public route is checked below
  // before hydration without mixing existing public-content diagnostics.
  assert.deepEqual(errors, []);

  const boot = await browser.newPage();
  await attachFixture(boot, { noClient: true });
  await boot.evaluateOnNewDocument(() => { localStorage.setItem("job-search-theme", "dark"); });
  await boot.goto(target.href, { waitUntil: "domcontentloaded" });
  await waitTheme(boot, true);
  await boot.goto(new URL("/", target).href, { waitUntil: "domcontentloaded" });
  await waitTheme(boot, false);
  console.log(`Theme UI PASS: explicit, system, reload, root page unchanged, pre-hydration. Chevron inset desktop ${desktopThemeInset}/${desktopLanguageInset}px; mobile ${mobileThemeInset}/${mobileLanguageInset}px.`);
} finally {
  await browser.close();
}
