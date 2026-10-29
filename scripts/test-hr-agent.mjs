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
let aiPayload;
let shouldFailAi = false;
const modelOutput = {
  tailored: {
    summary: { text: "QA Engineer with SQL and API testing experience.", evidence: [builderData.summary] },
    experienceBullets: [{ text: "Performed API testing using Postman.", evidence: [builderData.workExperience[0].bullets[0]] }],
    coverLetter: { text: "Hello! I have SQL and API testing experience.", evidence: [builderData.summary] },
    elevatorPitch: { text: "I am a QA Engineer with SQL and API testing experience.", evidence: [builderData.summary] },
  },
  recommendations: [{ section: "About", recommendation: "Виділіть API testing.", evidence: builderData.summary }],
};
const mocks = {
  "@/env": { getAiEnv: () => ({ OPENAI_MODEL: "configured-model", OPENAI_API_KEY: "test", OPENAI_TIMEOUT_MS: 1000 }) },
  "@/server/services/resume-service": { getActiveResume: async () => null },
  "@/server/services/ats-check-service": { getLatestAtsCheckForResume: async () => null },
  "@/server/services/resume-builder-service": { listResumeBuilderDocuments: async () => [{ id: "builder", status: "active" }], getResumeBuilderDocumentById: async () => ({ document: { id: "builder", title: "Active resume", atsScore: 75 }, activeVersion: { data: builderData } }) },
  "@/server/services/vacancy-query-service": { listVacancies: async () => [vacancy], getVacancyById: async () => null },
  "@/server/services/application-service": { listApplications: async () => ["no_response", "rejected", "offer", "withdrawn"].map((responseStatus, index) => ({ vacancyId: String(index), responseStatus, applicationDate: "2026-01-01" })) },
  openai: { __esModule: true, default: class { chat = { completions: { parse: async (payload) => { if (shouldFailAi) throw new Error("offline"); aiPayload = payload; return { model: "actual-model", choices: [{ message: { parsed: modelOutput } }] }; } } }; } },
};
const source = readFileSync(new URL("../src/server/services/hr-agent-service.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
const sandboxModule = { exports: {} };
vm.runInNewContext(compiled, { module: sandboxModule, exports: sandboxModule.exports, require: (id) => mocks[id] ?? require(id), console: { info() {} }, setTimeout, clearTimeout, Date, URL });
const { analyzeHrAgent, getHrAgentContext, hrAgentInputSchema, validateHrAgentDraft } = sandboxModule.exports;

assert.equal(hrAgentInputSchema.safeParse({ linkedinUrl: "https://evil.example/in/person" }).success, false);
assert.equal(hrAgentInputSchema.safeParse({ linkedinUrl: "https://www.linkedin.com/in/person" }).success, true);
assert.equal(hrAgentInputSchema.safeParse({ selectedVacancyId: vacancy.id, externalVacancyText: "other" }).success, false);
assert.equal(hrAgentInputSchema.safeParse({ linkedinText: "x".repeat(30001) }).success, false);
assert.throws(() => validateHrAgentDraft({ text: "10 years of SQL experience", evidence: [builderData.summary] }, builderData.summary));
assert.throws(() => validateHrAgentDraft({ text: "Selenium expert", evidence: [builderData.summary] }, builderData.summary));
assert.throws(() => validateHrAgentDraft({ text: "SQL", evidence: ["invented source"] }, builderData.summary));

const context = await getHrAgentContext();
assert.equal(context.resume.builderDocumentId, "builder");
assert.equal(context.applications.replied, 2);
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
const aiResult = await analyzeHrAgent({ selectedVacancyId: vacancy.id, useAi: true });
assert.equal(aiResult.ai.available, true);
assert.equal(aiResult.ai.model, "actual-model");
assert.equal(aiPayload.model, "configured-model");
assert.equal(aiResult.metrics.targetMatch, result.metrics.targetMatch, "AI must not replace backend scores");
assert.equal(aiResult.tailored.coverLetter, modelOutput.tailored.coverLetter.text);
shouldFailAi = true;
const failure = await analyzeHrAgent({ externalVacancyText: "SQL API", useAi: true });
assert.equal(failure.ai.available, false);
assert.equal(failure.metrics.targetMatch, 100);
await assert.rejects(() => analyzeHrAgent({ selectedVacancyId: "22222222-2222-4222-8222-222222222222" }), /HR_VACANCY_NOT_FOUND/);
console.log("HR Agent checks passed: validation, provenance, score boundaries, funnel, links, AI routing and fallback.");
