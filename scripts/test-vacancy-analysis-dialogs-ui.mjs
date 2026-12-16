import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const repo = fileURLToPath(new URL("../", import.meta.url));
const fixtureDir = mkdtempSync(join(tmpdir(), "vacancy-analysis-ui-"));
const evidence = process.env.VACANCY_ANALYSIS_EVIDENCE_DIR ? resolve(process.env.VACANCY_ANALYSIS_EVIDENCE_DIR) : null;
const browserPath = process.env.BROWSER_EXECUTABLE_PATH ||
  ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/chromium", "/usr/bin/google-chrome"].find(existsSync);
const targetWidth = process.env.VACANCY_ANALYSIS_WIDTH ? Number(process.env.VACANCY_ANALYSIS_WIDTH) : null;
const targetTheme = process.env.VACANCY_ANALYSIS_THEME;
const targetLanguage = process.env.VACANCY_ANALYSIS_LANGUAGE;
const vacancyId = "f00d0000-0000-4000-8000-000000000001";
const pagePath = `/vacancies/${vacancyId}`;
const fixtureTitle = "Synthetic QA vacancy (modal fixture v2)";
const letterId = "f00d0000-0000-4000-8000-000000000002";
const dialog = '[role="dialog"][data-slot="vacancy-analysis-dialog"]';
let next;
let browser;

const letter = `Hello! This is a synthetic cover letter used solely for local browser testing. Here is a deliberately long value to exercise wrapping: ${"SyntheticUnbrokenResumeEvidence".repeat(10)}. Regards, Fixture QA.`;
const letterResult = {
  language: "en", subject: "Fixture cover letter", summary: "Only test data.", keyPoints: ["Fixture quality"], content: letter,
};
const longSkill = "Автоматизація регресійного тестування вебзастосунків і мобільних додатків з інтеграцією в CI/CD";
const longToken = "SyntheticUnbrokenAutomationFramework".repeat(5);
const longUrl = `https://example.invalid/portfolio/${longToken}`;
const matchResult = {
  matchPercentage: 82,
  strongMatches: [`Досвід роботи з інструментами автоматизації: ${longToken}`],
  possibleGaps: [`Confirm project details in your portfolio: ${longUrl}`],
  usefulResumeSkills: ["Java", longSkill], recommendation: "maybe_apply",
  tailoredResume: {
    summary: `Testing mobile and web applications. Приклади проєктів: ${longUrl}`,
    skillsToHighlight: ["Java", longToken],
    experiencePointsToHighlight: [`Досвід впровадження ${longToken}`],
    keywordsToAddIfTrue: [longSkill, longToken],
  },
};
const matchSource = { kind: "builder", id: "fixture-builder", title: `Synthetic CV ${longToken}.pdf` };
const translation = {
  language: "uk",
  summary: "Тестовий переклад", translatedSubject: "Тестовий лист",
  translatedContent: "Локальні синтетичні дані для перевірки українського перекладу й читабельності.",
};
const copy = {
  en: {
    matchOpen: "Compare with active resume", matchTitle: "Compare with active resume", closeMatch: "Close resume comparison",
    compare: "Compare", compareError: "Could not compare the resume. Try again.",
    letterOpen: "Create cover letter", letterTitle: "Cover letter", closeLetter: "Close cover letter",
    generate: "Generate", generateError: "Could not create the cover letter. Try again.",
    translate: "Translate cover letter to Ukrainian", copyOriginal: "Copy original", originalCopied: "Original copied", copyRecordError: "Original copied, but the app could not record it.",
  },
  uk: {
    matchOpen: "Порівняти з активним резюме", matchTitle: "Порівняння з активним резюме", closeMatch: "Закрити порівняння з резюме",
    compare: "Порівняти", compareError: "Не вдалося порівняти резюме. Спробуйте ще раз.",
    letterOpen: "Створити супровідний лист", letterTitle: "Супровідний лист", closeLetter: "Закрити супровідний лист",
    generate: "Створити", generateError: "Не вдалося створити супровідний лист. Спробуйте ще раз.",
    translate: "Перекласти лист українською", copyOriginal: "Копіювати оригінал", originalCopied: "Оригінал скопійовано", copyRecordError: "Оригінал скопійовано, але не вдалося зафіксувати цю дію.",
  },
};

async function startFixture() {
  const existing = process.env.VACANCY_ANALYSIS_FIXTURE_URL;
  if (existing) {
    const origin = new URL(existing);
    assert(origin.protocol === "http:" && origin.hostname === "127.0.0.1");
    const response = await fetch(origin.origin + pagePath, { signal: AbortSignal.timeout(10000) });
    assert.equal(response.status, 200);
    assert((await response.text()).includes(fixtureTitle), "External fixture is not the expected test revision.");
    return origin.origin;
  }
  const server = createServer();
  const requested = Number(process.env.VACANCY_ANALYSIS_FIXTURE_PORT || 0);
  assert(Number.isInteger(requested) && requested >= 0 && requested <= 65535);
  await new Promise((ready, reject) => {
    server.once("error", reject);
    server.listen(requested, "127.0.0.1", ready);
  });
  const { port } = server.address();
  await new Promise(done => server.close(done));
  for (const name of ["src", "public", "package.json", "tsconfig.json", "next.config.ts", "next-env.d.ts", "postcss.config.mjs", "components.json"]) {
    if (existsSync(join(repo, name))) cpSync(join(repo, name), join(fixtureDir, name), { recursive: true });
  }
  symlinkSync(join(repo, "node_modules"), join(fixtureDir, "node_modules"), "dir");
  const routePath = join(fixtureDir, "src/app/vacancies/[id]/page.tsx");
  const route = readFileSync(routePath, "utf8");
  const serviceImports = /^import\s+\{([\s\w,]+)\}\s+from\s+"@\/server\/services\/(?:vacancy-query-service|resume-match-service|cover-letter-service|application-service|vacancy-library-service)";$/gm;
  assert.equal([...route.matchAll(serviceImports)].length, 5);
  writeFileSync(routePath, route.replace(serviceImports, 'import {$1} from "./_analysis-ui-fixture";'));
  writeFileSync(join(fixtureDir, "src/app/vacancies/[id]/_analysis-ui-fixture.ts"), `
    export async function getVacancyById(id: string) {
      if (id !== ${JSON.stringify(vacancyId)}) return null;
      const now = new Date("2026-11-15T12:00:00Z");
      return { id, title: ${JSON.stringify(fixtureTitle)}, description: "Purely synthetic vacancy. No production data.",
        companyName: "Fixture Employer", vacancyUrl: "https://example.invalid/QA", source: "djinni",
        qaType: "manual", experienceLevel: "middle", workFormat: "remote", locationNormalized: "Fixture city",
        publishedAt: now, discoveredAt: now, salaryMin: "1000", salaryMax: "1200", salaryCurrency: "USD", technologies: ["Java"] };
    }
    export async function isVacancyHidden(_id: string) { return false; }
    export async function getApplicationForVacancy(_id: string) { return null; }
    export async function getCachedCoverLetterForVacancy(_vacancy: unknown) { return null; }
    export async function getCachedResumeMatchForVacancy(_vacancy: unknown) { return { result: null, source: null }; }
  `);
  let log = "";
  next = spawn(process.execPath, [join(repo, "node_modules/next/dist/bin/next"), "dev", "--webpack", "--hostname", "127.0.0.1", "--port", String(port)], {
    cwd: fixtureDir, env: { HOME: process.env.HOME, PATH: process.env.PATH, NEXT_TELEMETRY_DISABLED: "1" }, stdio: ["ignore", "pipe", "pipe"],
  });
  for (const stream of [next.stdout, next.stderr]) stream.on("data", chunk => { log = (log + chunk).slice(-8000); });
  const origin = `http://127.0.0.1:${port}`;
  try {
    for (let i = 0; i < 100; i++) {
      if (next.exitCode !== null) throw new Error(`Next exited: ${next.exitCode}`);
      let response;
      try { response = await fetch(origin + pagePath, { signal: AbortSignal.timeout(60000) }); } catch {}
      if (response) {
        assert.equal(response.status, 200);
        assert((await response.text()).includes(fixtureTitle));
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

async function waitCopy(page, selector, text) {
  await page.waitForFunction((selector, text) => document.querySelector(selector)?.innerText.includes(text), {}, selector, text);
}

async function findButton(page, selector, label) {
  const handle = await page.waitForFunction((selector, label) => [...document.querySelectorAll(selector)]
    .find(button => button.getAttribute("aria-label") === label || button.textContent.trim().replace(/\s*↗\s*$/, "") === label), {}, selector, label);
  const element = handle.asElement();
  assert(element, `No button for ${label}`);
  return element;
}

async function assertTokenColor(page, selector, name) {
  const matches = await page.$eval(selector, (el, name) => {
    const probe = document.createElement("span");
    probe.style.backgroundColor = `var(--${name})`;
    el.append(probe);
    const result = getComputedStyle(el).backgroundColor === getComputedStyle(probe).backgroundColor;
    probe.remove();
    return result;
  }, name);
  assert(matches, `${selector} is not themed with ${name}`);
}

async function assertReadable(page, selector) {
  const contrast = await page.$eval(selector, el => {
    const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    const paint = color => { ctx.fillStyle = color; ctx.fillRect(0, 0, 1, 1); };
    const luminance = () => [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3).map(x => x / 255)
      .map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4)
      .reduce((sum, x, i) => sum + x * [.2126, .7152, .0722][i], 0);
    const parents = [];
    for (let node = el; node; node = node.parentElement) parents.unshift(node);
    for (const node of parents) paint(getComputedStyle(node).backgroundColor);
    const background = luminance();
    paint(getComputedStyle(el).color);
    const foreground = luminance();
    return (Math.max(background, foreground) + .05) / (Math.min(background, foreground) + .05);
  });
  assert(contrast >= 4.5, `${selector}: text contrast ${contrast.toFixed(2)} < 4.5`);
}

async function runScenario(origin, width, theme, language) {
  const page = await browser.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  const requests = new Map();
  const modalOpenMs = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.setRequestInterception(true);
  page.on("request", request => {
    const url = new URL(request.url());
    if (url.origin !== origin) return void request.abort();
    if (!url.pathname.startsWith("/api/")) return void request.continue();
    const counter = (requests.get(url.pathname) ?? 0) + 1;
    requests.set(url.pathname, counter);
    const fixtures = {
      "/api/ai/resume-match": { result: matchResult, source: matchSource },
      "/api/ai/cover-letter": { result: letterResult, coverLetterId: letterId },
      "/api/ai/cover-letter/copy": { ok: true },
      "/api/ai/cover-letter-translation": { result: translation },
    };
    if (!Object.hasOwn(fixtures, url.pathname) || request.method() !== "POST") return void request.abort();
    const isCopyLog = url.pathname === "/api/ai/cover-letter/copy";
    if (isCopyLog) assert.equal(JSON.parse(request.postData()).coverLetterId, letterId);
    const failed = counter === 1 && !url.pathname.endsWith("-translation");
    setTimeout(() => void request.respond({
      status: failed ? 503 : 200,
      contentType: "application/json",
      body: JSON.stringify(failed ? { error: "OPAQUE_FIXTURE_ONLY" } : fixtures[url.pathname]),
    }), 300);
  });
  await page.setViewport({ width, height: 820, deviceScaleFactor: 1, hasTouch: width < 500 });
  await page.evaluateOnNewDocument((theme, language) => {
    localStorage.setItem("job-search-theme", theme);
    localStorage.setItem("job-search-language", language);
    Object.defineProperty(navigator, "clipboard", { value: {
      writeText: async value => { window.fixtureClipboard = value; },
    } });
  }, theme, language);
  await page.goto(origin + pagePath, { waitUntil: "load" });
  const l = copy[language];
  await page.waitForFunction((theme, language) => getComputedStyle(document.documentElement).colorScheme === theme && document.documentElement.lang === language, {}, theme, language);
  assert.equal(requests.size, 0, "Opening vacancy details must not invoke AI endpoints.");

  const getPageButton = label => findButton(page, "button", label);
  const getDialogButton = label => findButton(page, `${dialog} button`, label);
  const screenshot = async name => {
    if (evidence) await page.screenshot({ path: join(evidence, `${name}-${width}-${theme}-${language}.png`) });
  };
  const open = async (button, heading, close) => {
    await button.focus();
    const startedAt = performance.now();
    await page.keyboard.press("Enter");
    await page.waitForSelector(dialog, { visible: true });
    await waitCopy(page, dialog + " h2", heading);
    const closeButton = await getDialogButton(close);
    await page.waitForFunction(dialog => document.querySelector(dialog)?.contains(document.activeElement), {}, dialog);
    modalOpenMs.push(Math.round(performance.now() - startedAt));
    assert.equal(await closeButton.evaluate(el => el.getAttribute("aria-label")), close);
    for (const key of ["Tab", "Tab", "Tab", "Shift+Tab", "Shift+Tab"]) {
      if (key === "Shift+Tab") await page.keyboard.down("Shift");
      await page.keyboard.press("Tab");
      if (key === "Shift+Tab") await page.keyboard.up("Shift");

      // Base UI moves focus through a guard and back on its next animation frame.
      const active = await page.$eval(dialog, el => ({
        inside: el.contains(document.activeElement),
        guard: document.activeElement?.hasAttribute("data-base-ui-focus-guard"),
        element: document.activeElement?.tagName,
      }));
      assert(active.inside || active.guard, `Focus reached a background element: ${JSON.stringify(active)}`);
      await page.waitForFunction(dialog => document.querySelector(dialog)?.contains(document.activeElement), { timeout: 2500 }, dialog);
    }
    await assertTokenColor(page, dialog, "card");
    await assertReadable(page, dialog + " h2");
    await assertReadable(page, dialog + " header p");
    assert(await page.$eval(dialog, el => el.getBoundingClientRect().width <= innerWidth && el.scrollWidth <= el.clientWidth + 1));
  };
  const returnedTo = async trigger => {
    await page.waitForSelector(dialog, { hidden: true });
    assert(await trigger.evaluate(el => document.activeElement === el), "Closing restores focus to the same trigger.");
  };

  const match = await getPageButton(l.matchOpen);
  await open(match, l.matchTitle, l.closeMatch);
  await assertReadable(page, dialog + " .border-dashed");
  await (await getDialogButton(l.compare)).click();
  await page.waitForSelector(dialog + ' button[aria-busy="true"]');
  await waitCopy(page, dialog + ' [role="alert"]', l.compareError);
  assert.doesNotMatch(await page.$eval(dialog, el => el.innerText), /OPAQUE_FIXTURE_ONLY/);
  await (await getDialogButton(l.compare)).click();
  await waitCopy(page, dialog, "82%");
  await assertReadable(page, dialog + " .bg-warning");
  const layout = await page.$eval(dialog, el => {
    const body = el.querySelector('[data-slot="vacancy-analysis-content"]');
    const link = body.querySelector('a[href^="/resume-builder"]');
    const close = el.querySelector("header button");
    const badges = [...body.querySelectorAll('[data-slot="card"] [data-slot="badge"]')];
    // Outer dialog width alone misses text clipped by a card or a badge.
    const clipped = [body, ...body.querySelectorAll('[data-slot="card"], [data-slot="badge"], h3, p, li, strong, a')]
      .filter(node => {
        const box = node.getBoundingClientRect();
        const card = node.closest('[data-slot="card"]');
        const bounds = (card || el).getBoundingClientRect();
        return node.scrollWidth > node.clientWidth + 1 || box.left < bounds.left - 1 || box.right > bounds.right + 1 ||
          (card && box.bottom > bounds.bottom + 1) || (node !== body && node.scrollHeight > node.clientHeight + 1);
      }).map(node => [node.tagName, node.textContent.slice(0, 40), node.scrollWidth, node.clientWidth]);
    return { clipped, badges: badges.map(badge => badge.textContent), href: link.href, closeTop: close.getBoundingClientRect().top };
  });
  assert.deepEqual(layout.clipped, [], "Comparison text, badges and actions fit without clipping.");
  assert.deepEqual(layout.badges, [...matchResult.usefulResumeSkills, ...matchResult.tailoredResume.skillsToHighlight, ...matchResult.tailoredResume.keywordsToAddIfTrue]);
  assert.deepEqual(new URL(layout.href).searchParams.getAll("keyword"), matchResult.tailoredResume.keywordsToAddIfTrue);
  await screenshot("resume-match");
  await page.focus(dialog + ' a[href^="/resume-builder"]');
  assert(await page.$eval(dialog, (el, closeTop) => {
    const body = el.querySelector('[data-slot="vacancy-analysis-content"]');
    const close = el.querySelector("header button").getBoundingClientRect();
    const action = document.activeElement.getBoundingClientRect();
    const bounds = body.getBoundingClientRect();
    return close.top === closeTop && close.top >= 0 && close.right <= innerWidth &&
      action.top >= bounds.top - 1 && action.bottom <= bounds.bottom + 1 && body.scrollLeft === 0;
  }, layout.closeTop), "Builder action is reachable by focus while the close button stays visible.");
  await screenshot("resume-match-builder");
  await page.keyboard.press("Escape");
  await returnedTo(match);

  const cover = await getPageButton(l.letterOpen);
  await open(cover, l.letterTitle, l.closeLetter);
  await assertReadable(page, dialog + " .border-dashed");
  assert(await (await getDialogButton(l.copyOriginal)).evaluate(button => button.disabled));
  await (await getDialogButton(l.generate)).click();
  await page.waitForSelector(dialog + ' button[aria-busy="true"]');
  await waitCopy(page, dialog + ' [role="alert"]', l.generateError);
  await assertReadable(page, dialog + ' [role="alert"] span');
  if (width === 390 && theme === "dark" && language === "uk") await screenshot("cover-letter-error");
  assert.doesNotMatch(await page.$eval(dialog, el => el.innerText), /OPAQUE_FIXTURE_ONLY/);
  await (await getDialogButton(l.generate)).click();
  await waitCopy(page, dialog, letterResult.subject);
  await (await getDialogButton(l.translate)).click();
  await waitCopy(page, dialog, translation.translatedSubject);
  await assertReadable(page, dialog + " .bg-info");
  if (width <= 390) {
    assert(await page.$eval('[data-slot="vacancy-analysis-content"]', el => el.scrollHeight > el.clientHeight), "Long letter scrolls inside the modal.");
    const headerTop = await page.$eval(dialog + " header", el => el.getBoundingClientRect().top);
    await page.$eval(dialog + " .bg-info", panel => {
      const scrollBody = panel.closest('[data-slot="vacancy-analysis-content"]');
      scrollBody.scrollTop = scrollBody.scrollHeight;
    });
    await page.waitForFunction(selector => {
      const panel = document.querySelector(selector);
      const scroller = panel?.closest('[data-slot="vacancy-analysis-content"]');
      if (!panel || !scroller) return false;
      const inner = panel.getBoundingClientRect();
      const outer = scroller.getBoundingClientRect();
      return Math.min(inner.bottom, outer.bottom) - Math.max(inner.top, outer.top) >= Math.min(100, inner.height);
    }, {}, dialog + " .bg-info");
    assert.equal(await page.$eval(dialog + " header", el => el.getBoundingClientRect().top), headerTop, "Header and close stay visible when the letter scrolls.");
    if (width === 390 && theme === "dark" && language === "uk") await screenshot("cover-letter-translation");
  }
  await (await getDialogButton(l.copyOriginal)).click();
  await getDialogButton(l.originalCopied);
  await waitCopy(page, dialog + ' [role="alert"]', l.copyRecordError);
  assert.doesNotMatch(await page.$eval(dialog, el => el.innerText), /OPAQUE_FIXTURE_ONLY/);
  assert.equal(await page.evaluate(() => window.fixtureClipboard), letter, "UI calls Clipboard API with the original text, never a real clipboard in this test.");
  await screenshot("cover-letter");
  await (await getDialogButton(l.closeLetter)).click();
  await returnedTo(cover);
  assert.equal(requests.get("/api/ai/resume-match"), 2);
  assert.equal(requests.get("/api/ai/cover-letter"), 2);
  assert.equal(requests.get("/api/ai/cover-letter-translation"), 1);
  assert.equal(requests.get("/api/ai/cover-letter/copy"), 1);
  console.log(JSON.stringify({ width, theme, language, result: "PASS", modalOpenMs, errors }));
  assert.deepEqual(errors, []);
  await page.close();
}

try {
  const origin = await startFixture();
  if (process.argv.includes("--serve")) {
    console.log(`VACANCY_ANALYSIS_FIXTURE_READY ${origin}${pagePath}`);
    await new Promise(done => {
      process.once("SIGINT", done);
      process.once("SIGTERM", done);
      next?.once("exit", done);
    });
  } else {
    assert(browserPath, "Set BROWSER_EXECUTABLE_PATH.");
    if (evidence) mkdirSync(evidence, { recursive: true });
    for (const width of targetWidth ? [targetWidth] : [320, 390, 1440]) {
      for (const theme of targetTheme ? [targetTheme] : ["light", "dark"]) {
        for (const language of targetLanguage ? [targetLanguage] : ["en", "uk"]) {
          browser = await puppeteer.launch({ executablePath: browserPath, headless: true, args: ["--no-sandbox", "--no-zygote", "--disable-dev-shm-usage", "--disable-gpu"] });
          try { await runScenario(origin, width, theme, language); } finally {
            await Promise.race([browser.close().catch(() => {}), new Promise(done => setTimeout(done, 2500).unref())]);
            browser.process()?.kill();
            browser = undefined;
          }
        }
      }
    }
  }
} finally {
  if (next && next.exitCode === null) {
    await new Promise(done => {
      next.once("exit", done);
      next.kill();
      setTimeout(done, 3000).unref();
    });
  }
  rmSync(fixtureDir, { recursive: true, force: true });
}
