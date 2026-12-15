// Local component fixture only. Do not load a live site, real media, credentials or AI.
import assert from "node:assert/strict";
import { before, after, test } from "node:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
import puppeteer from "puppeteer-core";
import { build } from "esbuild";

let browser, script, style;
const errors = [];
before(async () => {
  const entry = [
    'import { createRoot } from "react-dom/client";',
    'import { SpeakingStudio } from "./src/components/english-learning/speaking-studio";',
    'const root = createRoot(document.querySelector("main"));',
    'window.unmount = () => root.unmount();',
    'root.render(<SpeakingStudio />);',
  ].join("\n");
  script = (await build({
    stdin: { contents: entry, loader: "tsx", resolveDir: process.cwd() },
    bundle: true, write: false, format: "iife", jsx: "automatic", target: "es2022",
    define: { "process.env.NODE_ENV": '"production"' },
    plugins: [{
      name: "languageFixture",
      setup(ctx) {
        ctx.onResolve({ filter: /providers\/language-provider$/ }, () => ({ path: "locale", namespace: "fixture" }));
        ctx.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({ contents: "export const useLanguage = () => ({language: window.lang});" }));
      },
    }],
  })).outputFiles[0].text;
  const css = resolve("src/app/globals.css");
  style = (await postcss([tailwind({ optimize: false })]).process(readFileSync(css, "utf8"), { from: css })).css;
  browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH,
    headless: true, args: ["--disable-dev-shm-usage", "--disable-background-networking", "--no-sandbox"],
  });
});
after(async () => {
  await browser?.close();
  assert.deepEqual(errors, []);
});

async function fixture(t, mode, lang = "en", dark = true, width = 390) {
  const page = await browser.newPage();
  t.after(() => page.close());
  page.setDefaultTimeout(2600);
  await page.setViewport({ width, height: 800 });
  page.on("pageerror", error => errors.push(error.message));
  await page.setRequestInterception(true);
  page.on("request", req => {
    if (/^(blob|data):/.test(req.url())) return req.continue();
    errors.push("Unexpected request: " + req.url().slice(0, 75));
    return req.abort();
  });
  await page.setContent('<main style="padding:16px"></main>');
  await page.addStyleTag({ content: style });
  await page.evaluate(({ mode, lang, dark }) => {
    document.documentElement.classList.toggle("dark", dark);
    window.lang = lang;
    window.events = [];
    const stream = { getTracks: () => [{ stop: () => events.push("released") }] };
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: mode === "unsupported" ? undefined : {
        getUserMedia: async () => {
          events.push("request");
          if (mode === "pending") return new Promise(resolve => { window.allow = () => resolve(stream); });
          if (mode.startsWith("Not")) throw new DOMException("fixture", mode);
          return stream;
        },
      },
    });
    if (mode === "tone") {
      const context = new AudioContext();
      const source = context.createOscillator();
      const out = context.createMediaStreamDestination();
      source.connect(out);
      source.frequency.value = 326;
      source.start();
      window.fixtureStream = out.stream;
      navigator.mediaDevices.getUserMedia = async () => { events.push("synthetic tone"); await context.resume(); return out.stream; };
    } else {
      window.AudioContext = undefined; // Meter is optional.
      window.MediaRecorder = class {
        static isTypeSupported() { return true; }
        state = "inactive";
        mimeType = "audio/webm";
        constructor() {
          if (mode === "constructor") throw new Error("Unsupported recorder");
          window.recorder = this;
        }
        start() { this.state = "recording"; events.push("started"); }
        pause() { this.state = "paused"; }
        resume() { this.state = "recording"; }
        stop() {
          this.state = "inactive";
          queueMicrotask(() => {
            this.ondataavailable?.({ data: new Blob([new Uint8Array(1200)], {type: this.mimeType}) });
            this.onstop?.();
          });
        }
      };
    }
    window.fetch = async (url, options) => {
      events.push(String(url));
      if (url === "/api/english/speaking-sessions") return Response.json({ sessions: [{
        id: "s", question: "What changed?", createdAt: "2026-01-20T00:00:00Z",
        scores: { grammar: 80, fluency: 90, vocabulary: 95, relevance: 99 }, overallCefr: "C1",
      }] });
      if (url === "/api/english/speaking-questions") return Response.json({ code: "resume_required" }, { status: 404 });
      if (url !== "/api/english/evaluate-speech") throw new Error("Unmocked request");
      window.audioDetails = [options.body.get("audio").size, options.body.get("audio").type];
      window.uploaded = Object.fromEntries([...options.body].filter(([key]) => key !== "audio"));
      if (mode === "apiError") return Response.json({code: "transcription_unavailable",error: "Raw provider text"}, { status: 503 });
      return Response.json({ saved: true, result: {
        sessionId: "r", overallCefr: null, transcript: "The task was complete.",
        scores: { grammar: 92, vocabulary: 90, relevance: 80, fluency: null },
        metrics: { wordsPerMinute: null, pauseCount: null, durationSeconds: null, wordCount: 4, fillerWordCount: 0 },
        summaryUk: "Додайте приклад.", summaryEn: "Add an example.",
        sentenceComparisons: [{original:"task was complete", grammarFix:"The task was completed.", seniorUpgrade:"I completed the task.", ruleUk:"Форма дієслова.",ruleEn:"Verb form."}], vocabularyBooster: [{basic:"done",upgrade:"completed",example:"We completed the task."}], autoGeneratedDrills: [],
      } });
    };
  }, { mode, lang, dark });
  await page.addScriptTag({ content: script });
  await page.waitForSelector("button");
  const click = async caption => {
    await page.waitForFunction(label => Array.from(document.querySelectorAll("button")).some(b => !b.disabled && b.textContent.trim() === label), {}, caption);
    await page.evaluate(label => Array.from(document.querySelectorAll("button")).find(b => !b.disabled && b.textContent.trim() === label).click(), caption);
  };
  return { page, click, values: () => page.evaluate(() => window.events), body: () => page.evaluate(() => document.body.innerText) };
}

test("late permission after unmount must release the microphone, never record", async t => {
  const { page, click, values } = await fixture(t, "pending");
  await click("Start recording");
  await page.waitForFunction(() => window.allow !== undefined);
  await page.evaluate(() => { window.unmount(); window.allow(); });
  const events = await values();
  assert.equal(events.includes("started"), false);
  assert.equal(events.filter(e => e === "released").length, 1);
});

test("recorder constructor failure after permission releases the acquired stream", async t => {
  const { page, click, values } = await fixture(t, "constructor");
  await click("Start recording");
  await page.waitForFunction(() => window.events.includes("request"));
  assert.ok((await values()).includes("released"));
});

test("no AudioContext: record, pause, resume and review locally before explicitly sending", async t => {
  const { page, click, values, body } = await fixture(t, "success");
  await click("Start recording");
  await click("Pause");
  await click("Resume");
  await click("Finish");
  await page.waitForSelector("audio");
  assert.equal((await values()).filter(e => e === "released").length, 1);
  assert.equal((await values()).includes("/api/english/evaluate-speech"), false);
  await click("Analyze answer");
  await page.waitForSelector("#speaking-report-title");
  assert.equal((await values()).filter(e => e === "/api/english/evaluate-speech").length, 1);
  assert.match(await body(), /Add an example/);
  assert.doesNotMatch(await body(), /CEFR C1|C1|Fluency|Додайте|NaN|undefined/);
});

async function checkLayout(page, dark) {
  const { clipping, background, contrast } = await page.evaluate(() => {
    const visible = [...document.querySelectorAll("main, [data-slot=card], button, [role=alert], textarea, audio")].filter(el => el.offsetWidth);
    const clipped = visible.filter(el => el.scrollWidth > el.clientWidth + 1 || el.getBoundingClientRect().right > innerWidth + 1)
      .map(el => el.tagName + " " + el.textContent.slice(0, 22));
    const canvas = document.createElement("canvas").getContext("2d");
    const lightness = color => {
      canvas.fillStyle = color;
      canvas.fillRect(0,0,1,1);
      const [r,g,b] = [...canvas.getImageData(0,0,1,1).data].slice(0,3).map(v => v/255).map(v => v < 0.04045 ? v/12.92 : ((v+0.055)/1.055)**2.4);
      return 0.2126*r + 0.7152*g + 0.0722*b;
    };
    const card = document.querySelector("[data-slot=card]");
    const background = lightness(getComputedStyle(card).backgroundColor);
    const fg = lightness(getComputedStyle(document.querySelector("button[aria-pressed=false]")).color);
    return { clipping: clipped, background, contrast: (Math.max(background,fg)+0.05)/(Math.min(background,fg)+0.05) };
  });
  assert.deepEqual(clipping, []);
  assert.ok(dark ? background < 0.1 : background > 0.7);
  assert.ok(contrast > 4.5);
}

for (const [mode, expected] of [
  ["NotAllowedError", /access denied/i],
  ["NotReadableError", /another app/],
  ["NotFoundError", /No microphone found/],
  ["unsupported", /isn’t available/],
]) {
  test(mode + ": local practice works without sharing text or trying voice assessment", async t => {
    const { page, click, values, body } = await fixture(t, mode, "en", true, 320);
    await click("Start recording");
    await page.waitForSelector("[role=alert]");
    assert.match(await body(), expected);
    await checkLayout(page, true);
    await click("Write an answer");
    await page.waitForSelector("textarea");
    await page.type("textarea", "An original draft.");
    assert.match(await body(), /Name one action/);
    await checkLayout(page, true);
    await click("Back to recording");
    await click("Write an answer");
    assert.equal(await page.$eval("textarea", el => el.value), "An original draft.");
    assert.equal((await values()).filter(v => v.startsWith("/api/") && v !== "/api/english/speaking-sessions").length, 0);
    assert.doesNotMatch(await body(), /CEFR|C1|\/100/);
  });
}

test("cancel the permission prompt, start writing and reject the stale grant", async t => {
  const { page, click, values } = await fixture(t, "pending");
  await click("Start recording");
  await click("Cancel");
  await click("Write an answer");
  await page.evaluate(() => window.allow());
  assert.ok((await values()).includes("released"));
  assert.ok(!(await values()).includes("started"));
  assert.ok(await page.$("textarea"));
});

test("recorder reports a mid-stream failure: stop, release and recover", async t => {
  const { page, click, values } = await fixture(t, "success");
  await click("Start recording");
  await page.waitForFunction(() => window.events.includes("started"));
  await page.evaluate(() => window.recorder.onerror());
  await page.waitForSelector("[role=alert]");
  assert.equal((await values()).filter(e => e === "released").length, 1);
  assert.equal(await page.$("audio"), null);
  await click("Write an answer");
});

for (const [lang, dark, width] of [["uk",true,320], ["en",false,360], ["uk",false,390], ["en",true,1280]]) {
  test(lang + " " + (dark ? "dark" : "light") + " " + width + ": file limits, upload and report", async t => {
    const { page, click, body } = await fixture(t, "success", lang, dark, width);
    await checkLayout(page, dark);
    const file = (size, type) => page.evaluate(({ size, type }) => {
      const transfer = new DataTransfer();
      transfer.items.add(new File([new Uint8Array(size)], "local-example", { type }));
      const input = document.querySelector('input[type="file"]');
      input.files = transfer.files;
      input.dispatchEvent(new Event("change", { bubbles:true }));
    }, {size, type});
    await file(4*1024*1024+1, "audio/webm");
    await page.waitForSelector("[role=alert]");
    assert.match(await body(), /4 (МБ|MB)/);
    await file(700, "audio/x-other");
    assert.match(await body(), /WebM/);
    await file(700, "audio/x-m4a");
    await page.waitForSelector("audio");
    await checkLayout(page, dark);
    await click(lang === "uk" ? "Проаналізувати відповідь" : "Analyze answer");
    await page.waitForSelector("#speaking-report-title");
    assert.equal(await page.evaluate(() => window.uploaded.durationSeconds), undefined);
    assert.match(await body(), lang === "uk" ? /Додайте приклад/ : /Add an example/);
    assert.match(await body(), lang === "uk" ? /Не виміряно/ : /Not measured/);
    assert.doesNotMatch(await body(), /C1|pending|NaN|undefined/);
    await checkLayout(page, dark);
  });
}

test("provider failure is localised; audio is retained for review and retry", async t => {
  const { page, click, body, values } = await fixture(t, "apiError", "uk", true, 360);
  await click("Почати запис");
  await click("Завершити");
  await click("Проаналізувати відповідь");
  await page.waitForSelector("[role=alert]");
  assert.match(await body(), /Не вдалося розпізнати/);
  assert.doesNotMatch(await body(), /Raw provider/);
  assert.ok(await page.$("audio"));
  assert.equal((await values()).filter(e => e === "/api/english/evaluate-speech").length, 1);
});
for (const [lang, width] of [["uk",320], ["en",390]]) {
  test("Real MediaRecorder/AudioContext with isolated synthetic tone, cleanup and drills: "+lang, async t => {
    const { page, click, body } = await fixture(t, "tone", lang, true, width);
    const uk = lang === "uk";
    await click(uk ? "Почати запис" : "Start recording");
    await page.waitForFunction(() => window.fixtureStream.active && window.events.includes("synthetic tone"));
    await page.waitForFunction(() => document.body.innerText.includes("00:01"));
    await click(uk ? "Пауза" : "Pause");
    await click(uk ? "Продовжити" : "Resume");
    await click(uk ? "Завершити" : "Finish");
    await page.waitForSelector("audio");
    assert.equal(await page.evaluate(() => window.fixtureStream.active), false);
    await checkLayout(page,true);
    await click(uk ? "Проаналізувати відповідь" : "Analyze answer");
    await page.waitForSelector("#speaking-report-title");
    assert.ok(await page.evaluate(() => window.audioDetails[0] > 512 && window.audioDetails[1].startsWith("audio/") && Number(window.uploaded.durationSeconds) >= 1));
    assert.match(await body(), uk ? /Форма дієслова/ : /Verb form/);
    await checkLayout(page,true);
    await click(uk ? "Відпрацювати помилки" : "Practice mistakes");
    await page.waitForSelector('input:not([type=file])');
    await checkLayout(page,true);
    await page.type('input:not([type=file])', "The task was completed.");
    await click(uk?"Перевірити":"Check");
    await checkLayout(page,true);
    await click(uk?"Я проговорив(-ла)":"I said it aloud");
    assert.match(await body(), uk?/1 з 1 завершено/:/1 of 1 complete/);
    await checkLayout(page,true);
  });
}

// Resolve theme tokens through Chromium and composite translucent backgrounds
// before checking normal-sized active text against WCAG's 4.5:1 threshold.
async function checkTextContrast(page, label) {
  const find = text => [...document.querySelectorAll("button,p")].find(el => el.textContent.trim() === text);
  await page.waitForFunction(find, {}, label);
  const element = await page.evaluateHandle(find, label);
  const ratio = await element.evaluate(el => {
    const canvas = document.createElement("canvas").getContext("2d");
    const luma = () => {
      const [r,g,b] = [...canvas.getImageData(0,0,1,1).data].slice(0,3)
        .map(v => v / 255).map(v => v < 0.04045 ? v / 12.92 : ((v+0.055)/1.055)**2.4);
      return 0.2126*r + 0.7152*g + 0.0722*b;
    };
    const layers = [];
    for (let node = el; node; node = node.parentElement) layers.unshift(getComputedStyle(node));
    for (const layer of layers) {
      canvas.globalAlpha *= Number(layer.opacity);
      canvas.fillStyle = layer.backgroundColor;
      canvas.fillRect(0,0,1,1);
    }
    const background = luma();
    canvas.fillStyle = getComputedStyle(el).color;
    canvas.fillRect(0,0,1,1);
    const foreground = luma();
    return (Math.max(background, foreground) + 0.05) / (Math.min(background, foreground) + 0.05);
  });
  await element.dispose();
  assert.ok(ratio >= 4.5, label + ": " + ratio.toFixed(2));
  return ratio.toFixed(2);
}

for (const [lang, dark, width] of [["uk",true,320], ["en",false,360], ["uk",false,412], ["en",true,390]]) {
  test("active contrast and writing-mode resume feedback: " + lang + " " + width, async t => {
    const { page, click } = await fixture(t, "success", lang, dark, width);
    const uk = lang === "uk";
    await click(uk ? "Написати відповідь" : "Write an answer");
    await page.waitForSelector("textarea");
    await page.type("textarea", "A private answer.");
    await click(uk ? "Запитання за резюме з ШІ" : "AI questions from my resume");
    await page.waitForSelector('[role="alert"]', {visible:true});
    assert.match(await page.$eval('[role="alert"]', el => el.innerText), uk ? /Додайте або активуйте резюме/ : /Add or activate a resume/);
    assert.equal(await page.$eval("textarea", el => el.value), "A private answer.");
    await checkLayout(page, dark);
    await click(uk ? "До запису" : "Back to recording");
    await click(uk ? "Почати запис" : "Start recording");
    const finish = uk ? "Завершити" : "Finish";
    const recording = await checkTextContrast(page, finish);
    await click(uk ? "Пауза" : "Pause");
    const paused = await checkTextContrast(page, finish);
    await click(finish);
    await click(uk ? "Проаналізувати відповідь" : "Analyze answer");
    await click(uk ? "Відпрацювати помилки" : "Practice mistakes");
    await page.waitForSelector('input:not([type=file])');
    await page.type('input:not([type=file])', "Incorrect answer");
    await click(uk ? "Перевірити" : "Check");
    const rule = await checkTextContrast(page, uk ? "Форма дієслова." : "Verb form.");
    await checkLayout(page, dark);
    t.diagnostic(JSON.stringify({recording, paused, rule}));
  });
}
