// CHROME_PATH=/path/to/chromium node --test scripts/test-application-dialog-theme-ui.mjs
// Exercise real dialogs, portal selects, localization and compiled styles. No server or application data.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { after, before, test } from "node:test";
import tailwind from "@tailwindcss/postcss";
import { build } from "esbuild";
import postcss from "postcss";
import puppeteer from "puppeteer-core";

let browser, css, script;
const errors = [];
before(async () => {
  const contents = `
    import { createRoot } from "react-dom/client";
    import { useEffect } from "react";
    import { LanguageProvider, useLanguage } from "./src/components/providers/language-provider";
    import { ManualApplicationButton } from "./src/components/applications/manual-application-button";
    import { ApplicationActionButton } from "./src/components/applications/application-action-button";
    function Fixture() {
      const { setLanguage } = useLanguage();
      useEffect(() => setLanguage(window.locale), []);
      return <>
        <div id="manual"><ManualApplicationButton /></div>
        <div id="vacancy"><ApplicationActionButton vacancyId="example" /></div>
        <div id="edit"><ApplicationActionButton vacancyId="example" application={{
          vacancyId: "example", applicationDate: "2026-05-25T12:00:00Z", responseStatus: "screening", notes: "Example"
        }}/></div>
      </>;
    }
    window.fetch = async () => new Response(JSON.stringify({ error: "Could not save application." }), { status: 422 });
    createRoot(document.querySelector("main")).render(<LanguageProvider><Fixture /></LanguageProvider>);
  `;
  script = (await build({
    stdin: { contents, resolveDir: process.cwd(), loader: "tsx" },
    bundle: true, write: false, jsx: "automatic", define: { "process.env.NODE_ENV": '"production"' },
    plugins: [{ name: "offline", setup(ctx) {
      ctx.onResolve({ filter: /^next\/navigation$/ }, ({ path }) => ({ path, namespace: "fixture" }));
      ctx.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({ contents: "export const useRouter = () => ({ refresh() {} });" }));
    } }],
  })).outputFiles[0].text;
  const from = resolve("src/app/globals.css");
  css = (await postcss([tailwind({ optimize: false })]).process(readFileSync(from, "utf8"), { from })).css;
  browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
});
after(async () => {
  await browser?.close();
  assert.deepEqual(errors, []);
});

function audit(dark) {
  // Composite OKLCH and translucent layers in the browser before measuring sRGB contrast.
  const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  function paint(color) {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 1, 1);
    return ctx.getImageData(0, 0, 1, 1).data.slice(0, 3).reduce((sum, value, i) => {
      const c = value / 255;
      return sum + [0.2126, 0.7152, 0.0722][i] * (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
    }, 0);
  }
  const contrast = (a, b) => (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
  const dialog = document.querySelector('[role="dialog"]');
  const issues = [];
  const controls = 'input:not([type="hidden"],[aria-hidden]),textarea,button';
  for (const el of [dialog, ...dialog.querySelectorAll('[data-slot],label>span,[role="alert"],' + controls),
    ...document.querySelectorAll('[role="option"]')]) {
    if (!el.getClientRects().length) continue;
    const label = el.dataset.slot || el.getAttribute("role") || el.tagName;
    const rect = el.getBoundingClientRect();
    if (rect.left < -1 || rect.right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 1)
      issues.push(label + " clips");
    const style = getComputedStyle(el);
    const backgrounds = [];
    for (let node = el; node; node = node.parentElement) backgrounds.unshift(getComputedStyle(node).backgroundColor);
    const layers = backgrounds.map(paint);
    const bg = layers.at(-1);
    if ((el === dialog || el.matches("input,textarea,[role=combobox]")) && (bg < .5) !== dark)
      issues.push(label + " wrong theme");
    const fg = paint(el.placeholder && !el.value ? getComputedStyle(el, "::placeholder").color : style.color);
    if (contrast(fg, bg) < 4.5) issues.push(label + " low contrast");
    if (el.matches(controls) && el.matches(":focus-visible")) {
      const ring = paint(style.outlineColor);
      if (style.outlineStyle !== "solid" || parseFloat(style.outlineWidth) < 2 || contrast(ring, layers.at(-2)) < 3)
        issues.push(label + " weak keyboard focus");
    }
    if (matchMedia("(pointer:coarse)").matches && el.matches(controls) && el.offsetHeight < 44)
      issues.push(label + " short target");
  }
  return issues;
}

for (const width of [320, 390, 1440]) for (const locale of ["uk", "en"]) for (const theme of ["dark", "light"]) {
  test(`application dialogs: ${width} ${locale} ${theme}`, async t => {
    const page = await browser.newPage();
    t.after(() => page.close());
    page.setDefaultTimeout(4000);
    page.on("pageerror", e => errors.push(e.message));
    await page.setRequestInterception(true);
    page.on("request", request => {
      if (request.url().startsWith("data:")) return request.continue();
      errors.push(request.url());
      return request.abort();
    });
    await page.setViewport({ width, height: width === 320 ? 568 : 844, isMobile: width < 640, hasTouch: width < 640 });
    await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
    await page.setContent(`<!DOCTYPE html><html class="${theme}"><meta name="viewport" content="width=device-width,initial-scale=1"><main></main></html>`);
    await page.addStyleTag({ content: css });
    await page.evaluate(lang => { window.locale = lang; }, locale);
    await page.addScriptTag({ content: script });
    await page.waitForFunction(() => document.documentElement.lang === window.locale && document.querySelector("#manual button"));
    for (const entry of ["manual", "vacancy", "edit"]) {
      await page.click("#" + entry + " button");
      const title = entry === "edit" ? ["Редагувати відгук", "Edit Application"] : ["Додати відгук", "Add Application"];
      await page.waitForFunction(text => document.querySelector('[data-slot="dialog-title"]')?.textContent === text, {}, title[locale === "uk" ? 0 : 1]);
      await page.waitForFunction(() => {
        const dialog = document.querySelector('[role="dialog"]');
        return !dialog.hasAttribute("data-starting-style") && getComputedStyle(dialog).opacity === "1";
      });
      if (process.env.APPLICATION_DIALOG_SCREENSHOTS)
        await page.screenshot({ path: resolve(process.env.APPLICATION_DIALOG_SCREENSHOTS, `${width}-${locale}-${theme}-${entry}.png`) });
      assert.deepEqual(await page.evaluate(audit, theme === "dark"), [], entry);
      await page.keyboard.press("Tab");
      await page.waitForSelector('[role="dialog"] :focus-visible');
      assert.deepEqual(await page.evaluate(audit, theme === "dark"), [], entry + " keyboard focus");
      const selects = await page.$$('[role="dialog"] [role="combobox"]');
      assert.equal(selects.length, entry === "manual" ? 3 : 1);
      for (const select of selects) {
        await select.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
        await select.focus();
        await page.keyboard.press("Enter");
        await page.waitForFunction(el => el.getAttribute("aria-expanded") === "true" && document.querySelector('[role="option"]:focus')?.offsetWidth > 0, {}, select);
        if (process.env.APPLICATION_DIALOG_SCREENSHOTS)
          await page.screenshot({ path: resolve(process.env.APPLICATION_DIALOG_SCREENSHOTS, `${width}-${locale}-${theme}-${entry}-menu.png`) });
        assert.deepEqual(await page.evaluate(audit, theme === "dark"), [], entry + " dropdown");
        await page.keyboard.press("Escape");
        await page.waitForFunction(el => el.getAttribute("aria-expanded") === "false" && !document.querySelector('[role="option"]:focus'), {}, select);
      }
      const save = (await page.$$('[data-slot="dialog-footer"] button')).at(-1);
      await save.focus();
      assert.deepEqual(await page.evaluate(audit, theme === "dark"), [], entry + " save focus");
      await page.keyboard.press("Enter");
      await page.waitForSelector('[role="alert"]');
      assert.deepEqual(await page.evaluate(audit, theme === "dark"), [], entry + " error");
      await page.keyboard.press("Escape");
      await page.waitForSelector('[role="dialog"]', { hidden: true });
    }
  });
}
