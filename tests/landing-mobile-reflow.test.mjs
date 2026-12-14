// Use exact local Next builds only. Optional LANDING_COMPARE_ORIGIN must be the unpatched release.
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import test from "node:test";
import puppeteer from "puppeteer-core";

const configured = process.env.LANDING_TEST_ORIGIN;
const executablePath = process.env.LANDING_CHROMIUM_PATH;
const widths = [320, 360, 390, 430, 1280];
const labels = {
  en: { module: "Module 01 · Vacancy feed", open: "Open menu", status: ["Active", "Available"] },
  uk: { module: "Модуль 01 · Агрегатор вакансій", open: "Відкрити меню", status: ["Активне", "Доступно"] },
};
const isMobile = (width) => width < 640;

function localOrigin(raw) {
  const url = new URL(raw);
  assert.equal(url.protocol, "http:", "Only an isolated loopback Next build is allowed");
  assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(url.hostname));
  assert.equal(url.href, url.origin + "/");
  return url;
}

async function observe(page, origin, width, lang) {
  await page.setViewport({ width, height: 900, deviceScaleFactor: 1 });
  const preload = await page.evaluateOnNewDocument((locale) => {
    localStorage.setItem("job-search-language", locale);
    localStorage.setItem("job-search-theme", "dark");
  }, lang);
  const url = new URL(origin.href);
  url.searchParams.set("reflow_fixture", width + "-" + lang);
  try { await page.goto(url.href, { waitUntil: "domcontentloaded", timeout: 20_000 }); }
  finally { await page.removeScriptToEvaluateOnNewDocument(preload.identifier); }

  await page.waitForFunction((locale, text) => document.documentElement.lang === locale &&
    document.querySelector("#features article")?.textContent.includes(text), { timeout: 15_000 }, lang, labels[lang].module);
  await page.evaluate(() => document.fonts.ready.then(() => true));
  if (isMobile(width)) {
    const menu = await page.$(`header button[aria-label="${labels[lang].open}"]`);
    assert.ok(menu, "Localized mobile menu is present");
    await menu.click();
    await page.waitForSelector("header > nav a[href='#features']", { visible: true, timeout: 5_000 });
  }

  const data = await page.evaluate(({ mobile, status }) => {
    const viewport = document.documentElement.clientWidth;
    const root = document.querySelector("main")?.parentElement;
    const features = document.getElementById("features");
    const cards = [...features.querySelectorAll("article")];
    const header = document.querySelector("header");
    const isVisible = (el) => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility === "visible";
    const nice = (value) => Math.round(value * 10) / 10;
    const errors = [];
    const inBox = (box, boundary) => box.left >= boundary.left - 1 && box.right <= boundary.right + 1;
    const checkBox = (el, boundary, label) => {
      const box = el.getBoundingClientRect();
      if (!isVisible(el) || !box.width || !inBox(box, boundary)) errors.push({ label, left: nice(box.left), right: nice(box.right) });
    };
    const screen = { left: 0, right: viewport };
    function checkText(el, boundary, label) {
      const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let node = walk.nextNode(); node; node = walk.nextNode()) {
        const text = node.textContent.trim();
        const owner = node.parentElement;
        if (!text || !owner || owner.closest(".sr-only, [aria-hidden='true']") || !isVisible(owner)) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        for (const box of range.getClientRects()) {
          if (!box.width) continue;
          let allowed = boundary;
          for (let ancestor = owner; ancestor; ancestor = ancestor.parentElement) {
            const { overflowX } = getComputedStyle(ancestor);
            if (/^(?:hidden|clip|auto|scroll)$/u.test(overflowX)) {
              const rect = ancestor.getBoundingClientRect();
              const left = rect.left + ancestor.clientLeft;
              allowed = { left: Math.max(left, allowed.left), right: Math.min(left + ancestor.clientWidth, allowed.right) };
            }
          }
          if (!inBox(box, allowed)) {
            errors.push({ label, text, left: nice(box.left), right: nice(box.right), limit: nice(allowed.right) });
            break;
          }
        }
      }
    }
    if (document.documentElement.scrollWidth > viewport || document.body.scrollWidth > viewport) {
      errors.push({ label: "document overflow", html: document.documentElement.scrollWidth, body: document.body.scrollWidth });
    }
    if (getComputedStyle(root).overflowX !== "visible") errors.push({ label: "blanket landing overflow clipping" });
    if (document.documentElement.classList.contains("dark")) errors.push({ label: "landing picked up workspace dark theme" });
    if (cards.length !== 4) errors.push({ label: "module count", actual: cards.length });

    cards.forEach((card, i) => {
      const label = `module ${i + 1}`;
      const [copy, preview] = card.children;
      const cardBox = card.getBoundingClientRect();
      const bounds = { left: Math.max(0, cardBox.left), right: Math.min(viewport, cardBox.right) };
      checkBox(card, screen, label);
      checkBox(copy, bounds, label + " copy box");
      checkBox(preview, bounds, label + " preview box");
      checkText(card, bounds, label + " visible copy/preview");
      const click = copy.querySelector("a");
      if (!click) errors.push({ label: label + " CTA absent" });
      else checkBox(click, bounds, label + " CTA");
      const copyBox = copy.getBoundingClientRect();
      const previewBox = preview.getBoundingClientRect();
      if (mobile ? previewBox.top + 1 < copyBox.bottom : (i % 2 === 0 ? previewBox.left < copyBox.right - 1 : copyBox.left < previewBox.right - 1)) {
        errors.push({ label: label + " wrong responsive order" });
      }
      const rows = [...preview.querySelector("[data-native-i18n]").children];
      if (rows.length !== 3) errors.push({ label: label + " preview row count", actual: rows.length });
      rows.forEach((row, j) => {
        checkBox(row, bounds, label + " row " + (j + 1));
        const [icon, text, badge] = row.children;
        const rowBounds = row.getBoundingClientRect();
        for (const cell of [icon, text, badge]) checkBox(cell, rowBounds, label + " row cell");
        if (badge.textContent.trim() !== status[j === 0 ? 0 : 1]) errors.push({ label: label + " wrong status label" });
      });
    });

    const anchors = [...header.querySelectorAll("nav a[href^='#']")].filter(isVisible);
    const expected = ["#problem", "#features", "#workflow", "#faq"];
    if (anchors.map(a => a.getAttribute("href")).join() !== expected.join()) errors.push({ label: "missing navigation anchors" });
    for (const control of [...header.querySelectorAll("a, button, select")].filter(isVisible)) checkBox(control, screen, "navigation control");
    checkText(header, screen, "navigation text");
    if (!expected.every(href => document.getElementById(href.slice(1)))) errors.push({ label: "missing anchor targets" });
    return { width: viewport, scrollWidth: document.documentElement.scrollWidth, errors, background: getComputedStyle(root).backgroundColor };
  }, { mobile: isMobile(width), status: labels[lang].status });
  if (isMobile(width)) {
    await page.locator("header > nav a[href='#features']").click();
    await page.waitForFunction(() => location.hash === "#features", { timeout: 5_000 });
  }
  return { ...data, lang };
}

test("public landing renders full module rows, controls and navigation before/after 320px reflow", { skip: !configured }, async () => {
  assert.ok(executablePath, "Point LANDING_CHROMIUM_PATH at installed Chromium");
  const candidate = localOrigin(configured);
  const baseline = process.env.LANDING_COMPARE_ORIGIN ? localOrigin(process.env.LANDING_COMPARE_ORIGIN) : null;
  const origins = new Set([candidate.origin, baseline?.origin]);
  const browser = await puppeteer.launch({
    executablePath, headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-background-networking", "--disable-component-update", "--no-proxy-server"],
  });
  try {
    const page = await browser.newPage();
    const exceptions = [];
    page.on("pageerror", (error) => exceptions.push(error.message));
    await page.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "dark" }]);
    await page.setRequestInterception(true);
    page.on("request", (request) => {
      const url = new URL(request.url());
      const allowed = origins.has(url.origin) && (url.pathname === "/" || url.pathname.startsWith("/_next/") ||
        ["/jobsearch-mark.jpeg", "/favicon.ico"].includes(url.pathname));
      void (allowed ? request.continue() : request.abort()).catch(() => {});
    });
    const matrix = {};
    for (const [name, origin] of [["before", baseline], ["after", candidate]]) {
      if (!origin) continue;
      matrix[name] = [];
      for (const width of widths) for (const lang of Object.keys(labels)) {
        matrix[name].push(await observe(page, origin, width, lang));
      }
    }
    if (process.env.LANDING_REFLOW_REPORT) writeFileSync(process.env.LANDING_REFLOW_REPORT, JSON.stringify(matrix, null, 2));
    assert.deepEqual(exceptions, []);
    for (const row of matrix.after) {
      assert.equal(row.scrollWidth, row.width, JSON.stringify(row));
      assert.deepEqual(row.errors, [], JSON.stringify(row));
    }
    if (matrix.before) {
      assert.ok(matrix.before.some(row => isMobile(row.width) && row.errors.some(error =>
        error.label === "module 1 visible copy/preview")), "Confirm the original feature text was actually clipped, not just an overflow style difference");
      assert.deepEqual(matrix.after.map(x => x.background), matrix.before.map(x => x.background), "Keep the public landing light theme unchanged");
    }
  } finally { await browser.close(); }
});
