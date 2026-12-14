// Run against a local Next production build (next build, then next start) with:
// LANDING_TEST_ORIGIN=http://127.0.0.1:3020 LANDING_CHROMIUM_PATH=/usr/bin/chromium node --test tests/landing-localization.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import puppeteer from "puppeteer-core";

const configuredOrigin = process.env.LANDING_TEST_ORIGIN;
const browserPath = process.env.LANDING_CHROMIUM_PATH;
const canonical = "https://job-searches.vercel.app/";

function localOrigin() {
  const origin = new URL(configuredOrigin);
  assert.equal(origin.protocol, "http:");
  assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(origin.hostname), "Use a local Next instance.");
  return origin;
}

test("the landing response is English and declares only its real canonical URL", {
  skip: !configuredOrigin,
}, async () => {
  const origin = localOrigin();
  const response = await fetch(new URL("/?utm_source=fixture", origin), {
    signal: AbortSignal.timeout(60_000),
  });
  assert.equal(response.status, 200);

  const html = await response.text();
  const head = html.match(/<head>([\s\S]*?)<\/head>/i)?.[1] ?? "";
  assert.match(html, /<html\b[^>]*lang="en"/);
  assert.match(head, /<title>JobSearch \| IT and QA Job Search Workspace<\/title>/);
  assert.match(head, /<meta name="description" content="Find IT and QA vacancies/);
  assert.deepEqual(
    [...head.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map((match) => match[1]),
    [canonical],
  );
  assert.doesNotMatch(head, /\bhreflang=/i);

  const visibleDocument = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "");
  for (const english of ["Resume structure", "Comparison available", "Application sent", "Technical interview", "SQL trainer"]) {
    assert.ok(visibleDocument.includes(english), english);
  }
  assert.doesNotMatch(visibleDocument, /\p{Script=Cyrillic}/u);
});

test("the locale switch localizes demos, persists the preference, and preserves canonical metadata", {
  skip: !configuredOrigin,
}, async () => {
  const origin = localOrigin();
  assert.ok(browserPath, "Point LANDING_CHROMIUM_PATH at an installed Chromium.");
  const browser = await puppeteer.launch({
    executablePath: browserPath,
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 850 });
    await page.setRequestInterception(true);
    page.on("request", (request) => {
      const url = new URL(request.url());
      const localLandingAsset = url.origin === origin.origin && (
        url.pathname === "/" ||
        url.pathname.startsWith("/_next/") ||
        ["/jobsearch-mark.jpeg", "/favicon.ico"].includes(url.pathname)
      );
      void (localLandingAsset ? request.continue() : request.abort());
    });
    const unhandled = [];
    page.on("pageerror", (error) => unhandled.push(error.message));

    await page.goto(origin.href, { waitUntil: "networkidle0", timeout: 60_000 });
    await page.waitForFunction(() => document.documentElement.lang === "en" &&
      document.body.innerText.includes("Resume structure"));
    assert.deepEqual(await page.select("select", "uk"), ["uk"]);
    await page.waitForFunction(() => document.documentElement.lang === "uk" &&
      document.body.innerText.includes("Структура резюме"));

    assert.equal(await page.evaluate(() => localStorage.getItem("job-search-language")), "uk");
    const ua = await page.evaluate(() => document.body.innerText);
    for (const text of ["Структура резюме", "Відгук надіслано", "Тренажер SQL", "Віддалено", "Поширені запитання"]) {
      assert.ok(ua.includes(text), text);
    }
    assert.doesNotMatch(ua, /Resume structure|Application sent|SQL trainer|Remote · Automation/);
    assert.equal(await page.$eval('link[rel="canonical"]', (link) => link.href), canonical);
    assert.equal((await page.$$('link[hreflang]')).length, 0);

    await page.reload({ waitUntil: "networkidle0", timeout: 60_000 });
    await page.waitForFunction(() => document.documentElement.lang === "uk" &&
      document.body.innerText.includes("Відгук надіслано"));

    assert.deepEqual(await page.select("select", "en"), ["en"]);
    await page.waitForFunction(() => document.documentElement.lang === "en" &&
      document.body.innerText.includes("Application sent"));
    assert.doesNotMatch(await page.evaluate(() => document.body.innerText), /\p{Script=Cyrillic}/u);
    assert.equal(await page.evaluate(() => localStorage.getItem("job-search-language")), "en");
    assert.deepEqual(unhandled, []);
  } finally {
    await browser.close();
  }
});
