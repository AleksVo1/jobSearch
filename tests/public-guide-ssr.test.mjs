// Test actual layout visibility without JavaScript, not merely markup in a
// hidden streaming segment, against an isolated Next production build.
import assert from "node:assert/strict";
import test from "node:test";
import puppeteer from "puppeteer-core";

const configuredOrigin = process.env.LANDING_TEST_ORIGIN;
const browserPath = process.env.LANDING_CHROMIUM_PATH;
const canonical = "https://job-searches.vercel.app";

test("public landing, guide and FAQ are readable before any JavaScript runs", {
  skip: !configuredOrigin,
}, async () => {
  const origin = new URL(configuredOrigin);
  assert.equal(origin.protocol, "http:");
  assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(origin.hostname));
  assert.equal(origin.href, origin.origin + "/");
  assert.ok(browserPath, "Point LANDING_CHROMIUM_PATH at an installed Chromium.");
  const browser = await puppeteer.launch({
    executablePath: browserPath, headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-background-networking", "--no-proxy-server"],
  });
  try {
    for (const width of [390, 1440]) {
      const page = await browser.newPage();
      try {
        await page.setViewport({ width, height: 900 });
        await page.setJavaScriptEnabled(false);
        await page.setRequestInterception(true);
        page.on("request", (request) => {
          const url = new URL(request.url());
          const allowed = url.origin === origin.origin || url.protocol === "data:";
          void (allowed ? request.continue() : request.abort()).catch(() => {});
        });
        for (const [path, title, elementSelector, count] of [
          ["/guide", "How JobSearch Works", ".tool-link", 14],
          ["/?utm_source=fixture", "Your job search,", "#features article", 6],
          ["/", "Your job search,", "#faq details", 8],
          ["/faq", "Frequently Asked Questions", "#faq details", 24],
          ["/guide?utm_source=fixture", "How JobSearch Works", ".tool-link", 14],
        ]) {
          const response = await page.goto(new URL(path, origin).href, { waitUntil: "load" });
          assert.equal(response.status(), 200, path);
          const state = await page.evaluate(({ elementSelector, title }) => {
            const headings = [...document.querySelectorAll("main h1")];
            const isVisible = (element) => element.getClientRects().length > 0 && !element.closest("[hidden]");
            return {
              canonicalUrl: document.querySelector("link[rel=canonical]")?.href,
              headings: headings.length,
              reading: headings.filter(isVisible).some((h1) => h1.innerText.includes(title)) &&
                document.body.innerText.includes(title),
              loaded: !document.querySelector('[aria-label="Loading page"]'),
              visibleItems: [...document.querySelectorAll(elementSelector)].filter(isVisible).length,
            };
          }, { elementSelector, title });
          assert.deepEqual(state, {
            canonicalUrl: canonical + path.split("?")[0],
            headings: 1, reading: true, loaded: true, visibleItems: count,
          }, `${path} at ${width}px`);
        }
      } finally {
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }
});
