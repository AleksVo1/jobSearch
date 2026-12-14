import { browserFixtureArgs, loopbackTarget } from "./qa-browser-loopback.mjs";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import puppeteer from "puppeteer-core";

const target = loopbackTarget(process.argv[2] || "http://localhost:3006/hr-agent");
const executablePath = process.env.BROWSER_EXECUTABLE_PATH || ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/chromium", "/usr/bin/google-chrome"].find(existsSync);
if (!executablePath) throw new Error("Set BROWSER_EXECUTABLE_PATH to run the recruiting UI smoke test.");
const resumeId = "11111111-1111-4111-8111-111111111111";
const jobId = "22222222-2222-4222-8222-222222222222";
const caseId = "33333333-3333-4333-8333-333333333333";
let auditRequests = [], failAudit = false;
let records = [], writes = [], xrayRequests = [], answerRequests = [], failAnswer = false, failCaseRefresh = false;
const context = { ai: { configured: true, model: "configured-model" }, builderResumes: [], resume: { id: resumeId, title: "Selected QA.pdf", text: "QA Engineer with API testing experience", source: "uploaded", updatedAt: "2026-01-01T00:00:00Z", atsState: "missing", atsScore: null, ats: null, builderDocumentId: null, linkedinUrl: "" }, vacancies: [{ id: jobId, title: "QA Engineer", companyName: "Test employer", description: "Requirements: API testing. Follow issues through retesting.", source: "djinni", url: "https://example.test/job", publishedAt: null }], applications: { total: 0, noResponse: 0, replied: 0, rejected: 0, offers: 0, responseRate: null, recommendations: [] }, appliedVacancyIds: [], warnings: [] };
const analysis = { id: "analysis-id", inputHash: "hash", promptVersion: "test", generatedAt: new Date().toISOString(), language: "en", model: "test", vacancy: { id: jobId, title: "QA Engineer" }, resume: { id: resumeId, source: "uploaded", updatedAt: context.resume.updatedAt }, verdict: "review_required", summary: "Verify API behavior and follow defects through retesting.", knockoutFactors: [{ requirement: "API testing", evidence: "Requirements: API testing.", candidateStatus: "unknown", note: "Confirm the scope with the recruiter." }], hiddenPains: [{ hypothesis: "The team may need ownership of defect retesting.", evidence: "Follow issues through retesting.", verifyQuestion: "Who follows fixes through retesting?" }], criteria: [{ criterion: "API testing", priority: "must", weight: 100, evidence: "Requirements: API testing.", candidateEvidence: "QA Engineer with API testing experience", candidateStatus: "supported" }], positioning: [{ advice: "Show how you retested a fix.", vacancyEvidence: "Follow issues through retesting.", resumeEvidence: "API testing experience" }], warnings: ["This is not the employer's internal scorecard."] };
const answer = { status: "ready", question: "How do you investigate an API defect?", shortAnswer: "I compare the API response with the expected result. I documented the mismatch and retested the fix.", longAnswer: "I investigate the response and compare it with the expected result. In this case, I documented the mismatch in Postman. I reported the exact steps and retested the corrected response. The fix was verified before the release.", selectedCaseIds: [caseId], evidence: [{ caseId, field: "action", quote: "I compared the response in Postman and documented the mismatch." }, { caseId, field: "result", quote: "The fix was verified before the release." }], reason: null, generatedAt: new Date().toISOString(), model: "test", draftLanguage: "en", inputHash: "hash" };
const audit = { version: "test", generatedAt: new Date().toISOString(), inputHash: "audit-hash", language: "en", resume: { id: resumeId, title: "Selected QA.pdf", source: "uploaded", updatedAt: null }, vacancy: { id: jobId, title: "QA Engineer" }, skills: [{ skill: "SQL", priority: "must", status: "skills_only", jobEvidence: "SQL for data validation.", resumeEvidence: "SQL, Postman", caseSuggestions: [] }], top: { targetTitle: "QA Engineer", titleFound: true, yearsEvidence: "3 years", summary: "QA Engineer with 3 years of experience.", summaryInWindow: true, preview: ["QA Engineer", "Summary", "QA Engineer with 3 years of experience."], prioritySkills: [{ skill: "SQL", inSummary: false }], firstBullets: [{ text: "Tested API in Postman.", skills: [] }] }, impact: { total: 1, complete: 0, quantified: 0, ratio: 0, bullets: [{ text: "Tested API in Postman.", line: 10, action: true, tool: true, result: false, quantified: false }] }, parser: { mode: "extracted_text", headings: ["summary", "skills", "experience"], missingHeadings: ["education"], suspiciousLines: [], corruptedCharacters: 0, dateFormats: ["MM/YYYY"], preview: "QA Engineer\nSummary\nSkills: SQL\nExperience\n- Tested API in Postman." }, warnings: ["limited_vocabulary", "text_layout"] };
const browser = await puppeteer.launch({ executablePath, headless: true, args: browserFixtureArgs });
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.evaluateOnNewDocument(() => { if (!localStorage.getItem("job-search-language")) localStorage.setItem("job-search-language", "en"); });
  await page.setRequestInterception(true);
  page.on("request", request => {
    const url = new URL(request.url());
    if (url.origin !== target.origin) return void request.abort();
    const path = url.pathname;
    if (!path.startsWith("/api/hr-agent")) return void (path.startsWith("/api/") ? request.abort() : request.continue());
    const body = request.postData() ? JSON.parse(request.postData()) : null;
    let status = 200, output;
    if (path === "/api/hr-agent") output = context;
    else if (path === "/api/hr-agent/cases") {
      if (request.method() === "POST") { writes.push(body); records.push({ ...body, id: caseId, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }); status = 201; output = { case: records[0] }; }
      else if (failCaseRefresh) { status = 503; output = { error: "Case refresh failed." }; }
      else output = { cases: records };
    } else if (path === `/api/hr-agent/cases/${caseId}`) {
      writes.push(body || { deleted: true });
      if (request.method() === "DELETE") { records = []; output = { deleted: true }; }
      else { records[0] = { ...records[0], ...body, updatedAt: "2026-02-01T00:00:00Z" }; output = { case: records[0] }; }
    } else if (path === "/api/hr-agent/resume-audit") { auditRequests.push(body); if (failAudit) { status = 503; output = { error: "Audit source unavailable." }; } else output = { audit: { ...audit, language: body.language } }; }
    else if (path === "/api/hr-agent/xray") { xrayRequests.push(body); output = { analysis }; }
    else if (path === "/api/hr-agent/prescreen") {
      answerRequests.push(body);
      if (failAnswer) { status = 422; output = { error: "Unsupported facts were rejected.", code: "validation" }; }
      else output = { answer: records.length ? answer : { ...answer, status: "needs_case", shortAnswer: "", longAnswer: "", evidence: [], selectedCaseIds: [], reason: "Add a real case first." } };
    } else output = {};
    void request.respond({ status, contentType: "application/json", body: JSON.stringify(output) });
  });
  await page.setViewport({ width: 1440, height: 1000 });
  await page.goto(target.href, { waitUntil: "networkidle0" });
  async function button(text) {
    await page.waitForFunction(text => [...document.querySelectorAll("button")].some(n => n.textContent.includes(text) && !n.disabled), {}, text);
    for (const element of await page.$$("button")) if ((await element.evaluate(n => n.textContent)).includes(text)) { await element.evaluate(n => n.scrollIntoView({ block: "center", behavior: "instant" })); await element.click(); return; }
    throw new Error(`Missing button ${text}`);
  }
  async function field(labelText, value) {
    const handle = await page.evaluateHandle(labelText => [...document.querySelectorAll("label")].find(n => n.textContent.includes(labelText))?.querySelector("input,textarea,select"), labelText);
    const element = handle.asElement(); assert(element, `Missing field ${labelText}`);
    if (await element.evaluate(n => n.tagName === "SELECT")) await element.select(value);
    else { await element.evaluate(n => n.scrollIntoView({ block: "center", behavior: "instant" })); await element.click({ clickCount: 3 }); await element.type(value); }
  }
  await page.waitForFunction(() => document.body.innerText.includes("Job workspace"));
  assert.equal(await page.$eval("button[aria-controls=recruiting-panel-0]", n => n.getAttribute("aria-selected")), "true");
  await field("Job from Database", jobId);
  await button("Analyze job");
  await page.waitForFunction(() => document.body.innerText.includes("Clarify requirements first"));
  assert.equal(xrayRequests[0].resumeId, resumeId);
  assert.equal(xrayRequests[0].selectedVacancyId, jobId);
  assert.equal(xrayRequests[0].resumeBuilderDocumentId, undefined);
  assert((await page.$eval("#recruiting-panel-0", n => n.innerText)).includes("Hypotheses based on the wording"));
  assert((await page.$eval("#recruiting-panel-0", n => n.innerText)).includes("Requirements: API testing."));
  await button("2 · Resume audit"); await button("Audit resume against job");
  await page.waitForFunction(() => document.querySelector('[data-testid="resume-evidence-audit"]').innerText.includes("Skill without a recognized example of use"));
  assert.equal(auditRequests[0].resumeId, resumeId); assert.equal(auditRequests[0].selectedVacancyId, jobId);
  assert.equal(auditRequests[0].resumeBuilderDocumentId, undefined);
  await button("4 · Case bank");
  assert(!await page.evaluate(() => document.body.innerText.includes("Skill without a recognized example of use")), "Audit is hidden on a different step");
  await button("2 · Resume audit");
  assert(await page.evaluate(() => document.body.innerText.includes("Skill without a recognized example of use")), "A completed audit must survive navigation to the case bank and back");
  assert.equal(auditRequests.length, 1, "Reopening the audit must not reissue the request");
  failAudit = true; await button("Refresh resume audit");
  await page.waitForFunction(() => document.querySelector('[data-testid="resume-evidence-audit"]').innerText.includes("Audit source unavailable."));
  assert(!(await page.$eval('[data-testid="resume-evidence-audit"]', n => n.innerText)).includes("Skill without a recognized example of use")); failAudit = false;
  await button("5 · Pre-screening");
  await field("Employer's question", answer.question);
  await button("Prepare short and detailed answers");
  await page.waitForFunction(() => document.body.innerText.includes("Add a real case first."));
  assert(!(await page.$eval("#recruiting-panel-2", n => n.innerText)).includes(answer.shortAnswer));
  await button("4 · Case bank");
  await button("New case");
  await field("Short title", "Investigated an API mismatch");
  await field("Category", "api_backend");
  await field("Situation — context", "The API response did not match the expected calculation.");
  await field("Action — what", "I compared the response in Postman and documented the mismatch.");
  await field("Result — what", "The fix was verified before the release.");
  await field("Comma-separated tags", "API, Postman");
  await button("Save case");
  await page.waitForFunction(() => document.body.innerText.includes("Case saved."));
  assert.equal(writes[0].result, "The fix was verified before the release.");
  await page.reload({ waitUntil: "networkidle0" });
  await button("4 · Case bank");
  assert((await page.$eval("#recruiting-panel-1", n => n.innerText)).includes("Investigated an API mismatch"), "Saved case must survive a reload");
  await field("Job from Database", jobId);
  await button("5 · Pre-screening");
  await field("Employer's question", answer.question);
  const caseCheckbox = await page.$("#recruiting-panel-2 input[type=checkbox]"); await caseCheckbox.click();
  await button("Prepare short and detailed answers");
  await page.waitForFunction(() => document.body.innerText.includes("Short answer"));
  assert.equal(answerRequests.at(-1).caseIds[0], caseId);
  assert.equal(answerRequests.at(-1).draftLanguage, "en");
  assert((await page.$eval("#recruiting-panel-2", n => n.innerText)).includes(answer.shortAnswer));
  await page.$eval("#recruiting-panel-2 details", n => { n.open = true; });
  assert((await page.$eval("#recruiting-panel-2", n => n.innerText)).includes(answer.evidence[0].quote));
  await field("Employer's question", "How do you investigate an API defect with incomplete documentation?");
  assert(!(await page.$eval("#recruiting-panel-2", n => n.innerText)).includes(answer.shortAnswer), "Changing the question must hide stale answers");
  failAnswer = true; await button("Prepare short and detailed answers");
  await page.waitForFunction(() => document.body.innerText.includes("Unsupported facts were rejected."));
  assert(!(await page.$eval("#recruiting-panel-2", n => n.innerText)).includes(answer.shortAnswer));
  await page.setViewport({ width: 390, height: 844 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  failAnswer = false; await field("Employer's question", answer.question); await button("Prepare short and detailed answers");
  await page.waitForFunction(() => document.body.innerText.includes("Short answer"));
  await button("4 · Case bank"); await button("Edit"); failCaseRefresh = true;
  await field("Short title", "Updated API investigation"); await button("Save case");
  await page.waitForFunction(() => document.body.innerText.includes("Updated API investigation") && document.body.innerText.includes("Case refresh failed."));
  await button("5 · Pre-screening");
  assert(!(await page.$eval("#recruiting-panel-2", n => n.innerText)).includes(answer.shortAnswer), "Successful edit must invalidate an answer even when GET refresh fails");
  await button("4 · Case bank");
  await button("Delete"); assert.equal(records.length, 1, "Deletion must require explicit confirmation"); await button("Yes, delete");
  await page.waitForFunction(() => document.body.innerText.includes("Your case bank is empty"));
  failCaseRefresh = false;
  context.ai = { configured: false, model: null };
  await page.evaluate(() => localStorage.setItem("job-search-language", "uk"));
  await page.reload({ waitUntil: "networkidle0" });
  await page.waitForFunction(() => document.body.innerText.includes("Робота з вакансією"));
  assert((await page.$eval("#recruiting-panel-0", n => n.innerText)).includes("Банк кейсів працює без AI"));
  assert.equal(await page.$eval("button[aria-controls=recruiting-panel-1]", n => n.disabled), false);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  await field("Вакансія з бази", jobId);
  await button("2 · Аудит резюме"); await button("Перевірити резюме за вакансією");
  await page.waitForFunction(() => document.querySelector('[data-testid="resume-evidence-audit"]').innerText.includes("Навичка без розпізнаного прикладу застосування"));
  assert.equal(auditRequests.at(-1).language, "uk");
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  if (process.env.HR_AUDIT_SCREENSHOT) await (await page.$('[data-testid="resume-evidence-audit"]')).screenshot({ path: process.env.HR_AUDIT_SCREENSHOT });
  await field("Вакансія з бази", "");
  assert(!(await page.$eval('[data-testid="resume-evidence-audit"]', n => n.innerText)).includes("Навичка без розпізнаного прикладу застосування"), "Source changes must hide the previous audit");
  if (process.env.HR_UI_SCREENSHOT) await (await page.$('section[aria-label="Робота з вакансією"]')).screenshot({ path: process.env.HR_UI_SCREENSHOT });
  assert.deepEqual(errors, []);
  console.log("Recruiting UI passed: explicit resume/job, sourced hypotheses, persistent case CRUD, no-case state, chosen evidence, stale-answer invalidation, validation failures, delete confirmation, Ukrainian/English, no-key state, source-keyed resume audit, audit errors and mobile layout. All API writes mocked.");
} finally { await browser.close(); }
