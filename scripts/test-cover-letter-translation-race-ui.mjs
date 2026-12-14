import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const repo = fileURLToPath(new URL("../", import.meta.url));
const evidence = process.env.COVER_RACE_EVIDENCE_DIR ? resolve(process.env.COVER_RACE_EVIDENCE_DIR) : null;
const browserPath = process.env.BROWSER_EXECUTABLE_PATH ||
  ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/chromium", "/usr/bin/google-chrome"].find(existsSync);
const sameLetterId = "f00d0000-0000-4000-8000-000000000002";
const originalBody = {
  A: { subject: "Synthetic English letter #1", content: "Original synthetic English letter #1." },
  B: { subject: "Synthetic English letter #2", content: "Regenerated synthetic English letter #2." },
};
const dialog = '[role="dialog"][data-slot="vacancy-analysis-dialog"]';
const translationPanel = dialog + " .bg-info";
const opaqueError = "OPAQUE_FIXTURE_ONLY";
const copy = {
  uk: {
    open: "Створити супровідний лист", generate: "Створити", regenerate: "Створити заново",
    translate: "Перекласти лист українською", translateAgain: "Перекласти лист заново",
    failedGenerate: "Не вдалося створити супровідний лист.", failedTranslate: "Не вдалося перекласти лист.",
  },
  en: {
    open: "Create cover letter", generate: "Generate", regenerate: "Regenerate",
    translate: "Translate cover letter to Ukrainian", translateAgain: "Translate cover letter again",
    failedGenerate: "Could not create the cover letter.", failedTranslate: "Could not translate the cover letter.",
  },
};
let fixtureProcess;

async function startFixture() {
  if (process.env.COVER_RACE_FIXTURE_URL) {
    const known = new URL(process.env.COVER_RACE_FIXTURE_URL);
    assert(known.protocol === "http:" && known.hostname === "127.0.0.1");
    return known;
  }
  return new Promise((ready, reject) => {
    let logs = "";
    const timer = setTimeout(() => reject(new Error(`Timed out starting the local vacancy fixture:\n${logs}`)), 75000);
    fixtureProcess = spawn(process.execPath, [join(repo, "scripts/test-vacancy-analysis-dialogs-ui.mjs"), "--serve"], {
      cwd: repo, env: { HOME: process.env.HOME, PATH: process.env.PATH }, stdio: ["ignore", "pipe", "pipe"],
    });
    const collect = chunk => {
      logs = (logs + chunk).slice(-8000);
      const match = logs.match(/VACANCY_ANALYSIS_FIXTURE_READY (http:\/\/127\.0\.0\.1:\d+\/vacancies\/[^\s]+)/);
      if (match) {
        clearTimeout(timer);
        ready(new URL(match[1]));
      }
    };
    fixtureProcess.stdout.on("data", collect);
    fixtureProcess.stderr.on("data", collect);
    fixtureProcess.once("error", error => { clearTimeout(timer); reject(error); });
    fixtureProcess.once("exit", code => { clearTimeout(timer); reject(new Error(`Fixture exited ${code}:\n${logs}`)); });
  });
}

function generated(version) {
  return {
    coverLetterId: sameLetterId,
    result: { language: "en", summary: "Synthetic", keyPoints: ["Synthetic"], ...originalBody[version] },
  };
}

function translated(subject, content) {
  return { result: { language: "uk", summary: "Синтетичні дані", translatedSubject: subject, translatedContent: content } };
}

function getDeferred() {
  let resolve;
  const wait = new Promise(done => { resolve = done; });
  return { wait, resolve };
}

async function awaitSeen(entry, item) {
  let timer;
  try {
    return await Promise.race([entry.seen.wait, new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(`Did not receive local synthetic request: ${item}`)), 6000);
    })]);
  } finally {
    clearTimeout(timer);
  }
}

async function preparePage(browser, target, language) {
  const page = await browser.newPage();
  const pending = new Map();
  const failures = [];
  page.setDefaultTimeout(12000);
  page.on("pageerror", error => failures.push(error.message));
  await page.setViewport({ width: language === "uk" ? 390 : 430, height: 850, deviceScaleFactor: 1, hasTouch: true });
  await page.evaluateOnNewDocument(language => {
    localStorage.setItem("job-search-theme", "dark");
    localStorage.setItem("job-search-language", language);
  }, language);
  await page.setRequestInterception(true);
  page.on("request", request => {
    const url = new URL(request.url());
    if (url.origin !== target.origin) return void request.abort();
    if (!url.pathname.startsWith("/api/")) return void request.continue();
    const expected = pending.get(url.pathname)?.shift();
    if (!expected || request.method() !== "POST") {
      failures.push(`Unexpected synthetic request: ${request.method()} ${url.pathname}`);
      return void request.abort();
    }
    expected.seen.resolve(JSON.parse(request.postData()));
    void expected.released.wait.then(() => request.respond({
      status: expected.status,
      contentType: "application/json",
      body: JSON.stringify(expected.payload),
    })).catch(error => failures.push(error.message));
  });
  await page.goto(target.href, { waitUntil: "load" });
  await page.waitForFunction(language => document.documentElement.lang === language, {}, language);

  function queue(kind, payload, { status = 200, held = false } = {}) {
    const path = "/api/ai/cover-letter" + (kind === "translate" ? "-translation" : "");
    const entry = { payload, status, path, seen: getDeferred(), released: getDeferred() };
    pending.set(path, [...(pending.get(path) ?? []), entry]);
    if (!held) entry.released.resolve();
    return entry;
  }

  async function click(label) {
    const handle = await page.waitForFunction(label => [...document.querySelectorAll("button")]
      .find(button => button.getAttribute("aria-label") === label ||
        button.textContent.trim().replace(/\s*↗\s*$/, "") === label), {}, label);
    const button = handle.asElement();
    assert(button);
    const disabled = await button.evaluate(el => el.disabled || el.getAttribute("aria-disabled") === "true");
    assert(!disabled, `Action unexpectedly disabled: ${label}`);
    await button.click();
  }

  async function display(selector, value) {
    await page.waitForFunction((selector, value) => document.querySelector(selector)?.innerText.includes(value), {}, selector, value);
  }

  async function release(entry) {
    const wireResponse = page.waitForResponse(response => new URL(response.url()).pathname === entry.path && response.status() === entry.status);
    entry.released.resolve();
    await (await wireResponse).text();
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  }

  async function shot(name) {
    if (evidence) await page.screenshot({ path: join(evidence, `${language}-${name}.png`) });
  }

  async function assertAbsent(selector, text, label) {
    const neverVisible = await page.evaluate(async (selector, text) => {
      const until = performance.now() + 350;
      do {
        if (document.querySelector(selector)?.innerText.includes(text)) return false;
        await new Promise(done => requestAnimationFrame(done));
      } while (performance.now() < until);
      return true;
    }, selector, text);
    assert(neverVisible, label);
  }

  return { page, queue, click, display, release, shot, assertAbsent, failures };
}

async function run(browser, target, language, scenario) {
  const ctx = await preparePage(browser, target, language);
  const l = copy[language];
  const firstTranslation = "Синтетичний переклад першого листа.";
  const staleText = "Старий переклад першого листа, затриманий фікстурою.";
  const newText = "Переклад саме другого оригіналу.";
  try {
    await ctx.click(l.open);
    await ctx.page.waitForSelector(dialog, { visible: true });

    const initial = ctx.queue("generate", generated("A"));
    await ctx.click(l.generate);
    assert.equal((await awaitSeen(initial, "generate A")).force, false);
    await ctx.display(dialog, originalBody.A.subject);

    const initialTranslation = ctx.queue("translate", translated("Переклад №1", firstTranslation));
    await ctx.click(l.translate);
    assert.deepEqual(await awaitSeen(initialTranslation, "translate A"), originalBody.A);
    await ctx.display(translationPanel, firstTranslation);

    const stale = ctx.queue("translate", scenario === "late-error" ? { error: opaqueError } : translated("Заголовок перекладу", staleText), {
      held: true,
      status: scenario === "late-error" ? 503 : 200,
    });
    await ctx.click(l.translateAgain);
    assert.deepEqual(await awaitSeen(stale, "repeat A"), originalBody.A);

    const secondFailed = scenario === "regenerate-failed";
    const second = ctx.queue("generate", secondFailed ? { error: opaqueError } : generated("B"), { status: secondFailed ? 503 : 200 });
    await ctx.click(l.regenerate);
    assert.equal((await awaitSeen(second, "regenerate B")).force, true);

    if (secondFailed) {
      await ctx.display(dialog + ' [role="alert"]', l.failedGenerate);
      await ctx.display(dialog, originalBody.A.subject);
      await ctx.display(translationPanel, firstTranslation);
      await ctx.release(stale);
      await ctx.display(translationPanel, staleText);
      const retry = ctx.queue("translate", translated("Актуальний переклад №1", "Повторний переклад того самого оригіналу."));
      await ctx.click(l.translateAgain);
      assert.deepEqual(await awaitSeen(retry, "retry original A"), originalBody.A);
      await ctx.display(translationPanel, "Повторний переклад того самого оригіналу.");
    } else {
      await ctx.display(dialog, originalBody.B.subject);
      await ctx.assertAbsent(translationPanel, firstTranslation, "A's recorded translation carried over immediately to B.");

      if (scenario === "late-success") {
        await ctx.release(stale);
        await ctx.assertAbsent(translationPanel, staleText, "Stale translation A rendered under regenerated original B.");
        const current = ctx.queue("translate", translated("Переклад №2", newText));
        await ctx.click(l.translate);
        assert.deepEqual(await awaitSeen(current, "translate B after A"), originalBody.B);
        await ctx.display(translationPanel, newText);
      } else {
        const current = ctx.queue("translate", translated("Переклад №2", newText), { held: scenario === "late-error" });
        await ctx.click(l.translate);
        assert.deepEqual(await awaitSeen(current, "translate B while A still running"), originalBody.B);
        if (scenario === "newer-wins") await ctx.display(translationPanel, newText);
        await ctx.release(stale);
        if (scenario === "late-error") {
          await ctx.assertAbsent(dialog + ' [role="alert"]', l.failedTranslate, "Late error A appeared under B.");
          assert(await ctx.page.$(dialog + ' button[aria-busy="true"]'), "Settling A ended the pending state of B.");
          await ctx.release(current);
        }
        await ctx.display(translationPanel, newText);
        await ctx.assertAbsent(translationPanel, staleText, "Late success A replaced the translation for B.");
      }
    }
    assert.deepEqual(ctx.failures, []);
    if (evidence && ["late-success", "regenerate-failed"].includes(scenario)) await ctx.shot(scenario);
    console.log(JSON.stringify({ language, scenario, status: "PASS" }));
  } catch (error) {
    if (evidence) await ctx.shot(scenario + "-failed");
    console.error(JSON.stringify({ language, scenario, status: "FAIL", message: error.message }));
    throw error;
  } finally {
    await ctx.page.close();
  }
}

try {
  assert(browserPath, "Set BROWSER_EXECUTABLE_PATH.");
  if (evidence) mkdirSync(evidence, { recursive: true });
  const target = await startFixture();
  const languages = process.env.COVER_RACE_LANGUAGE ? [process.env.COVER_RACE_LANGUAGE] : ["uk", "en"];
  const scenarios = process.env.COVER_RACE_SCENARIO ? [process.env.COVER_RACE_SCENARIO] : ["late-success", "newer-wins", "late-error", "regenerate-failed"];
  let failed = 0;
  for (const language of languages) for (const scenario of scenarios) {
    const browser = await puppeteer.launch({ executablePath: browserPath, headless: true, args: ["--no-sandbox", "--no-zygote", "--disable-dev-shm-usage", "--disable-gpu"] });
    try {
      await run(browser, target, language, scenario);
    } catch {
      failed++;
    } finally {
      await Promise.race([browser.close().catch(() => {}), new Promise(done => setTimeout(done, 2500).unref())]);
      browser.process()?.kill();
    }
  }
  assert.equal(failed, 0, `${failed} race scenarios failed`);
} finally {
  if (fixtureProcess && fixtureProcess.exitCode === null) {
    await new Promise(done => {
      fixtureProcess.once("exit", done);
      fixtureProcess.kill();
      setTimeout(done, 3000).unref();
    });
  }
}
