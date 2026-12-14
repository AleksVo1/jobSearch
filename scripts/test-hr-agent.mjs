import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import ts from "typescript";

const require = createRequire(import.meta.url);
const builderData = {
  personalInfo: { jobTitle: "QA Engineer", linkedin: "https://www.linkedin.com/in/test" },
  summary: "QA Engineer with SQL and API testing experience.",
  skills: { testing: ["API"], databases: ["SQL"], tools: ["Postman"] },
  workExperience: [{ position: "QA Engineer", bullets: ["Performed API testing using Postman."], technologies: ["Postman"] }], projects: [],
};
const vacancy = { id: "11111111-1111-4111-8111-111111111111", title: "QA Engineer", companyName: "Example", description: "SQL, API, Playwright, JavaScript", source: "dou", vacancyUrl: "https://example.org/job", publishedAt: null };
const alternateBuilderId = "33333333-3333-4333-8333-333333333333";
const archivedBuilderId = "44444444-4444-4444-8444-444444444444";
const missingBuilderId = "55555555-5555-4555-8555-555555555555";
const alternateBuilderData = { ...builderData, summary: "Automation QA with Cypress and JavaScript experience.", personalInfo: { ...builderData.personalInfo, jobTitle: "Automation QA" }, skills: { automation: ["Cypress", "JavaScript"] }, workExperience: [], projects: [] };
let activeResumeReads = 0;
let uploadedResume = null;
let currentUploadedAts = null;
let latestUploadedAts = null;
let failUploadedAts = false;
const builderAts = { score: 88, status: "good", createdAt: null, updatedAt: null, detectedSkills: ["SQL", "API"], issues: [], improvements: [] };
let aiPayload;
let shouldFailAi = false;
let providerFailure = null;
let configFailure = false;
let requestedTestModel = "configured-model";
let aiCalls = 0;
let applicationRecords = ["no_response", "rejected", "offer", "withdrawn"].map((responseStatus, index) => ({ vacancyId: String(index), responseStatus, applicationDate: "2026-01-01" }));
const modelOutput = {
  tailored: {
    summary: { text: "QA Engineer with SQL and API testing experience.", evidence: [builderData.summary] },
    experienceBullets: [{ text: "Performed API testing using Postman.", evidence: [builderData.workExperience[0].bullets[0]] }],
    coverLetter: { text: "Hello! I have SQL and API testing experience.", evidence: [builderData.summary] },
    elevatorPitch: { text: "I am a QA Engineer with SQL and API testing experience.", evidence: [builderData.summary] },
  },
  recommendations: [{ section: "About", recommendation: "Виділіть API testing.", evidence: builderData.summary }],
};
const initialBuilderSummaries = [
  { id: "builder", status: "active", title: "Default builder" },
  { id: alternateBuilderId, status: "draft", title: "Automation draft" },
];
let recentBuilderSummaries = initialBuilderSummaries;
let builderListUnavailable = false;
let builderReadUnavailable = false;
let activeBuilderId = "builder";
const loadBuilderFixture = id => {
  if (builderReadUnavailable) throw Error("Builder record unavailable");
  const document = [
    ...initialBuilderSummaries,
    { id: archivedBuilderId, status: "archived", title: "Archived fixture" },
    ...recentBuilderSummaries,
  ].find(item => item.id === id);
  if (!document) return null;
  return { document: { ...document, atsScore: 75 }, activeVersion: { data: id === alternateBuilderId ? alternateBuilderData : builderData } };
};
const mocks = {
  "@/env": { getAiEnv: () => { if(configFailure) throw new Error("missing key"); return { OPENAI_MODEL: requestedTestModel, OPENAI_API_KEY: "test", OPENAI_TIMEOUT_MS: 1000 }; } },
  "@/server/services/resume-service": { getActiveResume: async () => { activeResumeReads++; return uploadedResume; }, getResumeById: async id => uploadedResume?.id === id ? uploadedResume : null, ensureResumeExtractedText: async () => "Uploaded resume SQL API text" },
  "@/server/services/ats-check-service": {
    getCurrentAtsCheckForResume: async (id) => { assert.equal(id, uploadedResume.id); if (failUploadedAts) throw new Error("ATS database unavailable"); return currentUploadedAts; },
    getLatestAtsCheckForResume: async (id) => { assert.equal(id, uploadedResume.id); return latestUploadedAts; },
  },
  "@/server/services/resume-builder-ats-service": { runAtsCheckForResumeBuilder: input => input.documentId === alternateBuilderId ? { ...builderAts, score: 92, detectedSkills: ["Cypress", "JavaScript"] } : builderAts },
  "@/server/services/resume-builder-service": {
    listResumeBuilderDocuments: async () => {
      if (builderListUnavailable) throw Error("Builder list unavailable");
      return recentBuilderSummaries;
    },
    getResumeBuilderDocumentById: async id => loadBuilderFixture(id),
    getActiveResumeBuilderDocument: async () => activeBuilderId ? loadBuilderFixture(activeBuilderId) : null,
  },
  "@/server/services/vacancy-query-service": { listVacancies: async () => [vacancy], getVacancyById: async () => null },
  "@/server/services/application-service": { listApplications: async () => applicationRecords },
  openai: { __esModule: true, default: class { chat = { completions: { parse: async (payload) => { aiCalls++; if (providerFailure) throw providerFailure; if (shouldFailAi) throw new Error("offline"); aiPayload = payload; const emitted = structuredClone(modelOutput); const context = JSON.parse(payload.messages[1].content); if (context.resumeSources) {
    const idFor = quote => context.resumeSources.find(item => item.text.replace(/\s+/g, " ").includes(quote.replace(/\s+/g, " ")))?.id ?? "unknown_source";
    for (const draft of [emitted.tailored.summary, emitted.tailored.coverLetter, emitted.tailored.elevatorPitch, ...emitted.tailored.experienceBullets]) draft.evidence = draft.evidence.map(idFor);
    emitted.recommendations.forEach(item => { item.evidence = idFor(item.evidence); });
  } return { model: "actual-model", choices: [{ message: { parsed: emitted } }] }; } } }; } },
};
const i18nModule = { exports: {} };
const i18nSource = readFileSync(new URL("../src/features/hr-agent/i18n.ts", import.meta.url), "utf8");
vm.runInNewContext(ts.transpileModule(i18nSource, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, { module: i18nModule, exports: i18nModule.exports });
mocks["@/features/hr-agent/i18n"] = i18nModule.exports;
const linkedinModule = { exports: {} };
vm.runInNewContext(ts.transpileModule(readFileSync(new URL("../src/features/hr-agent/linkedin.ts", import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, { module: linkedinModule, exports: linkedinModule.exports, URL });
mocks["@/features/hr-agent/linkedin"] = linkedinModule.exports;
let linkedinFetches = 0;
let linkedinBlocked = false;
mocks["@/server/connectors/linkedin/public-profile"] = { importLinkedInPublicProfile: async () => { linkedinFetches++; return { status: linkedinBlocked ? "blocked" : "partial", text: linkedinBlocked ? "" : "Headline\nQA Engineer\nAbout\nSQL and API testing experience.\nExperience\nTested APIs.", fields: ["headline", "about"], reason: linkedinBlocked ? "login_required" : "limited_profile" }; } };
const textModule = { exports: {} };
vm.runInNewContext(ts.transpileModule(readFileSync(new URL("../src/features/hr-agent/text.ts", import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, { module: textModule, exports: textModule.exports });
mocks["@/features/hr-agent/text"] = textModule.exports;
assert.equal(textModule.exports.formatExperienceBullets(["- - Tested APIs.", "-- Wrote SQL queries.", "• • Reported bugs."]), "- Tested APIs.\n- Wrote SQL queries.\n- Reported bugs.");
assert.equal(textModule.exports.normalizeExperienceBullet("-10% error rate"), "-10% error rate", "A negative numeric value is not a duplicate bullet marker");
const sourcesModule = { exports: {} };
const groundingFile = "../src/features/ai/cover-letter-grounding.ts";
const groundingSource = readFileSync(new URL(groundingFile, import.meta.url), "utf8");
const functionStart = groundingSource.indexOf("function buildSourceEntries");
const functionEnd = groundingSource.indexOf("export const coverLetterInstructions");
const sourceFunctions = groundingSource.slice(functionStart, functionEnd);
const descriptionModule = { exports: {} };
const descriptionSource = readFileSync(new URL("../src/lib/vacancy-description.ts", import.meta.url), "utf8");
const sourceCompiler = { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 };
vm.runInNewContext(ts.transpileModule(descriptionSource, { compilerOptions: sourceCompiler }).outputText, { module: descriptionModule, exports: descriptionModule.exports });
vm.runInNewContext(ts.transpileModule(sourceFunctions, { compilerOptions: sourceCompiler }).outputText, { module: sourcesModule, exports: sourcesModule.exports, vacancyDescriptionToText: descriptionModule.exports.vacancyDescriptionToText });
mocks["@/features/ai/cover-letter-grounding"] = sourcesModule.exports;
const promptPolicyModule = { exports: {} };
vm.runInNewContext(ts.transpileModule(readFileSync(new URL("../src/features/ai/prompt-policy.ts", import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, { module: promptPolicyModule, exports: promptPolicyModule.exports });
mocks["@/features/ai/prompt-policy"] = promptPolicyModule.exports;
const hrSkillsModule = { exports: {} };
vm.runInNewContext(ts.transpileModule(readFileSync(new URL("../src/features/hr-agent/hr-skills.ts", import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, { module: hrSkillsModule, exports: hrSkillsModule.exports, Set, Map, RegExp, Array });
mocks["@/features/hr-agent/hr-skills"] = hrSkillsModule.exports;
const source = readFileSync(new URL("../src/server/services/hr-agent-service.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
const sandboxModule = { exports: {} };
vm.runInNewContext(compiled, { module: sandboxModule, exports: sandboxModule.exports, require: (id) => mocks[id] ?? require(id), console: { info() {} }, setTimeout, clearTimeout, Date, URL });
const { analyzeHrAgent, getHrAgentSources, getHrAgentContext, hrAgentInputSchema, validateHrAgentDraft, validateHrAgentDraftLanguage, normalizeHrAgentDraftTechnology, validateHrAgentPitch, getHrAgentAiResponseFormat } = sandboxModule.exports;

// These records are valid, but only the 20 most recent documents are in the dropdown query.
recentBuilderSummaries = Array.from({ length: 20 }, (_, index) => ({
  id: `latest-${index}`, status: "draft", title: `Recent draft ${index + 1}`,
}));
const sourceCases = {
  "explicit": async () => {
    const selected = await getHrAgentSources("en", alternateBuilderId);
    assert.equal(selected.context.resume.id, alternateBuilderId);
    assert.equal(selected.context.resume.atsScore, 92);
    assert.equal(selected.builderRecord.document.id, alternateBuilderId);
    assert.equal(selected.context.builderResumes.filter(item => item.id === alternateBuilderId).length, 1);
  },
  "default": async () => {
    const selected = await getHrAgentContext("en");
    assert.equal(selected.resume.id, "builder", "An older active resume must precede the latest draft");
    assert.equal(selected.resume.source, "builder");
    assert(selected.builderResumes.some(item => item.id === "builder"));
  },
  "no-active": async () => {
    activeBuilderId = null;
    try {
      const selected = await getHrAgentContext("en");
      assert.equal(selected.resume.id, "latest-0", "The latest draft is a fallback only when no resume is active");
    } finally { activeBuilderId = "builder"; }
  },
  "list-error": async () => {
    builderListUnavailable = true;
    try {
      const selected = await getHrAgentContext("en", alternateBuilderId);
      assert.equal(selected.resume.id, alternateBuilderId);
      assert(selected.warnings.some(warning => warning.includes("Resume Builder")));
      const automatic = await getHrAgentContext("en");
      assert.equal(automatic.resume.id, "builder", "A failed dropdown does not block the separate active document");
      assert.equal(automatic.builderResumes.length, 1);
    } finally { builderListUnavailable = false; }
  },
  "missing": async () => {
    await assert.rejects(() => getHrAgentContext("en", missingBuilderId), /HR_RESUME_NOT_FOUND/);
    await assert.rejects(() => getHrAgentContext("en", archivedBuilderId), /HR_RESUME_NOT_FOUND/);
  },
  "lookup-error": async () => {
    builderReadUnavailable = true;
    try {
      await assert.rejects(() => getHrAgentContext("en", alternateBuilderId), /HR_RESUME_UNAVAILABLE/);
    } finally { builderReadUnavailable = false; }
  },
};
for (const run of Object.values(sourceCases)) await run();
recentBuilderSummaries = initialBuilderSummaries;
console.log("HR resume sources passed: uncapped selected and active IDs, draft fallback, list outages and safe lookup errors.");

const strictSchema = getHrAgentAiResponseFormat().json_schema.schema;
let strictObjects = 0;
function checkStrict(value) {
  if (!value || typeof value !== "object") return;
  if (value.type === "object") {
    strictObjects++;
    assert.equal(value.additionalProperties, false);
    assert.deepEqual([...value.required].sort(), Object.keys(value.properties).sort());
  }
  Object.values(value).forEach(child => Array.isArray(child) ? child.forEach(checkStrict) : checkStrict(child));
}
checkStrict(strictSchema);
assert.equal(strictObjects, 7);
assert.doesNotThrow(() => validateHrAgentDraft({ text: "I have experience with SQL.", evidence: ["Worked with SQL and Postman."] }, "Worked with SQL and Postman."));
assert.doesNotThrow(() => validateHrAgentDraft({ text: "I have experience with SQL.", evidence: ["Worked with SQL and Postman."] }, "Worked with SQL\nand Postman."));
assert.doesNotThrow(() => validateHrAgentDraft({ text: "I have experience with SQL.", evidence: ["SQL"] }, "SQL\nAPI\nPostman", "resolved_sources"));
assert.throws(() => validateHrAgentDraft({ text: "I have experience with API.", evidence: ["SQL"] }, "SQL\nAPI", "resolved_sources"));
assert.throws(() => validateHrAgentDraft({ text: "I have experience with SQL.", evidence: ["Worked with SQL and Selenium."] }, "Worked with SQL and Postman."));
assert.throws(() => validateHrAgentDraft({ text: "I have experience with Kubernetes.", evidence: ["Worked with SQL and Postman."] }, "Worked with SQL and Postman."));
assert.equal(hrAgentInputSchema.safeParse({ resumeId: "bad" }).success, false);
assert.equal(hrAgentInputSchema.safeParse({ resumeId: "66666666-6666-4666-8666-666666666666", resumeBuilderDocumentId: alternateBuilderId }).success, false);
assert.equal(hrAgentInputSchema.safeParse({ linkedinUrl: "https://evil.example/in/person" }).success, false);
assert.equal(hrAgentInputSchema.safeParse({ linkedinUrl: "https://www.linkedin.com/in/person" }).success, true);
assert.equal(hrAgentInputSchema.safeParse({ selectedVacancyId: vacancy.id, externalVacancyText: "other" }).success, false);
assert.equal(hrAgentInputSchema.safeParse({ linkedinText: "x".repeat(30001) }).success, false);
assert.throws(() => validateHrAgentDraft({ text: "10 years of SQL experience", evidence: [builderData.summary] }, builderData.summary));
assert.throws(() => validateHrAgentDraft({ text: "Selenium expert", evidence: [builderData.summary] }, builderData.summary));
assert.throws(() => validateHrAgentDraft({ text: "SQL", evidence: ["invented source"] }, builderData.summary));

const context = await getHrAgentContext();
const originalPayload = vacancy.sourcePayload;vacancy.sourcePayload={kind:"manual_application"};assert.equal((await getHrAgentContext()).vacancies[0].source,"manual","A manually entered job retains its manual source");vacancy.sourcePayload=originalPayload;
assert.equal(context.resume.builderDocumentId, "builder");
assert.equal(context.builderResumes.length, 2);
assert.equal(context.builderResumes[1].title, "Automation draft");
assert.equal(context.resume.source, "builder");
assert.equal(context.resume.atsScore, 88, "Builder score must be computed from the selected version, not the stale document column");
assert.equal(context.resume.ats.mode, "live");
assert.equal(context.resume.atsState, "ready");
assert.equal(context.applications.replied, 2);
assert.equal(context.applications.considered, 3);
assert.equal(context.applications.responseRate, 67);
assert.equal(context.appliedVacancyIds.length, 4);
const result = await analyzeHrAgent({ selectedVacancyId: vacancy.id });
assert.equal(result.metrics.targetMatch, 50);
assert.equal(result.matches[0].missingSkills.includes("Java"), false, "JavaScript must not collide with Java");
assert.equal(result.metrics.linkedinScore, null);
assert.equal(result.metrics.consistency, null);
assert.equal(result.preparation.find((item) => item.skill === "Playwright").href, "/qa-knowledge-base?category=automation_basics&search=Playwright");
assert.equal(result.pathfinder.contacts.length, 4);
const profile = await analyzeHrAgent({ linkedinText: "Headline\nQA Engineer\nAbout\nI test APIs with SQL.\nExperience\nPerformed regression testing.\nSkills\nSQL" });
assert.equal(profile.audit.find(item => item.section === "About").current, "I test APIs with SQL.");
assert.equal(profile.audit.find(item => item.section === "Experience").current, "Performed regression testing.");
const introText = "QA Engineer\nПрацюю з вебзастосунками та перевіряю API за допомогою Postman. Пишу SQL-запити та аналізую результати тестування. Допомагаю команді знаходити помилки. Четверте речення не має входити до вступу.\nДосвід роботи\nТестував REST API у проєкті.";
const freeProfile = await analyzeHrAgent({ linkedinText: introText });
const freeAbout = freeProfile.audit.find(item => item.section === "About").current;
assert(freeAbout.startsWith("Працюю з вебзастосунками"));
assert(freeAbout.endsWith("Допомагаю команді знаходити помилки."));
assert(!freeAbout.includes("Четверте речення") && !freeAbout.includes("Тестував REST"));
const englishIntro = await analyzeHrAgent({ language: "en", linkedinText: "QA Engineer\nI test web applications and APIs using Postman. I write SQL queries to investigate bugs.\nExperience\nTested mobile applications." });
assert.equal(englishIntro.audit.find(item => item.section === "About").current, "I test web applications and APIs using Postman. I write SQL queries to investigate bugs.");
const noIntro = await analyzeHrAgent({ linkedinText: "QA Engineer\nExperience\n- Tested APIs and maintained SQL queries for regression testing." });
assert(noIntro.audit.find(item => item.section === "About").current.includes("не розпізнано"), "Duties must not be presented as an inferred About paragraph");
for (const externalVacancyText of [undefined, "QA role with SQL and API", "QA role with an unfamiliar specialist requirement"]) {
  const baseline = await analyzeHrAgent({ externalVacancyText, language: "en" });
  assert.equal(baseline.preparation.length, 3, "No recognized gaps must still produce a useful baseline roadmap");
  assert.equal(baseline.preparation[0].href, "/sql-trainer?exercise=average-salary-by-department");
  assert.equal(baseline.preparation[1].href, "/qa-knowledge-base?category=api_testing");
  assert.equal(baseline.preparation[2].skill, "Test Design");
  assert(baseline.preparation.every(item => item.reason.includes("not an identified gap")));
}
const ukrainianBaseline = await analyzeHrAgent({ externalVacancyText: "SQL API", language: "uk" });
assert.equal(ukrainianBaseline.preparation[2].skill, "Тест-дизайн");
assert(result.preparation.every(item => !item.reason.includes("Базова тема")), "Actual gaps must retain their targeted recommendations");
const aiResult = await analyzeHrAgent({ selectedVacancyId: vacancy.id, useAi: true, language: "en" });
assert.equal(aiResult.ai.available, true);
assert.equal(aiResult.ai.model, "actual-model");
assert.equal(aiPayload.model, "configured-model");
assert.equal(aiResult.metrics.targetMatch, result.metrics.targetMatch, "AI must not replace backend scores");
assert.equal(aiResult.tailored.coverLetter, modelOutput.tailored.coverLetter.text);
const callsBeforeSuccessCache = aiCalls;
await analyzeHrAgent({ selectedVacancyId: vacancy.id, useAi: true, language: "en" });
assert.equal(aiCalls, callsBeforeSuccessCache);
const englishResult = await analyzeHrAgent({ selectedVacancyId: vacancy.id, language: "en" });
assert.equal(englishResult.metrics.targetMatch, result.metrics.targetMatch);
assert(englishResult.matches[0].reason.startsWith("Found 2 of 4"));
assert(englishResult.pathfinder.outreach.startsWith("Hello!"));
assert(englishResult.funnel.recommendations[0].startsWith("Too few applications"));
assert(!/[А-Яа-яІіЇїЄєҐґ]/.test(JSON.stringify([englishResult.audit, englishResult.warnings, englishResult.pathfinder, englishResult.preparation, englishResult.ai])));
const englishContext = await getHrAgentContext("en");
assert(englishContext.applications.recommendations[0].startsWith("Too few applications"));
modelOutput.recommendations[0].recommendation = "Highlight API testing.";
await analyzeHrAgent({ selectedVacancyId: vacancy.id, useAi: true, language: "en" });
assert(aiPayload.messages[0].content.includes("career data in English"), "Language must change the AI prompt and cache key");
assert(!aiPayload.messages[0].content.includes("Recommendations remain Ukrainian"));
shouldFailAi = true;
const failure = await analyzeHrAgent({ externalVacancyText: "SQL API", useAi: true });
assert.equal(failure.ai.available, false);
assert.equal(failure.metrics.targetMatch, 100);
await assert.rejects(() => analyzeHrAgent({ selectedVacancyId: "22222222-2222-4222-8222-222222222222" }), /HR_VACANCY_NOT_FOUND/);
assert.equal(linkedinFetches, 0, "No LinkedIn URL means no public fetch");
const importedProfile = await analyzeHrAgent({ linkedinUrl: "https://www.linkedin.com/in/test/", language: "en" });
assert.equal(linkedinFetches, 1);
assert.equal(importedProfile.audit.find(item => item.section === "About").current, "SQL and API testing experience.");
assert(importedProfile.warnings.some(item => item.includes("only part of the profile")));
linkedinBlocked = true;
const blockedProfile = await analyzeHrAgent({ linkedinUrl: "https://www.linkedin.com/in/blocked/", language: "en" });
assert.equal(blockedProfile.metrics.linkedinScore, null);
assert(blockedProfile.warnings.some(item => item.includes("did not allow")));
uploadedResume = { id: "uploaded-resume", fileName: "Active uploaded CV.pdf", extractedText: "My uploaded SQL resume. https://linkedin.com/in/uploaded", updatedAt: new Date("2026-10-29T08:00:00Z") };
currentUploadedAts = { ...builderAts, score: 63, resumeId: "uploaded-resume", createdAt: "2026-10-29T08:10:00Z", updatedAt: "2026-10-29T08:10:00Z", detectedSkills: ["SQL"], issues: [{ code: "missing_summary", severity: "medium", title: "Missing summary", description: "No summary", impact: "Harder to scan" }], improvements: [{ issueCode: "missing_summary", title: "Add summary", howToFix: "Describe actual experience", example: null }] };
const uploadedContext = await getHrAgentContext("en");
assert.equal(uploadedContext.resume.id, "uploaded-resume", "Active uploaded resume must take precedence over an unrelated builder document");
assert.equal(uploadedContext.resume.source, "uploaded");
assert.equal(uploadedContext.resume.atsScore, 63);
assert.equal(uploadedContext.resume.builderDocumentId, null, "Never apply an uploaded-resume edit to an unrelated builder");
assert.equal(uploadedContext.resume.ats.checkedAt, "2026-10-29T08:10:00Z");
assert.equal(uploadedContext.resume.ats.mode, "saved");
assert.deepEqual(uploadedContext.resume.ats.detectedSkills, ["SQL"]);
assert.equal(uploadedContext.resume.ats.issues[0].code, "missing_summary");
assert.equal(uploadedContext.resume.linkedinUrl, "https://linkedin.com/in/uploaded");
const readsBeforeSelection = activeResumeReads;
const selectedBuilder = await getHrAgentContext("en", alternateBuilderId);
assert.equal(selectedBuilder.resume.id, alternateBuilderId);
assert.equal(selectedBuilder.resume.source, "builder");
assert.equal(selectedBuilder.resume.atsScore, 92);
assert.equal(selectedBuilder.resume.builderDocumentId, alternateBuilderId);
assert.equal(activeResumeReads, readsBeforeSelection, "An explicit builder selection should not load or mutate the active uploaded resume");
const selectedAnalysis = await analyzeHrAgent({ resumeBuilderDocumentId: alternateBuilderId, selectedVacancyId: vacancy.id, language: "en" });
assert.equal(selectedAnalysis.metrics.targetMatch, 25, "Matching must use the selected draft, not the uploaded/default resume");
assert.equal(selectedAnalysis.tailored.summary, "", "Raw CV summary is not a generated tailored draft");
assert(selectedAnalysis.audit.find(item => item.section === "About").suggested.includes(alternateBuilderData.summary));
assert.equal((await getHrAgentContext("en")).resume.id, "uploaded-resume", "An HR Agent selection must not change the active resume");
await assert.rejects(() => getHrAgentContext("en", missingBuilderId), /HR_RESUME_NOT_FOUND/);
assert.equal(hrAgentInputSchema.safeParse({ resumeBuilderDocumentId: "invalid" }).success, false);
latestUploadedAts = currentUploadedAts;
currentUploadedAts = null;
const staleContext = await getHrAgentContext("en");
assert.equal(staleContext.resume.atsState, "stale");
assert.equal(staleContext.resume.atsScore, null, "A hash-mismatched ATS score must never be shown as current");
latestUploadedAts = null;
const uncheckedContext = await getHrAgentContext("en");
assert.equal(uncheckedContext.resume.atsState, "missing");
failUploadedAts = true;
const failedContext = await getHrAgentContext("en");
assert.equal(failedContext.resume.atsState, "failed");
assert.equal(failedContext.resume.atsScore, null);
assert.equal(failedContext.resume.id, "uploaded-resume", "An ATS provider failure must not switch the selected resume source");
failUploadedAts = false;
currentUploadedAts = null;
latestUploadedAts = null;
const fullSummary = "Manual QA experience in API and web testing. ".repeat(130) + "SUMMARY_END";
const fullExperience = "First Role · First Company\n" + Array.from({ length: 8 }, (_, index) => `- - API testing task ${index}.`).join("\n") + "\nSecond Role · Second Company\n-- SQL reporting.\n" + "Full responsibility details without truncation. ".repeat(110) + "EXPERIENCE_END";
uploadedResume = { id: "long-resume", fileName: "Full CV.txt", extractedText: `Summary\n${fullSummary}\nExperience\n${fullExperience}\nSkills\nSQL API`, updatedAt: new Date("2026-10-29T08:00:00Z") };
const fullResult = await analyzeHrAgent({ externalVacancyText: "SQL API", language: "uk" });
assert.equal(fullResult.audit.find(item => item.section === "About").suggested, fullSummary);
const fullSuggestedExperience = fullResult.audit.find(item => item.section === "Experience").suggested;
assert(fullSuggestedExperience.includes("Second Role · Second Company") && fullSuggestedExperience.endsWith("EXPERIENCE_END"));
assert(fullSuggestedExperience.length > 4000);
assert.equal(fullResult.tailored.experienceBullets.length, 9, "Do not discard experience after five bullets");
assert(!/^\s*-(?:\s*-)+\s+/m.test(fullSuggestedExperience), "Render a single bullet marker");
uploadedResume = null;
const originalJobs = builderData.workExperience;
builderData.workExperience = [...originalJobs, { company: "Second Company", position: "Support Engineer", startDate: "2020-01", endDate: "2022-12", bullets: ["- - Resolved customer incidents."], technologies: [] }, { company: "Third Company", position: "QA Lead", startDate: "2023-01", isCurrent: true, bullets: ["-- Reviewed test plans."], technologies: [] }];
const multiRole = await analyzeHrAgent({ selectedVacancyId: vacancy.id, language: "uk" });
const multiText = multiRole.audit.find(item => item.section === "Experience").suggested;
assert(multiText.includes("Second Company") && multiText.includes("Third Company"), "Every employer must be retained even without matching job keywords");
assert(multiText.includes("2020-01 — 2022-12") && multiText.includes("2023-01 — Дотепер"));
assert(multiText.includes("- Resolved customer incidents.") && !multiText.includes("- - "));
shouldFailAi = false;
const aiMultiRole = await analyzeHrAgent({ selectedVacancyId: vacancy.id, useAi: true, language: "uk" });
assert.equal(aiMultiRole.ai.available, true);
assert(aiMultiRole.audit.find(item => item.section === "Experience").suggested.includes("Third Company"), "AI bullet suggestions must not replace the complete experience history");
builderData.workExperience = originalJobs;
const ukrainianHeadings = await analyzeHrAgent({ linkedinText: "Заголовок профілю\nІнженер з тестування\nПро себе\nМаю досвід перевірки вебзастосунків та тестування API.\nДосвід роботи\nПеревіряв API і складав тестову документацію.\nНавички\nSQL" });
assert.equal(ukrainianHeadings.audit.find(item => item.section === "Headline").current, "Інженер з тестування");
const inline = await analyzeHrAgent({ linkedinText: "Заголовок: Middle QA Engineer\nПро себе: Маю три роки досвіду в тестуванні вебзастосунків.\nДосвід роботи: Перевіряв API та створював тестові сценарії.", language: "uk" });
assert.equal(inline.audit.find(item => item.section === "Headline").current, "Middle QA Engineer");
assert(!inline.audit.find(item => item.section === "Headline").suggested.startsWith("SQL |"), "A headline must contain a role, not only skill tags");
assert.equal(inline.audit.find(item => item.section === "About").current, "Маю три роки досвіду в тестуванні вебзастосунків.");
const aliases = await analyzeHrAgent({ externalVacancyText: "Manual QA with REST API and Postman.", language: "en" });
assert.equal(aliases.metrics.targetMatch, 100);
assert(!aliases.preparation.some(item => item.skill === "REST"));
assert.equal(aliases.tailored.coverLetter, "");
assert(aliases.tailored.draftIssues.coverLetter.includes("Enable AI"));
applicationRecords = Array.from({ length: 35 }, (_, index) => ({ vacancyId: String(index), responseStatus: index ? "no_response" : "recruiter_replied", applicationDate: "2026-01-01" }));
const lowFunnel = await analyzeHrAgent({ useAi: true, externalVacancyText: "SQL API low funnel target", language: "en" });
assert.equal(lowFunnel.funnel.responseRate, 3);
assert(lowFunnel.funnel.recommendations[0].includes("Priority"));
assert(lowFunnel.funnel.recommendations[0].includes("1 replies from 35"));
assert.equal(JSON.parse(aiPayload.messages[1].content).funnel.responseRate, 3);
uploadedResume = { id: "66666666-6666-4666-8666-666666666666", fileName: "Exact CV.pdf", extractedText: "Summary\nMiddle QA with API testing experience.\nExperience\n- Tested APIs.", updatedAt: new Date("2026-01-01") };
const exactSource = await analyzeHrAgent({ resumeId: uploadedResume.id, language: "en" });
assert.equal(exactSource.resume.id, uploadedResume.id);
assert.equal(exactSource.resume.source, "uploaded");
assert.equal(exactSource.tailored.summary, "");
assert.equal(exactSource.audit.find(item => item.section === "About").suggested, "Middle QA with API testing experience.");
await assert.rejects(() => analyzeHrAgent({ resumeId: "77777777-7777-4777-8777-777777777777" }), /HR_RESUME_NOT_FOUND/);
uploadedResume = null;
const savedCover = modelOutput.tailored.coverLetter;
modelOutput.tailored.coverLetter = { text: "I use Kubernetes.", evidence: [builderData.summary] };
const partial = await analyzeHrAgent({ useAi: true, externalVacancyText: "SQL API partial validation", language: "en" });
assert.equal(partial.ai.available, true, "One bad draft must not discard valid recommendations");
assert(partial.ai.reason.includes("could not be verified"));
assert(!partial.tailored.coverLetter.includes("Kubernetes"));
modelOutput.tailored.coverLetter = savedCover;
providerFailure = Object.assign(new Error("SECRET_SHOULD_NEVER_APPEAR"), { status: 401 });
const authFailure = await analyzeHrAgent({ useAi: true, externalVacancyText: "SQL API auth failure", language: "en" });
assert.equal(authFailure.ai.errorCode, "authentication");
assert(!JSON.stringify(authFailure).includes("SECRET_SHOULD_NEVER_APPEAR"));
const callsBeforeCache = aiCalls;
await analyzeHrAgent({ useAi: true, externalVacancyText: "SQL API auth failure", language: "en" });
assert.equal(aiCalls, callsBeforeCache, "Repeated failed input must not repeatedly call OpenAI");
providerFailure = Object.assign(new Error("budget exceeded"), { status: 429, code: "insufficient_quota" });
assert.equal((await analyzeHrAgent({ useAi: true, externalVacancyText: "SQL API quota failure" })).ai.errorCode, "quota");
providerFailure = Object.assign(new Error("timeout"), { name: "APIConnectionTimeoutError" });
assert.equal((await analyzeHrAgent({ useAi: true, externalVacancyText: "SQL API timeout failure" })).ai.errorCode, "timeout");
providerFailure = Object.assign(new Error("length"), { name: "LengthFinishReasonError" });
assert.equal((await analyzeHrAgent({ useAi: true, externalVacancyText: "SQL API length failure" })).ai.errorCode, "output_truncated");
providerFailure = null;
configFailure = true;
assert.equal((await getHrAgentContext("en")).ai.configured, false);
assert.equal((await analyzeHrAgent({ useAi: true, externalVacancyText: "SQL API configuration failure" })).ai.errorCode, "configuration");
configFailure = false;
requestedTestModel = "gpt-5.4-mini-2026-03-17";
await analyzeHrAgent({ useAi: true, externalVacancyText: "SQL API requested snapshot", language: "en" });
assert.equal(aiPayload.model, "gpt-5.4-mini-2026-03-17");
assert.equal(aiPayload.reasoning_effort, "none");
assert.equal(aiPayload.max_completion_tokens, 5000);
console.log("HR Agent checks passed: validation, provenance, score boundaries, funnel, links, AI routing and fallback, active uploaded ATS provenance and stale/missing/failed states.");

// Regression: no mixed-language CV concatenation when AI is off, unavailable, or rejects a draft.
const noAiPitch = await analyzeHrAgent({ selectedVacancyId: vacancy.id, language: "uk" });
assert.equal(noAiPitch.tailored.elevatorPitch, "");
assert(noAiPitch.tailored.draftIssues.elevatorPitch.includes("Увімкніть AI"));
assert.equal(failure.tailored.elevatorPitch, "");
assert(failure.tailored.draftIssues.elevatorPitch);
assert.equal(aiResult.tailored.elevatorPitch, "", "A one-line CV excerpt is not a screening introduction");
assert(aiResult.tailored.draftIssues.elevatorPitch);
assert.throws(() => validateHrAgentDraftLanguage("Вітаю! I have worked with applications and testing for years. Хочу розповісти про свій досвід тестування вебзастосунків.", "uk"));
assert.throws(() => validateHrAgentDraftLanguage("I have QA experience. Хочу розповісти про свій досвід тестування.", "en"));
assert.doesNotThrow(() => validateHrAgentDraftLanguage("Маю досвід тестування API за допомогою Postman та перевірки даних у SQL.", "uk"));
assert.doesNotThrow(() => validateHrAgentDraftLanguage("I have experience with SQL and API testing.", "en"));
assert.throws(() => validateHrAgentPitch(builderData.summary, [builderData.summary]));
const screening = `Я інженер із тестування програмного забезпечення. Мій досвід пов’язаний із перевіркою роботи програм та пошуком помилок. Для цієї вакансії хочу насамперед розповісти про практику тестування API та роботу з даними, оскільки ці задачі відповідають описаним вимогам до ролі.

У своїй роботі я перевіряв API за допомогою Postman. Також маю досвід роботи із SQL. На співбесіді можу докладніше пояснити виконані задачі та як використовував ці інструменти під час перевірок.

Цей досвід дає основу для обговорення технічних задач вашої команди. Хотів би уточнити, які перевірки API будуть пріоритетними для нового інженера та на яких задачах зосередитися на початку роботи.`;
assert.doesNotThrow(() => validateHrAgentPitch(screening, [builderData.summary]));
assert.doesNotThrow(() => validateHrAgentDraftLanguage(screening, "uk"));
assert.throws(() => validateHrAgentPitch(screening, [screening]), "Do not pass through an entire past-job description as a pitch");
const savedPitch = modelOutput.tailored.elevatorPitch;
modelOutput.tailored.elevatorPitch = { text: screening, evidence: [builderData.summary, builderData.workExperience[0].bullets[0]] };
const properPitch = await analyzeHrAgent({ useAi: true, externalVacancyText: "SQL API screening narrative", language: "uk" });
assert.equal(properPitch.tailored.elevatorPitch, screening);
assert.equal(properPitch.tailored.draftIssues.elevatorPitch, undefined);
assert(aiPayload.messages[0].content.includes("entirely in Ukrainian"));
assert(!aiPayload.messages[0].content.includes("These drafts must be in English"));
modelOutput.tailored.elevatorPitch = savedPitch;
console.log("Screening regressions passed: language isolation, narrative structure, source grounding and honest unavailable states.");

assert.doesNotThrow(() => validateHrAgentDraft({ text: "My background connects practical SQL experience with checking application behaviour and investigating unexpected results.", evidence: [builderData.summary] }, builderData.summary));
assert.throws(() => validateHrAgentDraft({ text: "I use kubernetes.", evidence: [builderData.summary] }, builderData.summary));
assert.throws(() => validateHrAgentDraft({ text: "I am a senior QA engineer.", evidence: [builderData.summary] }, builderData.summary));
assert.throws(() => validateHrAgentDraft({ text: "I worked at Acme.", evidence: [builderData.summary] }, builderData.summary));

const savedComposite = modelOutput.tailored.coverLetter;
modelOutput.tailored.coverLetter = { text: "I have experience with SQL and Postman.", evidence: [builderData.summary, builderData.workExperience[0].bullets[0]] };
const composite = await analyzeHrAgent({ useAi: true, externalVacancyText: "SQL API composite provenance", language: "en" });
assert.equal(composite.tailored.coverLetter, modelOutput.tailored.coverLetter.text, "A composite draft may use facts from multiple explicitly cited fragments of the selected resume");
modelOutput.tailored.coverLetter = { text: "I use Kubernetes.", evidence: [builderData.summary] };
const unverifiedComposite = await analyzeHrAgent({ useAi: true, externalVacancyText: "SQL API unsupported composite", language: "en" });
assert.equal(unverifiedComposite.tailored.coverLetter, "");
modelOutput.tailored.coverLetter = savedComposite;

assert.equal(hrAgentInputSchema.safeParse({ draftLanguage: "de" }).success, false);
await analyzeHrAgent({ useAi: true, externalVacancyText: "SQL API separate draft language", language: "uk", draftLanguage: "en" });
assert(aiPayload.messages[0].content.includes("career data in Ukrainian"));
assert(aiPayload.messages[0].content.includes("entirely in English"));

assert.equal(normalizeHrAgentDraftTechnology("Маю досвід тестування REST API.", "QA Engineer with API testing experience."), "Маю досвід тестування API.");
assert.equal(normalizeHrAgentDraftTechnology("I tested REST API.", "I tested REST API."), "I tested REST API.");
assert.equal(normalizeHrAgentDraftTechnology("I tested REST API.", "Postman"), "I tested REST API.", "Postman alone does not prove any API experience");
assert.throws(() => validateHrAgentDraft({ text: "I have REST experience.", evidence: [builderData.summary] }, builderData.summary), "A standalone unsupported REST claim must still be rejected");

assert.doesNotThrow(() => validateHrAgentPitch(screening.replace(/\n\n/g, "\n"), [builderData.summary]), "Single line breaks must not invalidate a coherent screening pitch");
const concisePitch = screening.split(/\n\n/).slice(1).join("\n\n");
assert.doesNotThrow(() => validateHrAgentPitch(concisePitch, [builderData.summary]), "A concise supported screening answer must not be rejected only for having fewer than 80 words");

assert.throws(() => validateHrAgentDraftLanguage("Я фахівець із тестування програм. Маю досвід regression і exploratory testing та аналізу вимог.", "uk"));
assert.doesNotThrow(() => validateHrAgentDraftLanguage("Я інженер із ручного тестування. Працюю з регресійними та дослідницькими перевірками, аналізую вимоги й перевіряю API за допомогою Postman.", "uk"));

assert.throws(() => validateHrAgentDraft({ text: "Я старший інженер із тестування.", evidence: [builderData.summary] }, builderData.summary));
assert.doesNotThrow(() => validateHrAgentDraft({ text: "Я старший інженер із тестування.", evidence: ["Senior QA Engineer with API testing experience."] }, "Senior QA Engineer with API testing experience."));
