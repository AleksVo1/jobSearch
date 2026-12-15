// Offline production-mode browser fixture. No real mic, voices, secrets or provider calls.
import assert from "node:assert/strict";
import { test, before, after } from "node:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { build } from "esbuild";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
import puppeteer from "puppeteer-core";

let browser, script, style;
const failures = [];
before(async () => {
  script = (await build({
    stdin: { contents: [
      'import { createRoot } from "react-dom/client";',
      'import { LiveSpeaking } from "./src/components/english-learning/live-speaking";',
      'const root = createRoot(document.querySelector("main"));',
      'window.unmount = () => root.unmount();',
      'root.render(<LiveSpeaking scope="fixture-scope" />);',
    ].join("\n"), resolveDir: process.cwd(), loader: "tsx" },
    bundle: true, write: false, format: "iife", jsx: "automatic", target: "es2022",
    define: { "process.env.NODE_ENV": '"production"' },
    plugins: [{ name: "isolated", setup(ctx) {
      ctx.onResolve({ filter: /providers\/language-provider$/ }, () => ({ path: "locale", namespace: "fixture" }));
      ctx.onResolve({ filter: /^next\/link$/ }, () => ({ path: "link", namespace: "fixture" }));
      ctx.onLoad({ filter: /.*/, namespace: "fixture" }, ({ path }) => ({ contents: path === "link"
        ? 'export default "a";' : 'export const useLanguage = () => ({language: window.lang});' }));
    } }],
  })).outputFiles[0].text;
  const css = resolve("src/app/globals.css");
  style = (await postcss([tailwind({ optimize: false })]).process(readFileSync(css, "utf8"), { from: css })).css;
  browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH, headless: true,
    args: ["--no-sandbox", "--disable-background-networking", "--disable-dev-shm-usage", "--mute-audio"],
  });
});
after(async () => {
  await browser?.close();
  assert.deepEqual(failures, []);
});

async function fixture(t, mode, lang = "en", width = 390, dark = false) {
  const page = await browser.newPage();
  t.after(() => page.close());
  page.setDefaultTimeout(4000);
  page.on("pageerror", error => failures.push(error.message));
  await page.setRequestInterception(true);
  page.on("request", request => {
    failures.push("Unexpected network: " + request.url().slice(0, 40));
    return request.abort();
  });
  await page.setViewport({ width, height: 844, isMobile: width < 600, hasTouch: width < 600 });
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await page.setContent('<meta name="viewport" content="width=device-width, initial-scale=1"><main style="padding:16px"></main>');
  await page.addStyleTag({ content: style });
  await page.evaluate(({ mode, lang, dark }) => {
    window.lang = lang;
    window.mode = mode;
    document.documentElement.classList.toggle("dark", dark);
    const log = window.log = { asks: 0, releases: 0, sends: [], spoken: [], aborts: 0, cancelled: 0 };
    const mic = () => {
      const track = { readyState: "live", stop() { if (this.readyState === "live") log.releases++; this.readyState = "ended"; } };
      return { getTracks: () => [track] };
    };
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true, value: { getUserMedia: async () => {
        log.asks++;
        if (mode === "pending") return new Promise(resolve => { window.allow = () => resolve(mic()); });
        if (mode === "denied") throw Error("User denied");
        if (mode === "tone") {
          const context = new AudioContext();
          const tone = context.createOscillator();
          const destination = context.createMediaStreamDestination();
          tone.connect(destination);
          tone.start();
          await context.resume();
          window.stream = destination.stream;
          return destination.stream;
        }
        return mic();
      } },
    });
    if (mode !== "tone") {
      window.MediaRecorder = class {
        static isTypeSupported() { return true; }
        state = "inactive";
        mimeType = "audio/webm";
        constructor() { if (mode === "constructor") throw Error("No recorder"); }
        start() { this.state = "recording"; }
        stop() {
          this.state = "inactive";
          queueMicrotask(() => {
            this.ondataavailable?.({ data: new Blob([new Uint8Array(1500)]) });
            this.onstop?.();
          });
        }
      };
      window.OfflineAudioContext = class {
        async decodeAudioData() {
          return { sampleRate: 16000, numberOfChannels: 1, length: 16000, getChannelData: () => new Float32Array(16000).fill(0.3) };
        }
      };
    }
    const schedule = window.setTimeout.bind(window);
    window.setTimeout = (fn, delay, ...args) => {
      if (delay === 20000) window.timeUp = fn;
      return schedule(fn, delay, ...args);
    };
    window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
    Object.defineProperty(window, "speechSynthesis", { value: {
      getVoices() {
        return [
          { localService: false, lang: "en-US", default: true },
          { localService: true, lang: "uk-UA" },
          ...(window.mode === "remote" ? [] : [{ localService: true, lang: "en-GB" }]),
        ];
      },
      speak(speech) {
        log.spoken.push([speech.text, speech.lang, speech.voice.localService]);
        if (window.mode === "blocked") return speech.onerror();
        speech.onstart();
        if (window.mode !== "playing") speech.onend();
      },
      cancel() { log.cancelled++; },
    } });
    window.fetch = async (url, options) => {
      const body = JSON.parse(options.body);
      log.sends.push({ url, scope: options.headers["X-Practice-Scope"], history: body.history,
        consent: body.consent, pcmBytes: atob(body.pcm).length, micReleased: log.releases,
        cache: options.cache, redirect: options.redirect });
      if (mode === "sending") return new Promise(resolve => {
        options.signal.addEventListener("abort", () => log.aborts++);
        window.respond = () => resolve(Response.json({ transcript: "Stale", reply: "Late" }));
      });
      if (mode === "quota") return Response.json({ code: "quota" }, { status: 429 });
      if (mode === "offline") throw Error("private upstream");
      if (mode === "auth") return Response.json({ code: "auth" }, { status: 403 });
      const n = log.sends.length;
      return Response.json({ transcript: "Turn " + n, reply: "Tell me more about topic " + n + "?" });
    };
  }, { mode, lang, dark });
  await page.addScriptTag({ content: script });
  await page.waitForSelector("input");
  const click = async text => {
    await page.waitForFunction(label => [...document.querySelectorAll("button")].some(b => !b.disabled && b.textContent.trim() === label), {}, text);
    await page.evaluate(label => [...document.querySelectorAll("button")].find(b => !b.disabled && b.textContent.trim() === label).click(), text);
  };
  const begin = async () => {
    await page.click("input");
    await click(lang === "uk" ? "Почати запис" : "Start recording");
  };
  const send = () => click(lang === "uk" ? "Надіслати" : "Send");
  const shown = label => page.waitForFunction(text => document.body.innerText.includes(text), {}, label);
  const log = () => page.evaluate(() => window.log);
  return { page, click, begin, send, shown, log };
}

async function checkLayout(page) {
  const bad = await page.evaluate(() => [...document.querySelectorAll("main,section,button,label,a,p")].filter(el => {
    const r = el.getBoundingClientRect();
    return r.left < -1 || r.right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 1 ||
      (el.matches("button,label,a") && r.height < 43.9);
  }).map(el => [el.tagName, el.textContent.slice(0, 32), el.scrollWidth, el.clientWidth]));
  assert.deepEqual(bad, []);
}

for (const lang of ["uk", "en"]) for (const dark of [false, true]) for (const width of [320, 390, 1440]) {
  test("consent, response, local playback, clear and reflow: " + [lang, dark ? "dark" : "light", width].join(" "), async t => {
    const { page, begin, send, click, shown, log } = await fixture(t, "normal", lang, width, dark);
    assert.equal(await page.$eval("button", el => el.disabled), true);
    const privacy = await page.$eval("#live-privacy", el => el.textContent);
    assert.match(privacy, /Cloudflare Workers AI.*8.*64.*UTC|Cloudflare Workers AI.*UTC.*8.*64/u);
    assert.match(privacy, lang === "uk" ? /Надіслати.*попередніх пар реплік/u : /Send.*previous exchanges/u);
    assert.equal((await log()).asks, 0);
    await checkLayout(page);
    await begin();
    await shown(lang === "uk" ? "Надіслати" : "Send");
    assert.equal((await log()).sends.length, 0);
    await checkLayout(page);
    await send();
    await shown("Turn 1");
    await checkLayout(page);
    const events = await log();
    assert.equal(events.sends.length, 1);
    assert.deepEqual(events.sends[0], {
      url: "/api/english/live-speaking", scope: "fixture-scope", history: [], consent: "cloudflare-voice-v2",
      pcmBytes: 32000, micReleased: 1, cache: "no-store", redirect: "error",
    });
    assert.deepEqual(events.spoken, [["Tell me more about topic 1?", "en-GB", true]]);
    await click(lang === "uk" ? "Завершити й очистити" : "End and clear");
    await page.waitForSelector("input");
    assert.equal(await page.$eval("input", input => input.checked), false);
    assert.equal(await page.evaluate(() => document.body.innerText.includes("Turn 1")), false);
  });
}

test("four turns keep only the last two exchanges; replay never submits a request", async t => {
  const { begin, send, click, shown, log } = await fixture(t, "normal");
  await begin();
  for (let i = 1; i <= 4; i++) {
    if (i > 1) await click("Reply");
    await send();
    await shown("Turn " + i);
  }
  await click("Listen");
  const events = await log();
  assert.deepEqual(events.sends.map(call => call.history.map(turn => turn.transcript)), [[], ["Turn 1"], ["Turn 1", "Turn 2"], ["Turn 2", "Turn 3"]]);
  assert.equal(events.releases, 4);
  assert.equal(events.spoken.length, 5);
});

test("time cap holds the clip until an explicit send, discard never uploads", async t => {
  const { page, begin, click, shown, log } = await fixture(t, "normal");
  await begin();
  await shown("Send");
  await page.evaluate(() => window.timeUp());
  await shown("Time’s up");
  assert.equal((await log()).releases, 1);
  await click("Discard recording");
  await shown("Start recording");
  assert.equal((await log()).sends.length, 0);
});

test("late permission after unmount releases mic and never submits", async t => {
  const { page, begin, log } = await fixture(t, "pending");
  await begin();
  await page.waitForFunction(() => Boolean(window.allow));
  await page.evaluate(() => { window.unmount(); window.allow(); });
  assert.equal((await log()).releases, 1);
  assert.equal((await log()).sends.length, 0);
});

test("pagehide aborts an in-flight request, rejects a late response and clears consent", async t => {
  const { page, begin, send, log } = await fixture(t, "sending");
  await begin();
  await send();
  await page.waitForFunction(() => Boolean(window.respond));
  await page.evaluate(() => { window.dispatchEvent(new Event("pagehide")); window.respond(); });
  await page.waitForSelector("input");
  const events = await log();
  assert.equal(events.aborts, 1);
  assert.equal(events.spoken.length, 0);
  assert.equal(await page.$eval("input", el => el.checked), false);
  assert.equal(await page.evaluate(() => document.body.innerText.includes("Stale")), false);
});

test("remote-only catalog never speaks; on-demand retry can use a late local English voice", async t => {
  const { page, begin, send, shown, log, click } = await fixture(t, "remote");
  await begin();
  await send();
  await shown("No local English voice");
  assert.equal((await log()).spoken.length, 0);
  await page.evaluate(() => { window.mode = "normal"; });
  await click("Listen");
  assert.equal((await log()).spoken.length, 1);
  assert.equal((await log()).sends.length, 1);
});

test("autoplay blocked: tap to replay, no retry of cloud inference", async t => {
  const { page, begin, send, shown, log, click } = await fixture(t, "blocked");
  await begin();
  await send();
  await shown("Tap Listen");
  await page.evaluate(() => { window.mode = "normal"; });
  await click("Listen");
  assert.equal((await log()).spoken.length, 2);
  assert.equal((await log()).sends.length, 1);
});

test("while playing, mic stays off and navigation cancels speech", async t => {
  const { page, begin, send, shown, log } = await fixture(t, "playing");
  await begin();
  await send();
  await shown("Stop playback");
  assert.equal(await page.evaluate(() => document.body.innerText.includes("Reply")), false);
  await page.evaluate(() => window.unmount());
  assert.equal((await log()).cancelled, 1);
  assert.equal((await log()).asks, 1);
});

for (const [mode, text] of [["offline", "won’t resend"], ["quota", "free daily limit"], ["auth", "session changed"]]) {
  test(mode + ": no retry, cloud TTS or silent paid fallback", async t => {
    const { page, begin, send, shown, log } = await fixture(t, mode);
    await begin();
    await send();
    await shown(text);
    assert.equal((await log()).sends.length, 1);
    assert.equal((await log()).spoken.length, 0);
    assert.equal(await page.evaluate(() => document.body.innerText.includes("private upstream")), false);
  });
}

for (const mode of ["denied", "constructor"]) {
  test(mode + ": no orphan mic, uploads or attempts to use another provider", async t => {
    const { begin, shown, log } = await fixture(t, mode);
    await begin();
    await shown("Couldn’t record");
    assert.equal((await log()).releases, mode === "denied" ? 0 : 1);
    assert.equal((await log()).sends.length, 0);
  });
}

test("real Chromium recorder and decoder convert a synthetic oscillator, no user audio ever requested", async t => {
  const { page, begin, send, shown, log } = await fixture(t, "tone");
  await begin();
  await shown("Send");
  await page.waitForFunction(() => window.log.asks === 1 && document.body.innerText.includes("1 / 20"));
  await send();
  await shown("Turn 1");
  assert.ok((await log()).sends[0].pcmBytes >= 16000);
  assert.equal(await page.evaluate(() => window.stream.getTracks()[0].readyState), "ended");
});

test("listen to the opening question with a local English voice before consent, without accessing the microphone", async t => {
  const { page, log, click } = await fixture(t, "normal");
  await click("Listen");
  const events = await log();
  assert.equal(events.asks, 0);
  assert.equal(events.sends.length, 0);
  assert.deepEqual(events.spoken, [["What did you work on today, and how did it go?", "en-GB", true]]);
  assert.equal(await page.$eval("input", el => el.checked), false);
  assert.equal(await page.$eval("button", el => el.disabled), true);
});

test("hidden quota state stays locked, without another mic request or saved transcript", async t => {
  const { page, begin, send, log, shown } = await fixture(t, "quota");
  await begin();
  await send();
  await shown("free daily limit");
  await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  await shown("free daily limit");
  assert.equal((await log()).asks, 1);
  assert.equal(await page.evaluate(() => Boolean(document.querySelector("input, button"))), false);
});
