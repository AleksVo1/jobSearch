import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import ts from "typescript";
const require = createRequire(import.meta.url);
const mocks = {};
function load(path, extra = {}) {
  const mod = { exports: {} };
  const code = ts.transpileModule(readFileSync(new URL(path, import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
  vm.runInNewContext(code, { module: mod, exports: mod.exports, require: id => Object.hasOwn(extra, id) ? extra[id] : Object.hasOwn(mocks, id) ? mocks[id] : require(id), console, Date, Map, Set, Error, URL, Request, TextDecoder, Response });
  return mod.exports;
}
const recruiting = load("../src/features/hr-agent/recruiting.ts");
const textTools = load("../src/features/hr-agent/text.ts");
const hrSkills = load("../src/features/hr-agent/hr-skills.ts");
mocks["./hr-skills"] = hrSkills; mocks["@/features/hr-agent/hr-skills"] = hrSkills;
mocks["./recruiting"] = recruiting; mocks["./text"] = textTools;
const domain = load("../src/features/hr-agent/resume-audit.ts");

// Exercise the real deterministic audit over local fixtures. No provider,
// credentials, production database or general analysis is involved.
export function reviewFixture({ resume, vacancies }, input) {
  const job = vacancies.find(item => item.id === input.selectedVacancyId);
  const description = job?.description ?? input.externalVacancyText;
  return domain.buildHrResumeAudit({
    language: input.language, description, text: resume.text,
    resume: { source: resume.source, title: resume.title, id: resume.id, updatedAt: resume.updatedAt },
    vacancy: { id: job?.id ?? null, title: job?.title ?? description.trim().split(/\r?\n/)[0].trim().slice(0, 160) },
    cases: [], inputHash: "fixture-audit-hash",
  });
}

export async function action(page, name) {
  const selector = '[data-hr-action="' + name + '"]';
  await page.waitForSelector(selector);
  await page.$eval(selector, node => {
    const tools = node.closest("details");
    if (tools) tools.open = true;
    node.scrollIntoView({ block: "center", behavior: "instant" });
  });
  await page.waitForFunction(selector => {
    const node = document.querySelector(selector);
    return !!node && node.getClientRects().length > 0 && !node.disabled;
  }, {}, selector);
  await page.click(selector);
}

export async function runReview(page, id) {
  await page.waitForFunction(id => [...document.querySelectorAll("#hr-vacancy option")].some(option => option.value === id), {}, id);
  await page.select("#hr-vacancy", id);
  await action(page, "check");
  await page.waitForSelector('[data-hr-screen="review"]', { visible: true });
}

export async function chooseBuilder(page, builderId) {
  await action(page, "change-resume");
  await page.select("#hr-resume", builderId);
  await page.waitForFunction(id => document.querySelector("#hr-resume")?.value === id &&
    !document.querySelector('[data-hr-action="check"]')?.disabled, {}, builderId);
}

export async function setSubmittedAt(page, timestamp = "2025-01-04T08:30") {
  await page.$eval('[data-testid="hr-submission-panel"] input[type="datetime-local"]', (node, value) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(node, value);
    node.dispatchEvent(new Event("input", { bubbles: true }));
    node.dispatchEvent(new Event("change", { bubbles: true }));
  }, timestamp);
}

// A green HTTP response is not a saved submission. This runs with the existing
// Chromium HR suite, independently of browser, database and AI configuration.
export function verifyReviewGuards(assert) {
  const { validReview, matchesReceipt, hrFailure } = load("../src/components/hr-agent/hr-response.ts");
  const { findings, letterStarter, skillName } = load("../src/features/hr-agent/review-flow.ts");
  const id = n => String(n).repeat(8) + "-1111-4111-8111-111111111111";
  const resume = { id: id(1), versionId: id(2), kind: "builder", hash: "a".repeat(64), text: "Current draft" };
  const vacancy = { id: id(3), title: "Test role", companyName: "Synthetic", description: "A description", manual: false, url: null };
  const context = { resume, vacancy, reviewHash: "b".repeat(64) };
  const sentAt = "2026-10-01T10:00:37.123Z";
  const answers = [{ question: "What did you verify?", answer: "The checkout." }];
  const snapshot = { id: id(5), applicationId: id(4), resume, vacancy, answers, sentAt };
  const href = "/applications/" + snapshot.applicationId;
  const accepted = data => matchesReceipt(data, context, sentAt, answers);
  assert(validReview(context));
  assert(accepted({ snapshot, href }));
  assert(!accepted({ href }));
  assert(!accepted({ href: "/applications/" + id(6), snapshot }));
  for (const mismatch of [
    { id: null }, { sentAt: "2026-10-02T10:00:37.123Z" }, { vacancy: { ...vacancy, id: id(7) } },
    { answers: [] }, { answers: [{ ...answers[0], answer: "Another answer" }] },
    { resume: { ...resume, id: id(8) } }, { resume: { ...resume, versionId: id(8) } },
    { resume: { ...resume, hash: "c".repeat(64) } }, { resume: { ...resume, text: "Changed" } },
  ]) assert(!accepted({ href, snapshot: { ...snapshot, ...mismatch } }));
  assert(matchesReceipt({ href, snapshot: { ...snapshot, vacancy: { ...vacancy, manual: true } } },
    { ...context, vacancy: { ...vacancy, manual: true, id: null } }, sentAt, answers));
  for (const status of [401, 403, 429]) assert.match(hrFailure(status, "Rate limit exceeded.", "uk", "fallback"), /[а-яіїєґ]/iu);
  assert.equal(skillName("Functional testing", "uk"), "Функціональне тестування");
  for (const text of ["I did not use Postman.", "I have not used Postman.", "I haven’t used Postman.", "I’ve never used Postman."]) {
    const audit = reviewFixture({ resume: { ...resume, source: "uploaded", text: "Experience\n- " + text }, vacancies: [] },
      { language: "en", externalVacancyText: "Use Postman for testing the checkout flow." });
    assert.equal(findings(audit).find(row => row.item.skill === "Postman")?.finding, "negative", text);
  }
  for (const [language, text] of [
    ["en", "I tested checkout. My manager used Postman."],
    ["uk", "Я перевіряла оформлення, а керівник використовував Postman."],
    ["en", "I tested checkout. Postman was used by my QA lead."],
    ["uk", "Я перевіряла оформлення, а QA Lead використовував Postman."],
  ]) {
    const audit = reviewFixture({ resume: { ...resume, source: "uploaded", text: "Experience\n- " + text }, vacancies: [] },
      { language, externalVacancyText: "Use Postman for testing the checkout flow." });
    const rows = findings(audit);
    assert(rows.length && rows.every(row => row.finding !== "example"), text);
    assert(!letterStarter("Test role", rows, language).text.includes("Postman"));
  }
}
