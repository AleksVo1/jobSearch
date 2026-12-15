// CHROME_PATH=/path/to/chromium node --test scripts/test-notifications-theme-ui.mjs
// Render the notifications route, real controls and compiled workspace styles without a database or network.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { after, before, test } from "node:test";
import { build } from "esbuild";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
import puppeteer from "puppeteer-core";

const fixtures = {
  "next/link": 'export default "a";',
  "next/cache": "export function revalidatePath(path) { window.actions.push(path); }",
  "@/components/providers/language-provider": "export const useLanguage = () => ({ language: document.documentElement.lang });",
  "@/server/services/notification-service": `
    export const NOTIFICATION_SEARCH_LIMIT = 200;
    export const markNotificationRead = async id => window.actions.push("read:" + id);
    export const hideNotification = async id => window.actions.push("hide:" + id);
    export async function listNotifications({ search, page }) {
      const first = {
        id: "first", type: "new_relevant_vacancy", title: "Mobile QA Engineer",
        message: "A new matching vacancy was found at Example.",
        createdAt: new Date(Date.now() - 3600000), vacancyUrl: "https://example.invalid/1", isRead: false
      };
      const long = "Example".repeat(18);
      const items = search ? [] : [
        first,
        { ...first, id: "second", title: "Software Tester", isRead: true, vacancyUrl: "javascript:void(0)" },
        { ...first, id: "third", title: long, message: long, type: long, vacancyUrl: null },
      ];
      return { items, search, total: search === "empty" ? 0 : 537, unreadCount: 537,
        page, totalPages: search ? 1 : 54, invalidSearch: search === "invalid" };
    }
  `,
};

let browser, script, css;
const errors = [];
before(async () => {
  const entry = `
    import { createRoot } from "react-dom/client";
    import Page from "./src/app/notifications/page";
    const root = createRoot(document.querySelector("main"));
    window.actions = [];
    window.show = async search => root.render(await Page({ searchParams: { search, status: "all", sort: "newest", page: "2" } }));
    window.show("");
  `;
  script = (await build({
    stdin: { contents: entry, resolveDir: process.cwd(), loader: "tsx" },
    bundle: true, write: false, format: "iife", jsx: "automatic", target: "es2022",
    define: { "process.env.NODE_ENV": '"production"' },
    plugins: [{ name: "offline", setup(ctx) {
      ctx.onResolve({ filter: /.*/ }, ({ path }) => Object.hasOwn(fixtures, path) ? { path, namespace: "fixture" } : undefined);
      ctx.onLoad({ filter: /.*/, namespace: "fixture" }, ({ path }) => ({ contents: fixtures[path] }));
    } }],
  })).outputFiles[0].text;
  const from = resolve("src/app/globals.css");
  css = (await postcss([tailwind({ optimize: false })]).process(readFileSync(from, "utf8"), { from })).css;
  browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH, headless: true,
    args: ["--no-sandbox", "--disable-background-networking", "--disable-dev-shm-usage"],
  });
});
after(async () => {
  await browser?.close();
  assert.deepEqual(errors, []);
});

// Let Chromium resolve OKLCH and alpha-blended backgrounds to sRGB before measuring contrast.
function audit(focusOnly = false) {
  const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  function luminance() {
    return ctx.getImageData(0, 0, 1, 1).data.slice(0, 3).reduce((sum, value, i) => {
      const c = value / 255;
      return sum + [0.2126, 0.7152, 0.0722][i] * (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
    }, 0);
  }
  function paint(color) {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 1, 1);
  }
  let minContrast = Infinity;
  const failures = [];
  if (focusOnly) {
    const control = document.activeElement;
    const { outlineColor, outlineStyle, outlineWidth, outlineOffset } = getComputedStyle(control);
    const backgrounds = [];
    for (let node = control.parentElement; node; node = node.parentElement) backgrounds.unshift(getComputedStyle(node).backgroundColor);
    backgrounds.forEach(paint);
    const bg = luminance();
    paint(outlineColor);
    const fg = luminance();
    const ratio = (Math.max(fg, bg) + .05) / (Math.min(fg, bg) + .05);
    return {
      ratio, outlineStyle, outlineWidth, outlineOffset, label: control.getAttribute("aria-label") ?? control.textContent.trim(),
      focusVisible: control.matches(":focus-visible"),
    };
  }
  for (const element of document.querySelectorAll("main, main *:not(svg, svg *, input)")) {
    const { left, right, height } = element.getBoundingClientRect();
    if (!height) continue;
    const label = element.dataset.slot || element.textContent.slice(0, 20);
    if (left < -1 || right > innerWidth + 1 || element.scrollWidth > element.clientWidth + 1 && element.clientWidth)
      failures.push("overflow: " + label);
    if (element.matches('[data-slot="card-footer"] :is(a,button)') && matchMedia("(pointer:coarse)").matches && height < 44)
      failures.push("touch target: " + label);
    if (![...element.childNodes].some(n => n.nodeType === Node.TEXT_NODE && n.textContent.trim())) continue;
    const backgrounds = [];
    for (let node = element; node; node = node.parentElement) backgrounds.unshift(getComputedStyle(node).backgroundColor);
    backgrounds.forEach(paint);
    const bg = luminance();
    paint(getComputedStyle(element).color);
    const fg = luminance();
    const ratio = (Math.max(fg, bg) + .05) / (Math.min(fg, bg) + .05);
    if (ratio < 4.5) failures.push("contrast: " + label + " " + ratio.toFixed(2));
    minContrast = Math.min(minContrast, ratio);
  }
  const surface = document.querySelector("#notification-list > :first-child");
  if (getComputedStyle(surface).backgroundColor !== getComputedStyle(document.querySelector("aside form")).backgroundColor)
    failures.push("notification and filter surfaces differ");
  return { failures, minContrast };
}

for (const width of [320, 390, 1440]) for (const lang of ["uk", "en"]) for (const theme of ["dark", "light"]) {
  test(`${width} ${lang} ${theme} notifications: contrast, layout, filters, read, hide and empty states`, async t => {
    const page = await browser.newPage();
    t.after(() => page.close());
    page.setDefaultTimeout(5000);
    page.on("pageerror", error => errors.push(error.message));
    await page.setRequestInterception(true);
    page.on("request", request => { errors.push(request.url()); return request.abort(); });
    await page.setViewport({ width, height: 900, isMobile: width < 640, hasTouch: width < 640 });
    await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
    await page.setContent(`<!DOCTYPE html><html lang="${lang}" class="${theme}"><meta name="viewport" content="width=device-width,initial-scale=1">
      <main class="min-w-0 px-4 pb-10 pt-5 sm:px-6 lg:px-8 lg:pt-6" style="margin-left:${width >= 768 ? "14.5rem" : "0"}"></main></html>`);
    await page.addStyleTag({ content: css });
    await page.addScriptTag({ content: script });
    await page.waitForSelector('aside [role="combobox"]');
    const first = '#notification-list > [data-slot="card"]:first-child';
    await page.waitForSelector(first);
    if (process.env.NOTIFICATION_SCREENSHOTS)
      await page.screenshot({ path: resolve(process.env.NOTIFICATION_SCREENSHOTS, `${width}-${lang}-${theme}.png`), fullPage: true });
    const report = await page.evaluate(audit);
    t.diagnostic("Minimum text contrast " + report.minContrast.toFixed(2));
    assert.deepEqual(report.failures, []);
    const heights = await page.$$eval(first + " button", buttons => buttons.map(el => el.clientHeight));
    assert.equal(heights[0], heights[1], "Wrapped actions must remain aligned");
    const text = await page.$eval(first, e => e.textContent);
    assert.match(text, lang === "uk" ? /Непрочитано.*Знайдено.*тому/ : /Unread.*A new matching vacancy.*ago/);
    assert.deepEqual(await page.$eval(first + " a", a => [a.href, a.target, a.rel]), ["https://example.invalid/1", "_blank", "noopener noreferrer"]);
    assert.equal(await page.$$eval("#notification-list a[target]", links => links.length), 1);
    assert.equal(await page.$$eval('#notification-list > :nth-child(2) button', b => b.length), 1);
    assert.deepEqual(await page.$eval("aside form", form => Object.fromEntries(new FormData(form))), { search: "", status: "all", sort: "newest" });
    // Drive real keyboard focus from search through the controls; CSS alone doesn't prove focus visibility.
    const focusTargets = 'aside form button[type="submit"], aside form a, [data-slot="card-footer"] :is(a,button), #notification-list nav a';
    const targets = await page.$$eval(focusTargets, elements => elements.map(e => e.getAttribute("aria-label") ?? e.textContent.trim()));
    const focused = [];
    for (let n = 0; n < 20 && focused.length < targets.length; n++) {
      await page.keyboard.press("Tab");
      if (!await page.evaluate(selector => document.activeElement.matches(selector), focusTargets)) continue;
      await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
      const focus = await page.evaluate(audit, true);
      assert.equal(focus.focusVisible, true, focus.label);
      assert.equal(focus.outlineStyle, "solid", focus.label);
      assert.ok(parseFloat(focus.outlineWidth) >= 2 && parseFloat(focus.outlineOffset) >= 2, focus.label);
      assert.ok(focus.ratio >= 3, `${focus.label} focus contrast ${focus.ratio.toFixed(2)}`);
      focused.push(focus);
    }
    assert.deepEqual(focused.map(focus => focus.label), targets);
    t.diagnostic("Minimum outline contrast " + Math.min(...focused.map(focus => focus.ratio)).toFixed(2));
    for (const button of await page.$$(first + " button")) await button.click();
    await page.waitForFunction(() => window.actions.length === 4);
    assert.deepEqual(await page.evaluate(() => window.actions), ["read:first", "/notifications", "hide:first", "/notifications"]);
    for (const [mode, label] of [
      ["empty", lang === "uk" ? "Сповіщень поки немає" : "No notifications yet"],
      ["filtered", lang === "uk" ? "За цими фільтрами" : "No notifications match"],
      ["invalid", lang === "uk" ? "Некоректний запит" : "Invalid search"],
    ]) {
      await page.evaluate(mode => window.show(mode), mode);
      await page.waitForFunction(label => document.querySelector("#notification-list").textContent.includes(label), {}, label);
      assert.deepEqual((await page.evaluate(audit)).failures, []);
    }
  });
}
