import { browserFixtureArgs } from "./qa-browser-loopback.mjs";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { build } from "esbuild";
import puppeteer from "puppeteer-core";

const documentId = "11111111-1111-4111-8111-111111111111";
const versionId = "22222222-2222-4222-8222-222222222222";
const timestamp = "2026-01-01T00:00:00.000Z";
function saveReceipt(write) {
  const { title, templateId, data } = write.data;
  const audit = { ownerKey: "fixture", createdAt: timestamp, updatedAt: timestamp };
  return JSON.stringify({ document: {
    document: { ...audit, id: documentId, title, templateId, status: "draft", targetRole: null,
      atsScore: null, activeVersionId: versionId, lastAtsCheckId: null },
    activeVersion: { ...audit, id: versionId, documentId, versionName: "Draft save", source: "manual",
      vacancyId: null, data },
  } });
}
const categories = ["parseability", "contact", "structure", "content", "impact", "optimization"]
  .map(id => ({ id, label: id, score: 90, weight: 10, passedChecks: 4, totalChecks: 4 }));
const checks = categories.flatMap(({ id }) => Array.from({ length: 4 }, (_, i) => ({
  id: id + i, category: id, label: id + i, status: "pass", message: "Fixture", recommendation: null,
})));

// Isolated editor: no database writes, real personal data or paid AI calls.
const bundle = await build({
  stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
    import React, { useEffect, useState } from 'react';
    import { createRoot } from 'react-dom/client';
    import { ResumeBuilderEditorPanel } from './src/components/resume-builder/resume-builder-editor-panel';
    import { emptyResumeBuilderData } from './src/features/resume-builder/types';
    import { ResumeBuilderWorkspace } from './src/components/resume-builder/resume-builder-workspace';
    function App() {
      const [draft, setDraft] = useState({ ...emptyResumeBuilderData, workExperience: [{ id: 'exp1', company: 'Test', position: 'QA', startDate: '2020', endDate: '2021', isCurrent: false, location: '', technologies: [], bullets: ['Tested APIs'] }] });
      useEffect(() => { window.testDraft = draft; }, [draft]);
      return <ResumeBuilderEditorPanel documentId="11111111-1111-4111-8111-111111111111" resume={draft} onChange={setDraft} validationMessages={[]} vacancyKeywords={[]} onAddVacancyKeyword={() => {}} />;
    }
    const root = createRoot(document.getElementById('root'));
    root.render(<App />);
    window.mountWorkspace = () => root.render(<ResumeBuilderWorkspace documentId="11111111-1111-4111-8111-111111111111" templateId="ats-classic" title="Test draft" resume={emptyResumeBuilderData} vacancyKeywords={[]} isComparisonSource={false} />);
  ` },
  bundle: true, write: false, platform: "browser", format: "iife", jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
  plugins: [{ name: "isolate-editor", setup(plugin) {
    plugin.onResolve({ filter: /resume-builder-(preview|import)-panel$/ }, args => ({ path: args.path, namespace: "test-stub" }));
    plugin.onResolve({ filter: /providers\/language-provider$/ }, args => ({ path: args.path, namespace: "test-stub" }));
    plugin.onLoad({ filter: /.*/, namespace: "test-stub" }, args => ({ contents: args.path.includes("language-provider") ? 'export const useLanguage = () => ({ t: text => text, language: "en" });' : 'export const ResumeBuilderPreviewPanel = () => null; export const ResumeBuilderImportPanel = () => null;', loader: "js" }));
  } }],
});
const server = createServer((request, response) => {
  response.setHeader("Content-Type", request.url === "/bundle.js" ? "application/javascript" : "text/html");
  response.end(request.url === "/bundle.js" ? bundle.outputFiles[0].contents : '<div id="root"></div><script src="/bundle.js"></script>');
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true, args: browserFixtureArgs });
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", error => { errors.push(error.message); console.error("Fixture page error:",error.message); });
  let aiRequest;
  let mode = "success";
  let delayed;
  let workspace = false;
  const writes = [];
  await page.setRequestInterception(true);
  page.on("request", request => {
    if (new URL(request.url()).origin !== "http://127.0.0.1:"+server.address().port) return void request.abort();
    if (workspace && request.method() === "PUT") { writes.push({ request, data: JSON.parse(request.postData()) }); return; }
    if (workspace && request.url().endsWith("/layout-analysis")) return void request.respond({ status: 200, contentType: "application/json", body: JSON.stringify({ analysis: { pageCount: 1 } }) });
    if (workspace && request.url().endsWith("/ats-check")) return void request.respond({ status: 200, contentType: "application/json", body: JSON.stringify({ atsCheck: { score: 90, status: "excellent", summary: "Test ATS snapshot", goodPoints: [], issues: [], improvements: [], detectedSkills: [], id: null, resumeId: "11111111-1111-4111-8111-111111111111", extractedTextPreview: null, missingRecommendedSkills: [], parsedDataPreview: { emailFound: false, phoneFound: false, linksFound: false, summaryFound: true, skillsFound: false, experienceFound: false, educationFound: false, bulletInspection: [] }, inputHash: "synthetic-ats-check", createdAt: null, updatedAt: null, analysis: { version: "fixture", categories, checks, metrics: { wordCount: 10, estimatedPages: 1, quantifiedBulletCount: 0, bulletCount: 0, actionVerbBulletCount: 0, detectedKeywordCount: 0 } } } }) });
    if (!request.url().endsWith("/ai/bullet")) return void request.continue();
    aiRequest = JSON.parse(request.postData());
    const respond = () => request.respond({ status: mode === "error" ? 503 : 200, contentType: "application/json", body: JSON.stringify(mode === "error" ? { error: "Test AI unavailable" } : { variants: [1, 2, 3].map(i => ({ label: `Choice ${i}`, text: `Documented 32 defects with API checks variant ${i}.` })) }) });
    if (mode === "delay") delayed = respond;
    else void respond();
  });
  await page.goto(`http://127.0.0.1:${server.address().port}`);
  const selector = 'textarea[placeholder="One bullet per line"]';
  await page.waitForSelector(selector);
  const experience = "#resume-section-work-experience";
  assert.equal(await page.$eval(experience, node => Boolean(node.closest("[data-native-i18n]"))), true);
  assert.match(await page.$eval(experience + " details details > summary", node => node.textContent), /^Bullet 1:/);
  assert.equal(await page.$eval(experience, node => node.textContent.includes("Є дієслово дії")), false);
  await page.focus(selector);
  await page.keyboard.press("End");
  await page.keyboard.type(" and documented 12 defects");
  // The source is published before blur, including trailing list separators.
  assert.match(await page.evaluate(() => window.testDraft.workExperience[0].bullets[0]), /12 defects/);
  const skills = 'textarea[placeholder="Comma-separated values"]';
  await page.focus(skills);
  await page.keyboard.type("API testing, ");
  assert.deepEqual(await page.evaluate(() => window.testDraft.skills.testing), ["API testing"]);
  assert.equal(await page.$eval(skills, element => element.value), "API testing, ");
  await page.locator('#resume-section-work-experience details > summary').click();
  await page.locator('#resume-section-work-experience details details > summary').click();
  const evidence = '#resume-section-work-experience details details textarea';
  await page.type(evidence, "Documented 32 defects");
  async function clickText(text) {
    await page.evaluate(text => {
      const button = [...document.querySelectorAll('button')].find(element => element.textContent.includes(text));
      if (!button) throw Error(`Button missing: ${text}`);
      button.click();
    }, text);
  }
  await clickText("Improve with AI");
  await page.waitForFunction(() => document.body.textContent.includes("Choice 1"));
  assert.equal(aiRequest.evidence, "Documented 32 defects");
  assert.match(aiRequest.data.workExperience[0].bullets[0], /12 defects/);
  await clickText("Apply this option");
  await page.waitForFunction(() => window.testDraft.workExperience[0].bullets[0].includes("32 defects"));
  assert.match(await page.$eval(selector, element => element.value), /32 defects/);
  assert.equal(await page.evaluate(() => document.body.textContent.includes("Choice 1")), false, "Applied results must be invalidated");
  mode = "error";
  await clickText("Improve with AI");
  await page.waitForFunction(() => document.body.textContent.includes("Test AI unavailable"));
  mode = "delay";
  await clickText("Improve with AI");
  await page.waitForFunction(() => document.querySelector('details button')?.disabled);
  await page.focus(selector);
  await page.keyboard.type(" changed");
  await new Promise(resolve => setTimeout(resolve, 50));
  if (delayed) await delayed().catch(() => {});
  await new Promise(resolve => setTimeout(resolve, 100));
  assert.equal(await page.evaluate(() => document.body.textContent.includes("Choice 1")), false, "A response for an edited source must not be applied");
  assert.deepEqual(errors, []);
  console.log("Builder UI checks passed: live fields, evidence request, explicit apply, errors, stale AI cancellation");
  workspace = true;
  await page.evaluate(() => window.mountWorkspace());
  const summary = 'textarea[placeholder^="Manual QA Engineer with experience"]';
  await page.waitForSelector(summary);
  await page.type(summary, "Old snapshot");
  await page.waitForSelector('[data-draft-state="saving"]');
  await new Promise(resolve => setTimeout(resolve, 100));
  assert.equal(writes.length, 1);
  await page.type(summary, " latest change");
  await new Promise(resolve => setTimeout(resolve, 1350));
  assert.equal(writes.length, 1, "New writes must wait for the pending save");
  await writes[0].request.respond({ status: 200, contentType: "application/json", body: saveReceipt(writes[0]) });
  await new Promise(resolve => setTimeout(resolve, 100));
  assert.equal(writes.length, 2);
  assert.equal(writes[1].data.data.summary, "Old snapshot latest change");
  assert.equal(await page.$('[data-draft-state="saved"]'), null, "Older save must not mark the newer draft saved");
  await writes[1].request.respond({ status: 200, contentType: "application/json", body: "{}" });
  await page.waitForSelector('[data-draft-state="error"]');
  await clickText("Retry save");
  await page.waitForSelector('[data-draft-state="saving"]');
  await page.locator("#resume-actions").click();
  await page.waitForSelector('[role="dialog"]');
  assert.equal(await page.evaluate(() => [...document.querySelectorAll('[role="dialog"] button')]
    .find(el => el.textContent.includes("Saving"))?.disabled), true);
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => document.activeElement.id === "resume-actions");
  assert.equal(writes.length, 3);
  await writes[2].request.respond({ status: 200, contentType: "application/json", body: saveReceipt(writes[2]) });
  await page.waitForSelector('[data-draft-state="saved"]');
  await page.locator("#resume-actions").click();
  await page.waitForSelector('[role="dialog"]');
  await page.evaluate(() => [...document.querySelectorAll('[role="dialog"] button')]
    .find(el => el.textContent.includes("Run ATS check")).click());
  await page.waitForFunction(() => document.activeElement.id === "resume-tab-ats");
  assert.equal(await page.$eval("#resume-panel-ats", panel => panel.hidden), false);
  assert.equal(await page.$eval("#resume-panel-edit", panel => panel.hidden), true);
  await page.waitForFunction(() => document.body.textContent.includes("Test ATS snapshot"));
  await page.evaluate(() => [...document.querySelectorAll('[role="tab"]')].find(el => el.textContent.trim() === "Edit").click());
  await page.type(summary, " updated after ATS");
  await page.evaluate(() => [...document.querySelectorAll('button')].find(element => element.textContent.trim() === "ATS").click());
  await page.waitForFunction(() => document.body.textContent.includes("The resume or template changed"));
  assert.equal(await page.evaluate(() => document.body.textContent.includes("Test ATS snapshot")), false);
  assert.deepEqual(errors, []);
  console.log("Workspace UI checks passed: serialized autosave, receipts/retry, focus, newest snapshot, ATS invalidation");
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
