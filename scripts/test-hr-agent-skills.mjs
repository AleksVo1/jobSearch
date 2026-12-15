import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import ts from "typescript";

const require = createRequire(import.meta.url);
const mocks = {};

function load(path) {
  const mod = { exports: {} };
  const code = ts.transpileModule(readFileSync(new URL(path, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText;
  vm.runInNewContext(code, {
    module: mod,
    exports: mod.exports,
    require: id => (Object.hasOwn(mocks, id) ? mocks[id] : require(id)),
    console,
    Date,
    Map,
    Set,
    Error,
    URL,
    Request,
    Response,
    TextDecoder,
    RegExp,
    Array,
    encodeURIComponent,
  });
  return mod.exports;
}

const hrSkills = load("../src/features/hr-agent/hr-skills.ts");
mocks["./hr-skills"] = hrSkills;
mocks["@/features/hr-agent/hr-skills"] = hrSkills;

const { routeHrSkills, detectHrTargetSeniority, HR_SKILLS_REGISTRY, HR_SKILLS_SOURCE } = hrSkills;

// 1. Registry & routing checks
assert(HR_SKILLS_REGISTRY.length >= 12, "Expected distilled hr-skills registry");
assert.equal(HR_SKILLS_SOURCE, "tuanductran/hr-skills@1.0.1");

assert.equal(detectHrTargetSeniority("Senior QA Engineer (6+ years)"), "senior");
assert.equal(detectHrTargetSeniority("QA Tech Lead / Test Manager"), "lead_staff");
assert.equal(detectHrTargetSeniority("Middle Manual QA Engineer"), "middle");
assert.equal(detectHrTargetSeniority("Junior QA Engineer (0-1 years)"), "junior");
assert.equal(detectHrTargetSeniority("Manual QA Engineer"), "unspecified");

const qaXray = routeHrSkills({
  text: "Senior QA Engineer with Playwright, Swagger, Postman, k6 load testing, and AI-assisted LLM testing.",
  workflow: "xray",
  language: "uk",
});
assert.equal(qaXray.seniority, "senior");
assert(qaXray.activeSkills.some(s => s.id === "hr-recruiting"));
assert(qaXray.activeSkills.some(s => s.id === "hr-job-description"));
assert(qaXray.activeSkills.some(s => s.id === "hr-qa"));
assert(qaXray.promptBlock.includes("NEVER invent facts"));
assert(qaXray.interviewProbes.length >= 3);

const aiBackend = routeHrSkills({
  text: "Staff Backend Engineer working with NestJS, PostgreSQL, Kafka, RAG, and LLM agentic workflows.",
  workflow: "prescreen",
  language: "en",
});
assert.equal(aiBackend.seniority, "lead_staff");
assert(aiBackend.activeSkills.some(s => s.id === "hr-interviewing"));
assert(aiBackend.activeSkills.some(s => s.id === "hr-candidate-assessment"));
assert(aiBackend.activeSkills.some(s => s.id === "hr-backend" || s.id === "hr-ai"));

// 2. Regression tests for recruiting-service bug fixes
const recruiting = load("../src/features/hr-agent/recruiting.ts");
mocks["@/features/hr-agent/recruiting"] = recruiting;
mocks["./recruiting"] = recruiting;
mocks["@/env"] = {
  getAiEnv: () => ({ OPENAI_MODEL: "gpt-5.4-mini", OPENAI_API_KEY: "test", OPENAI_TIMEOUT_MS: 1000 }),
  getHrAiAvailability: () => ({ configured: true, providers: ["openai", "gemini"], primary: "openai", model: "gpt-5.4-mini" }),
};
mocks["@/server/services/hr-ai-client"] = { callHrStructuredAi: async () => ({ result: {}, provider: "openai", model: "gpt-5.4-mini" }), HrAiClientError: class extends Error {} };
mocks["@/server/services/hr-agent-service"] = { getHrAgentContext: async () => ({ resume: null, vacancies: [] }), validateHrAgentDraftLanguage: () => {} };
mocks["@/server/services/hr-agent-case-service"] = { listHrUserCases: async () => [], getHrUserCase: async () => null };
mocks["@/server/services/vacancy-query-service"] = { getVacancyById: async () => null };
mocks["@/server/services/hr-agent-analysis-repository"] = { getStoredHrJobAnalysis: async () => null, storeHrJobAnalysis: async () => {} };
mocks["@/features/ai/cover-letter-grounding"] = { buildCoverLetterSources: () => ({ resumeSources: [], vacancySources: [] }) };
mocks["@/features/ai/prompt-policy"] = { withPromptPolicy: text => text };
mocks.openai = { __esModule: true, default: class {} };

const recruitingService = load("../src/server/services/hr-agent-recruiting-service.ts");

// Bug #1 regression: selectHrRelevantCases returns up to 3 relevant cases (not truncated to 1)
const fourApiCases = [1, 2, 3, 4].map(n => ({
  id: `00000000-0000-4000-8000-00000000000${n}`,
  title: `API bug investigation #${n}`,
  category: "api_backend",
  situation: "An API response returned mismatched totals.",
  action: "I verified API payloads and database rows using Postman and SQL.",
  result: "The backend defect was fixed before release.",
  keywords: ["API", "Postman", "SQL"],
  createdAt: "2026-10-01",
  updatedAt: "2026-10-01",
}));
const selectedCases = recruitingService.selectHrRelevantCases(fourApiCases, "How do you investigate API defects?", "Requirements: API testing and SQL.");
assert.equal(selectedCases.length, 3, "selectHrRelevantCases must return up to 3 relevant cases");

// Bug #2 regression: standard acronyms do not trigger false-positive Unsupported identifier
assert.doesNotThrow(() =>
  recruitingService.validateHrCaseAnswer(
    "I verified the UI and E2E checkout flow under our SLA criteria using STAR examples.",
    "I verified the checkout flow before release and reported two defects.",
  ),
);
assert.throws(
  () => recruitingService.validateHrCaseAnswer("I used Docker to fix 99 bugs.", "I reported 2 bugs."),
  /Unsupported/,
);
assert.throws(
  () => recruitingService.validateHrCaseAnswer("I built SuperWidget for the team.", "I reported 2 bugs."),
  /Unsupported identifier/,
);

// 3. Resume audit 2026 QA vocabulary + activeSkills
const textTools = load("../src/features/hr-agent/text.ts");
mocks["./text"] = textTools;
const resumeAudit = load("../src/features/hr-agent/resume-audit.ts");
const audit = resumeAudit.buildHrResumeAudit({
  text: "Summary\nSenior QA Engineer with 6+ years of experience.\nSkills\nSwagger, Qase, k6, Selenide, RestAssured, GitHub Actions\nExperience\n- Automated API checks with RestAssured and Swagger in GitHub Actions.\n- Ran exploratory testing and smoke testing before release.",
  language: "en",
  resume: { id: "r1", title: "CV", source: "uploaded", updatedAt: null },
  vacancy: { id: "v1", title: "Senior QA Engineer" },
  description: "Requirements\nSwagger, Qase, k6, Selenide, RestAssured, GitHub Actions, exploratory testing, LLM testing.",
  cases: [],
  inputHash: "hash1",
});
const detectedSkillNames = audit.skills.map(s => s.skill);
for (const expected of ["Swagger", "Qase", "k6", "Selenide", "RestAssured", "GitHub Actions", "Exploratory testing", "AI / LLM"]) {
  assert(detectedSkillNames.includes(expected), `Expected resume audit to recognize ${expected}`);
}
assert.equal(audit.detectedSeniority, "senior");
assert(audit.activeSkills.some(s => s.id === "hr-qa"));

// 4. Interview prep 2026 QA topics + activeSkills + followUpProbes
const sql = load("../src/features/sql-trainer/exercises.ts");
mocks["../sql-trainer/exercises"] = sql;
const interviewPrep = load("../src/features/hr-agent/interview-prep.ts");
const prep = interviewPrep.buildHrInterviewPrep({
  title: "Senior QA Engineer (AI & Performance)",
  description: "Requirements:\nPerformance testing with k6 and JMeter.\nTesting LLM and RAG features.\nOWASP and RBAC security testing.",
  language: "uk",
  cases: [],
});
const topicKeys = prep.topics.map(t => t.key);
assert(topicKeys.includes("performance"), "Expected performance topic");
assert(topicKeys.includes("ai_qa"), "Expected ai_qa topic");
assert(topicKeys.includes("security"), "Expected security topic");
assert.equal(prep.technicalQuestions.length, 5);
assert.equal(prep.behavioralQuestions.length, 3);
assert(prep.activeSkills.some(s => s.id === "hr-qa"));
assert(prep.followUpProbes.length >= 3);

console.log("HR Agent skills & bug-fix regression tests passed!");
