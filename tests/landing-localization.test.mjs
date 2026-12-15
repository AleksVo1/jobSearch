// Use a local Next production build only. No user accounts or live services.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import puppeteer from "puppeteer-core";

const configuredOrigin = process.env.LANDING_TEST_ORIGIN;
const browserPath = process.env.LANDING_CHROMIUM_PATH;
const canonical = "https://job-searches.vercel.app/";

function localOrigin() {
  const origin = new URL(configuredOrigin);
  assert.equal(origin.protocol, "http:");
  assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(origin.hostname), "Use a local Next instance.");
  assert.equal(origin.href, origin.origin + "/");
  return origin;
}

test("the English homepage has one real canonical and no review-only content", {
  skip: !configuredOrigin,
}, async () => {
  const origin = localOrigin();
  const response = await fetch(new URL("/?utm_source=fixture", origin), {
    signal: AbortSignal.timeout(60_000),
  });
  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control") ?? "", /private/);
  const html = await response.text();
  const head = html.match(/<head>([\s\S]*?)<\/head>/i)?.[1] ?? "";
  assert.match(html, /<html\b[^>]*lang="en"/);
  assert.match(head, /<title>JobSearch \| Job Search and Application Tracker<\/title>/);
  assert.match(head, /<meta name="description" content="Browse job listings/);
  assert.deepEqual(
    [...head.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map((match) => match[1]),
    [canonical],
  );
  assert.doesNotMatch(head, /\bhreflang=/i);
  assert.doesNotMatch(html, /\/preview\/landing|draft privacy policy|prototype includes|макет для погодження|draft terms of use/iu);
  const visible = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "");
  for (const english of ["Your job search,", "with fewer tabs", "Browse jobs", "Application tracker", "Career preparation", "Practice English", "Open SQL trainer", "Explore the user guide", "From job search to job offer"]) {
    assert.ok(visible.toLowerCase().includes(english.toLowerCase()), english);
  }
  assert.equal(visible.match(/<main\b/g)?.length, 1);
  assert.equal(visible.match(/<h1\b/g)?.length, 1);
  assert.equal(visible.match(/<article\b/g)?.length, 6);
  assert.doesNotMatch(visible, /\bQA\b|ISTQB|<video\b|autoplay/);
  assert.match(visible, /class="demo-time">0:42</);
  const footer = visible.slice(visible.indexOf("<footer"));
  assert.doesNotMatch(footer, /href="\/(?:vacancies|resume-builder|applications|hr-agent)"/);
  for (const href of ["/about", "/guide", "/faq", "/contact", "/terms", "/privacy"]) {
    assert.ok(footer.includes(`href="${href}"`), `footer missing ${href}`);
  }
});

test("serve only the approved video-only exports, seekable in both locales", {
  skip: !configuredOrigin,
}, async () => {
  const origin = localOrigin();
  for (const [locale, digest] of [
    ["uk", "7250d21901de1ba3d374c3260b95be1f00118ac65a6d1171a43394af0edd2273"],
    ["en", "727e3aef39e4df5297a00158f40eb385702e99a14b60223732c7d1d11e7aa1e7"],
  ]) {
    const file = new URL("/landing-v6/story-" + locale + ".mp4", origin);
    const response = await fetch(file);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("content-type"), "video/mp4");
    const clip = Buffer.from(await response.arrayBuffer());
    assert.equal(createHash("sha256").update(clip).digest("hex"), digest);
    const probe = await fetch(file, { headers: { Range: "bytes=0-1" } });
    assert.equal(probe.status, 206);
    assert.equal(probe.headers.get("content-range"), "bytes 0-1/" + clip.length);
    assert.deepEqual(Buffer.from(await probe.arrayBuffer()), clip.subarray(0, 2));
  }
});

test("both localizations, video, captions, fallback and public documents work in the browser", {
  skip: !configuredOrigin,
}, async () => {
  const origin = localOrigin();
  assert.ok(browserPath, "Point LANDING_CHROMIUM_PATH at an installed Chromium.");
  const browser = await puppeteer.launch({
    executablePath: browserPath,
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-background-networking", "--no-proxy-server"],
  });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 390, height: 850 });
    await page.setRequestInterception(true);
    const requests = [], unhandled = [], unexpected = [];
    page.on("request", request => {
      const url = new URL(request.url());
      if (url.protocol === "data:" && request.resourceType() === "image") return void request.continue().catch(() => {});
      const allowed = url.origin === origin.origin && (
        ["/", "/faq", "/about", "/guide", "/contact", "/terms", "/privacy", "/jobsearch-mark.jpeg", "/favicon.ico"].includes(url.pathname) ||
        url.pathname.startsWith("/_next/") || (url.pathname.startsWith("/landing-v6/") || url.pathname === "/landing-v5/OFL.txt")
      );
      if (allowed) requests.push(url.pathname);
      else unexpected.push(url.pathname);
      void (allowed ? request.continue() : request.abort()).catch(() => {});
    });
    page.on("pageerror", error => unhandled.push(error.message));
    const visible = async (selector, text) => page.waitForFunction((selector, text) => {
      const el = document.querySelector(selector);
      return el?.getBoundingClientRect().width > 0 && el.innerText.includes(text);
    }, { timeout: 10_000 }, selector, text);

    await page.setJavaScriptEnabled(false);
    await page.goto(origin.href, { waitUntil: "load" });
    assert.ok(await page.$eval("h1", el => el.getBoundingClientRect().width > 0));
    assert.equal(await page.$eval(".video-start", el => el.pathname), "/landing-v6/story-en.mp4");
    await page.setJavaScriptEnabled(true);
    await page.reload({ waitUntil: "networkidle0" });
    await visible("h1", "Your job search");
    assert.equal(requests.some(path => /\.(mp4|vtt)$/.test(path)), false);

    for (const lang of ["uk", "en"]) {
      const ua = lang === "uk";
      await page.click(".nav .lang");
      await visible("h1", ua ? "Пошук роботи" : "Your job search");
      await page.waitForFunction(lang => document.documentElement.lang === lang, {}, lang);
      assert.equal(await page.evaluate(() => localStorage.getItem("job-search-language")), lang);
      assert.equal(await page.$("video"), null);
      assert.deepEqual(await page.$$eval("#features article a", links => links.map(link => link.pathname)), [
        "/vacancies", "/resume-builder", "/resume", "/applications", "/hr-agent", "/english-learning", "/sql-trainer",
      ]);
      await visible("#features a[href='/guide']", ua ? "Відкрити гід" : "Explore the user guide");
      await visible(".service-english p", ua ? "2 000" : "2,000");
      assert.equal(await page.$$eval("#faq details", els => els.length), 8);
      assert.deepEqual(await page.$$eval("#faq .faq-jumps a", links => links.map(link => link.innerText)).then(labels => labels.slice(3, 7)), ua
        ? ["HR Agent", "Практика англійської", "Технічна практика", "Робочий простір і прогрес"]
        : ["HR Agent", "English practice", "Technical practice", "Workspace and progress"]);
      assert.equal(await page.$eval(".video-start", el => el.pathname), "/landing-v6/story-" + lang + ".mp4");
      assert.equal(await page.$$eval("[data-public-video-story] li", els => els.length), 8);
      assert.equal(await page.$(".video-languages, .demo-transcript, .video-disclosure"), null);
      assert.doesNotMatch(await page.$eval("#workflow", el => el.innerText), /What the video shows|Fictional data|sample no live AI|Дії у відео/iu);
      assert.equal(await page.$eval("link[rel=canonical]", el => el.href), canonical);
      assert.equal((await page.$$("link[hreflang]")).length, 0);
      assert.doesNotMatch(await page.evaluate(() => document.body.innerText), ua ? /Application tracker|Your job search/ : /Стрічка вакансій|Пошук роботи/);
      if (ua) {
        await page.reload({ waitUntil: "networkidle0" });
        await visible("h1", "Пошук роботи");
      }
      await page.click(".video-start");
      await page.waitForFunction(lang => {
        const player = document.querySelector("video");
        return player?.currentTime > 0 && player.textTracks[0].language === lang &&
          player.textTracks[0].cues?.length === 8 && player.textTracks[0].mode === "showing";
      }, { timeout: 12_000 }, lang);
      assert.ok(await page.$eval("video", el => el.playsInline && el.controls && !el.autoplay && Math.abs(el.duration - 42) < 0.1));
    }

    await page.click("footer a[href='/about']");
    await visible("h1", "About Us");
    await page.click(".nav .lang");
    await visible("h1", "Про нас");
    await page.click("footer a[href='/faq']");
    await visible("h1", "Поширені запитання");
    assert.equal(await page.$$eval(".faq-grid details", els => els.length), 24);
    await page.click(".faq-grid summary");
    await visible(".faq-grid details[open] p", "Стрічка");
    await page.click("footer a[href='/guide']");
    await visible("h1", "Як працює JobSearch");
    await page.click("footer a[href='/contact']");
    await visible("h1", "Зв’язатися з нами");
    await page.click("footer a[href='/terms']");
    await visible("h1", "Умови користування");
    await page.click("footer a[href='/privacy']");
    await visible("h1", "Політика конфіденційності");
    assert.deepEqual(unhandled, []);
    assert.deepEqual(unexpected, []);
  } finally { await browser.close(); }
});
