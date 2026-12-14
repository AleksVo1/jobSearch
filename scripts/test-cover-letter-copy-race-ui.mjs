import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const repo = fileURLToPath(new URL("../", import.meta.url));
const evidence = process.env.COPY_RACE_EVIDENCE_DIR ? resolve(process.env.COPY_RACE_EVIDENCE_DIR) : null;
const executablePath = process.env.BROWSER_EXECUTABLE_PATH ||
  ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/chromium", "/usr/bin/google-chrome"].find(existsSync);
const dialog = '[role="dialog"][data-slot="vacancy-analysis-dialog"]';
const idA = "f00d0000-0000-4000-8000-000000000002";
const idB = "f00d0000-0000-4000-8000-000000000003";
const opaque = "OPAQUE_COPY_FIXTURE_ONLY";
const copy = {
  uk: {
    open: "Створити супровідний лист", generate: "Створити", regenerate: "Створити заново", copy: "Копіювати оригінал",
    copied: "Оригінал скопійовано", logError: "Оригінал скопійовано, але не вдалося зафіксувати цю дію.",
    clipboardError: "Не вдалося скопіювати оригінал.", generationError: "Не вдалося створити супровідний лист.",
  },
  en: {
    open: "Create cover letter", generate: "Generate", regenerate: "Regenerate", copy: "Copy original",
    copied: "Original copied", logError: "Original copied, but the app could not record it.",
    clipboardError: "Could not copy the original.", generationError: "Could not create the cover letter.",
  },
};
const letter = {
  A: { language: "en", subject: "Synthetic English letter #1", content: "Original synthetic English letter #1.", summary: "Fixture only", keyPoints: ["Example"] },
  B: { language: "en", subject: "Synthetic English letter #2", content: "Regenerated synthetic English letter #2.", summary: "Fixture only", keyPoints: ["Example"] },
};
const endpoints = { generation: "/api/ai/cover-letter", recording: "/api/ai/cover-letter/copy" };
let child;

function deferred() {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
}

async function fixture() {
  if (process.env.COPY_RACE_FIXTURE_URL) {
    const url = new URL(process.env.COPY_RACE_FIXTURE_URL);
    assert(url.protocol === "http:" && url.hostname === "127.0.0.1" && url.pathname.startsWith("/vacancies/"));
    return url;
  }
  return new Promise((yes, no) => {
    let log = "";
    const timeout = setTimeout(() => no(new Error(`Local fixture did not start:\n${log}`)), 75000);
    child = spawn(process.execPath, [join(repo, "scripts/serve-cover-letter-copy-fixture.mjs")], {
      cwd: repo,
      env: {
        HOME: process.env.HOME, PATH: process.env.PATH,
        ...(process.env.COPY_RACE_FIXTURE_CHECKOUT ? { COPY_RACE_FIXTURE_CHECKOUT: process.env.COPY_RACE_FIXTURE_CHECKOUT } : {}),
      },
      stdio: ["ignore", "pipe", "pipe"],
    });
    const output = chunk => {
      log = (log + chunk).slice(-8000);
      const ready = log.match(/VACANCY_ANALYSIS_FIXTURE_READY (http:\/\/127\.0\.0\.1:\d+\/vacancies\/[^\s]+)/);
      if (ready) { clearTimeout(timeout); yes(new URL(ready[1])); }
    };
    child.stdout.on("data", output);
    child.stderr.on("data", output);
    child.once("error", error => { clearTimeout(timeout); no(error); });
    child.once("exit", code => { clearTimeout(timeout); no(new Error(`Local fixture exited ${code}:\n${log}`)); });
  });
}

async function waitRequest(item) {
  let timeout;
  try {
    return await Promise.race([item.arrived.promise, new Promise((_, reject) => {
      timeout = setTimeout(() => reject(new Error(`No synthetic POST to ${item.endpoint}`)), 7000);
    })]);
  } finally { clearTimeout(timeout); }
}

async function prepare(browser, url, language) {
  const page = await browser.newPage();
  page.setDefaultTimeout(13000);
  const pending = new Map();
  const calls = [];
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.setViewport({ width: language === "uk" ? 390 : 430, height: 850, hasTouch: true });
  await page.evaluateOnNewDocument(language => {
    localStorage.setItem("job-search-language", language);
    localStorage.setItem("job-search-theme", "dark");
    window.fixtureCopyPlan = [];
    window.fixtureClipboard = null;
    window.fixtureClipboardAttempts = [];
    Object.defineProperty(navigator, "clipboard", { value: {
      async writeText(text) {
        window.fixtureClipboardAttempts.push(text);
        const next = window.fixtureCopyPlan.shift() ?? "success";
        if (next === "reject") throw new Error("OPAQUE_NATIVE_COPY_FIXTURE");
        if (next === "held") {
          await new Promise((resolve, reject) => { window.fixtureReleaseNativeCopy = { resolve, reject }; });
        }
        window.fixtureClipboard = text;
      },
    } });
  }, language);
  await page.setRequestInterception(true);
  page.on("request", request => {
    const resource = new URL(request.url());
    if (resource.origin !== url.origin) return void request.abort();
    if (!resource.pathname.startsWith("/api/")) return void request.continue();
    const entry = pending.get(resource.pathname)?.shift();
    if (!entry || request.method() !== "POST") {
      errors.push(`Unexpected API request: ${request.method()} ${resource.pathname}`);
      return void request.abort();
    }
    const data = JSON.parse(request.postData());
    calls.push({ path: resource.pathname, data });
    entry.arrived.resolve(data);
    void entry.allowed.promise.then(() => request.respond({
      status: entry.status,
      contentType: "application/json",
      body: JSON.stringify(entry.response),
    })).catch(error => errors.push(error.message));
  });
  await page.goto(url.href, { waitUntil: "load" });
  await page.waitForFunction(language => document.documentElement.lang === language, {}, language);

  function enqueue(kind, response, { held = false, status = 200 } = {}) {
    const endpoint = endpoints[kind];
    const entry = { endpoint, response, status, arrived: deferred(), allowed: deferred() };
    pending.set(endpoint, [...(pending.get(endpoint) ?? []), entry]);
    if (!held) entry.allowed.resolve();
    return entry;
  }
  async function button(label, first = false) {
    const result = await page.waitForFunction((selector, label) => [...document.querySelectorAll(selector)]
      .find(element => element.textContent.trim().replace(/\s*↗\s*$/, "") === label), {}, first ? "button" : dialog + " button", label);
    return result.asElement();
  }
  async function click(label, first = false) {
    const element = await button(label, first);
    assert(!await element.evaluate(element => element.disabled), `Disabled action: ${label}`);
    await element.click();
  }
  async function show(selector, expectedText) {
    await page.waitForFunction((selector, expectedText) => document.querySelector(selector)?.innerText.includes(expectedText), {}, selector, expectedText);
  }
  async function response(data) {
    const arrived = page.waitForResponse(r => new URL(r.url()).pathname === data.endpoint && r.status() === data.status);
    data.allowed.resolve();
    await (await arrived).text();
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  }
  async function shot(name) {
    if (evidence) await page.screenshot({ path: join(evidence, `${language}-${name}.png`) });
  }
  async function idleCopy(label) {
    const element = await button(label);
    assert(await element.evaluate(e => !e.disabled && e.getAttribute("aria-busy") !== "true"), "The active original is incorrectly pending.");
  }
  async function refute(text) {
    assert(!await page.$eval(dialog, (el, text) => el.innerText.includes(text), text), `Stale UI text: ${text}`);
  }
  return { page, calls, errors, enqueue, button, click, show, response, shot, idleCopy, refute };
}

async function run(browser, url, language, scenario) {
  const ctx = await prepare(browser, url, language);
  const l = copy[language];
  const rawFailure = { error: opaque };
  const nativeCase = scenario === "stale-native-success" || scenario === "stale-native-reject";
  const currentCase = scenario === "current-errors-and-regenerate-failed";
  const activeId = scenario === "stale-log-failure-null" ? null : scenario === "stale-log-success-same" ? idA : idB;
  const logCount = () => ctx.calls.filter(call => call.path === endpoints.recording).length;
  const copyText = () => ctx.page.evaluate(() => window.fixtureClipboard);
  const setNativeCopy = mode => ctx.page.evaluate(mode => window.fixtureCopyPlan.push(mode), mode);
  try {
    await ctx.click(l.open, true);
    await ctx.page.waitForSelector(dialog, { visible: true });
    const generateA = ctx.enqueue("generation", { result: letter.A, coverLetterId: idA });
    await ctx.click(l.generate);
    assert.equal((await waitRequest(generateA)).force, false);
    await ctx.show(dialog, letter.A.subject);

    if (currentCase) {
      await setNativeCopy("reject");
      await ctx.click(l.copy);
      await ctx.show(dialog + ' [role="alert"]', l.clipboardError);
      assert.equal(logCount(), 0, "A rejected clipboard write must not POST.");
      await ctx.refute("OPAQUE_NATIVE_COPY_FIXTURE");

      const recordA = ctx.enqueue("recording", rawFailure, { status: 503 });
      await ctx.click(l.copy);
      assert.deepEqual(await waitRequest(recordA), { coverLetterId: idA });
      await ctx.show(dialog + ' [role="alert"]', l.logError);
      assert.equal(await copyText(), letter.A.content);
      await ctx.idleCopy(l.copied);
      await ctx.refute(opaque);

      const regen = ctx.enqueue("generation", rawFailure, { status: 503 });
      await ctx.click(l.regenerate);
      assert.equal((await waitRequest(regen)).force, true);
      await ctx.show(dialog + ' [role="alert"]', l.generationError);
      await ctx.show(dialog, letter.A.subject);
      await ctx.idleCopy(l.copied);
    } else {
      let recordA;
      if (nativeCase) {
        await setNativeCopy("held");
        await ctx.click(l.copy);
        await ctx.page.waitForFunction(() => typeof window.fixtureReleaseNativeCopy?.resolve === "function");
        assert.equal(logCount(), 0);
      } else {
        const fail = scenario !== "stale-log-success-same";
        recordA = ctx.enqueue("recording", fail ? rawFailure : { ok: true }, { status: fail ? 503 : 200, held: true });
        await ctx.click(l.copy);
        assert.deepEqual(await waitRequest(recordA), { coverLetterId: idA });
        await ctx.show(dialog, l.copied);
        assert.equal(await copyText(), letter.A.content);
      }

      const generateB = ctx.enqueue("generation", { result: letter.B, coverLetterId: activeId });
      await ctx.click(l.regenerate);
      assert.equal((await waitRequest(generateB)).force, true);
      await ctx.show(dialog, letter.B.subject);

      if (scenario === "stale-log-failure-null") {
        await ctx.response(recordA);
        await ctx.refute(l.logError);
        assert.equal(await copyText(), letter.A.content, "B is displayed but has not been copied yet.");
        await ctx.idleCopy(l.copy);
        await ctx.shot(scenario + "-before-copy-b");
        await ctx.click(l.copy);
        await ctx.idleCopy(l.copied);
        assert.equal(await copyText(), letter.B.content);
        assert.equal(logCount(), 1, "B with no ID must not POST a copy record.");
      } else if (nativeCase) {
        await ctx.idleCopy(l.copy);
        await ctx.page.evaluate(reject => {
          const held = window.fixtureReleaseNativeCopy;
          if (reject) held.reject(new Error("OPAQUE_NATIVE_COPY_FIXTURE"));
          else held.resolve();
        }, scenario === "stale-native-reject");
        await ctx.page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
        await ctx.idleCopy(l.copy);
        await ctx.refute(l.clipboardError);
        assert.equal(logCount(), 0, "An old clipboard completion must not start a late record.");
        const recordB = ctx.enqueue("recording", { ok: true });
        await ctx.click(l.copy);
        assert.deepEqual(await waitRequest(recordB), { coverLetterId: idB });
        await ctx.idleCopy(l.copied);
        assert.equal(await copyText(), letter.B.content);
      } else {
        await ctx.idleCopy(l.copy);
        const recordB = ctx.enqueue("recording", { ok: true }, { held: true });
        await ctx.click(l.copy);
        assert.deepEqual(await waitRequest(recordB), { coverLetterId: activeId });
        assert.equal(await copyText(), letter.B.content);
        await ctx.response(recordA);
        const busy = await (await ctx.button(l.copied)).evaluate(element => element.disabled && element.getAttribute("aria-busy") === "true");
        assert(busy, "A's completion cleared B's in-flight copy status.");
        await ctx.refute(l.logError);
        await ctx.response(recordB);
        await ctx.idleCopy(l.copied);
        assert.equal(await copyText(), letter.B.content);
      }
      await ctx.show(dialog, letter.B.subject);
      await ctx.refute(opaque);
    }

    assert.deepEqual(ctx.errors, []);
    if (scenario === "stale-log-failure-null" || currentCase) await ctx.shot(scenario + "-passed");
    console.log(JSON.stringify({ language, scenario, status: "PASS", copyPosts: logCount() }));
  } catch (error) {
    await ctx.shot(scenario + "-failed");
    console.error(JSON.stringify({ language, scenario, status: "FAIL", message: error.message }));
    throw error;
  } finally {
    await ctx.page.close();
  }
}

try {
  assert(executablePath, "Set BROWSER_EXECUTABLE_PATH.");
  if (evidence) mkdirSync(evidence, { recursive: true });
  const url = await fixture();
  const languages = process.env.COPY_RACE_LANGUAGE ? [process.env.COPY_RACE_LANGUAGE] : ["uk", "en"];
  const scenarios = process.env.COPY_RACE_SCENARIO ? [process.env.COPY_RACE_SCENARIO] : [
    "stale-log-failure-null", "stale-log-success-same", "stale-log-failure-different",
    "stale-native-success", "stale-native-reject", "current-errors-and-regenerate-failed",
  ];
  let failed = 0;
  for (const language of languages) for (const scenario of scenarios) {
    const browser = await puppeteer.launch({ executablePath, headless: true, args: ["--no-sandbox", "--no-zygote", "--disable-dev-shm-usage", "--disable-gpu"] });
    try { await run(browser, url, language, scenario); } catch { failed++; }
    finally {
      await Promise.race([browser.close().catch(() => {}), new Promise(done => setTimeout(done, 2500).unref())]);
      browser.process()?.kill();
    }
  }
  assert.equal(failed, 0, `${failed} copy scenarios failed`);
} finally {
  if (child && child.exitCode === null) await new Promise(done => {
    child.once("exit", done);
    child.kill();
    setTimeout(done, 3000).unref();
  });
}
