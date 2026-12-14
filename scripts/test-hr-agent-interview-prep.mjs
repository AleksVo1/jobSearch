import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import ts from "typescript";
const require = createRequire(import.meta.url), mocks = {};
function load(path) {
  const mod = { exports: {} };
  const code = ts.transpileModule(readFileSync(new URL(path, import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
  vm.runInNewContext(code, { module: mod, exports: mod.exports, require: id => Object.hasOwn(mocks, id) ? mocks[id] : require(id), console, Date, Set, Map, URL, encodeURIComponent });
  return mod.exports;
}
const sql = load("../src/features/sql-trainer/exercises.ts");
mocks["../sql-trainer/exercises"] = sql;
const hrSkills = load("../src/features/hr-agent/hr-skills.ts");
mocks["./hr-skills"] = hrSkills; mocks["@/features/hr-agent/hr-skills"] = hrSkills;
const { buildHrInterviewPrep } = load("../src/features/hr-agent/interview-prep.ts");
const realIds = new Set(sql.sqlTrainerExercises.map(item => item.id));
const categories = new Set(["manual_qa", "api_testing", "web_testing", "mobile_testing", "documentation", "sql", "http_rest", "security_basics", "performance_basics", "automation_basics", "interview", "general"]);
const cases = [
  { id: "case-api", title: "Synthetic API case", category: "api_backend", action: "I compared an API response in Postman.", result: "The corrected response matched the expected data.", situation: "An API response was incorrect.", keywords: ["SQL"], createdAt: "2026-01-01", updatedAt: "2026-01-01" },
  { id: "case-discussion", title: "Synthetic priority case", category: "process_leadership", action: "I discussed the priority with a developer.", result: "We agreed the next verification step.", situation: "A priority needed discussion.", keywords: [], createdAt: "2026-01-01", updatedAt: "2026-01-01" },
];
const description = "Manual QA Engineer\nRequirements: API testing in Postman. SQL queries including LEFT JOIN and GROUP BY.\nResponsibilities: Test design, documentation, and follow-up on defects.";
for (const language of ["uk", "en"]) {
  const prep = buildHrInterviewPrep({ title: "Manual QA Engineer", description, language, cases });
  assert.equal(prep.technicalQuestions.length, 5);
  assert.equal(prep.behavioralQuestions.length, 3);
  assert.equal(prep.sqlExercises.length, 3);
  assert.equal(new Set(prep.sqlExercises.map(item => item.id)).size, 3);
  assert.equal(prep.sqlExercises[0].id, "projects-with-member-count", "Join and grouping requests should prioritize an actual combined exercise");
  for (const task of prep.sqlExercises) { assert(realIds.has(task.id)); assert.equal(new URL(task.href, "https://example.test").searchParams.get("exercise"), task.id); }
  for (const topic of prep.topics) { assert(categories.has(new URL(topic.knowledgeHref, "https://example.test").searchParams.get("category"))); assert(description.includes(topic.jobEvidence)); }
  for (const question of prep.technicalQuestions) assert(description.includes(question.jobEvidence));
  for (const question of prep.behavioralQuestions) for (const hint of question.caseHints) { const original = cases.find(item => item.id === hint.id); assert(original); assert.equal(hint.action, original.action); assert.equal(hint.result, original.result); }
  assert(!prep.topics.some(item => item.key === "http"), "A generic API requirement must not imply REST/HTTP expertise");
  assert(prep.behavioralQuestions[2].caseHints.some(item => item.id === "case-discussion"));
  assert(prep.warnings.some(text => language === "uk" ? text.includes("не відома програма") : text.includes("not a known interview agenda")));
}
const noSql = buildHrInterviewPrep({ title: "Mobile QA", description: "Test Android mobile apps using Appium. No SQL required.", language: "en", cases: [] });
assert.equal(noSql.sqlExercises.length, 0);
assert(!noSql.topics.some(item => item.key === "sql"));
assert(noSql.topics.some(item => item.key === "mobile"));
assert(noSql.behavioralQuestions.every(item => item.caseHints.length === 0));
assert(noSql.checklist.some(text => text.includes("real story")));
for (const text of ["SQL is not required. Test API with Postman.", "SQL не є обов’язковим. Перевірка API.", "We don't use SQL. Test mobile applications.", "NoSQL only: MongoDB."]) {
  assert.equal(buildHrInterviewPrep({ title: "QA", description: text, language: "uk", cases }).sqlExercises.length, 0, text);
}
const nosqlDb = buildHrInterviewPrep({ title: "QA", description: "Work with MongoDB databases and API checks.", language: "en", cases });
assert.equal(nosqlDb.sqlExercises.length, 0);
assert.equal(nosqlDb.topics.find(item => item.key === "sql").label, "Data work");
assert.equal(new URL(nosqlDb.topics.find(item => item.key === "sql").knowledgeHref, "https://example.test").searchParams.get("category"), "general");
assert.equal(buildHrInterviewPrep({ title: "QA", description: "Not only SQL but API testing.", language: "en", cases: [] }).sqlExercises.length,3);
const database = buildHrInterviewPrep({ title: "QA", description: "Потрібна робота з базами даних.", language: "uk", cases: [] });
assert.equal(database.sqlExercises.length, 3); assert(database.warnings.some(text => text.includes("не підтверджує використання SQL")));
const headingsOnly = buildHrInterviewPrep({title:"QA",description:"Requirements\nSQL queries and API testing.\nResponsibilities\nMaintain checks.",language:"en",cases:[]});assert(!headingsOnly.topics.some(item=>item.key==="design"),"Section headings must not invent a test-design requirement");
const unknown = buildHrInterviewPrep({ title: "Open role", description: "Help our team deliver useful products.", language: "en", cases: [] });
assert.equal(unknown.technicalQuestions.length, 5); assert.equal(unknown.behavioralQuestions.length, 3); assert.equal(unknown.topics.length, 0); assert.equal(unknown.sqlExercises.length, 0); assert(unknown.warnings.some(text => text.includes("No technical stack")));
assert(unknown.technicalQuestions.every(item => item.jobEvidence === "Help our team deliver useful products."));
const empty = buildHrInterviewPrep({ title: "", description: "", language: "uk", cases: [] });
assert.equal(empty.technicalQuestions.length, 5); assert(empty.technicalQuestions.every(item => item.jobEvidence === ""));
const long = "A".repeat(700) + " SQL queries and JOINs are required. " + "B".repeat(700);
const bounded = buildHrInterviewPrep({ title: "QA", description: long, language: "en", cases: [] });
assert(bounded.topics.find(item => item.key === "sql").jobEvidence.includes("SQL")); assert(bounded.topics.every(item => item.jobEvidence.length <= 350));
const tagOnly = buildHrInterviewPrep({ title: "QA", description: "Use SQL queries.", language: "en", cases: [{ ...cases[0], action: "I wrote a document.", result: "The document was reviewed.", keywords: ["SQL", "API"] }] });
assert(!tagOnly.behavioralQuestions.flatMap(item => item.caseHints).some(item => item.id === "case-api"), "Tags alone must not become case evidence");
const seniorityScenarios = [
  ["Junior QA Engineer", "You report to the QA Lead. Pair with Senior engineers. Test checkout APIs.", "en", "junior"],
  ["QA Engineer", "Collaborate with the QA Lead and practice API testing.", "en", "unspecified"],
  ["QA Engineer (reports to the QA Lead)", "Check checkout APIs.", "en", "unspecified"],
  ["QA Engineer", "QA Lead not required. Minimum 5+ years of industry experience.", "en", "unspecified"],
  ["Інженер із тестування", "Долучайтеся до аналізу наслідків дефектів.", "uk", "unspecified"],
  ["Інженер із тестування", "Ви звітуватимете тімліду й перевірятимете відповіді API.", "uk", "unspecified"],
  ["Тестувальник — аналіз наслідків", "Перевірка змін вебзастосунку.", "uk", "unspecified"],
  ["Молодший інженер із тестування", "Працюватимете з тімлідом.", "uk", "junior"],
  ["QA Lead", "Mentor junior testers and plan the verification scope.", "en", "lead_staff"],
  ["QA Automation Lead", "Coordinate test coverage across squads.", "en", "lead_staff"],
  ["Lead SDET", "Design testing infrastructure for releases.", "en", "lead_staff"],
  ["Staff QA Engineer", "Collaborate with the QA Lead.", "en", "lead_staff"],
  ["Тімлід команди тестування", "Відповідальність за QA у продукті.", "uk", "lead_staff"],
  ["Лід команди тестування", "Підтримка команди.", "uk", "lead_staff"],
  ["Старший інженер із тестування", "Звітуватимете керівнику QA.", "uk", "senior"],
  ["Middle QA Engineer", "Reports to the QA Lead.", "en", "middle"],
];
assert.deepEqual(
  seniorityScenarios.map(([title, description, language]) => [title, buildHrInterviewPrep({ title, description, language, cases: [] }).detectedSeniority]),
  seniorityScenarios.map(([title, , , expected]) => [title, expected]),
  "Interview seniority describes the hiring role, not a colleague, a years threshold or a substring",
);
const juniorWithApi = buildHrInterviewPrep({
  title: "Junior QA Engineer",
  description: "You report to the QA Lead. Test checkout APIs with Postman.",
  language: "en",
  cases: [],
});
assert(juniorWithApi.topics.some(item => item.key === "api"), "Keep using the job description for technical topics");
console.log("Interview prep passed: deterministic 5 technical/3 behavioral practice questions, original case facts, real SQL exercise IDs, JOIN/GROUP BY priority, no-SQL/NoSQL boundaries, bilingual topics, bounded original quotes, missing-stack uncertainty and valid knowledge links.");
