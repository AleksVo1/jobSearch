import assert from "node:assert/strict";
import fs from "node:fs";
import Module from "node:module";
import path from "node:path";
import ts from "typescript";

const root = process.cwd();
const originalResolve = Module._resolveFilename;
Module._resolveFilename = function (request, parent, isMain, options) {
  const base = request.startsWith("@/")
    ? path.join(root, "src", request.slice(2))
    : request.startsWith(".") && parent
      ? path.resolve(path.dirname(parent.filename), request)
      : null;
  if (base) {
    for (const candidate of [base, `${base}.ts`, `${base}.tsx`, path.join(base, "index.ts")]) {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
    }
  }
  return originalResolve.call(this, request, parent, isMain, options);
};

Module._extensions[".ts"] = (mod, filename) => {
  const code = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
    fileName: filename,
  }).outputText;
  mod._compile(code, filename);
};

const req = Module.createRequire(import.meta.url);
const {
  inferExperienceLevel,
  inferQaType,
  normalizeWorkFormat,
  normalizeSalary,
  calculateQaRelevance,
  hasNewQaEvidence,
  normalizeVacancy,
} = req(path.join(root, "src/server/services/vacancy-normalization.ts"));
const { douDate } = req(path.join(root, "src/server/connectors/dou/listings-client.ts"));
const { mapDouVacancy } = req(path.join(root, "src/server/connectors/dou/mapper.ts"));
const { mapRobotaVacancy } = req(path.join(root, "src/server/connectors/robota/mapper.ts"));
const { isAutomaticSyncWindow } = req(path.join(root, "src/server/cron/automatic-sync-schedule.ts"));

// 1. Experience level must NOT misclassify Senior/Lead as trainee/junior due to internal/international/mentoring junior
assert.equal(
  inferExperienceLevel("Senior QA Engineer", "Work with internal tools in an international team over the internet."),
  "senior"
);
assert.equal(
  inferExperienceLevel("QA Tech Lead", "Mentoring junior QA engineers and reviewing middle engineers' test plans."),
  "lead"
);
assert.equal(
  inferExperienceLevel("QA Engineer", "Looking for a middle specialist with 3+ years of experience."),
  "middle"
);
assert.equal(
  inferExperienceLevel("QA Intern / Trainee", "Entry-level internship program."),
  "trainee"
);

// 2. Manual QA with Postman / API testing must remain manual, not automation/mixed
assert.equal(
  inferQaType("Manual QA Engineer", "Functional testing, regression testing, Postman, API testing, Jira, SQL."),
  "manual"
);
assert.equal(
  inferQaType("QA Automation Engineer", "Java, Playwright, Selenium, CI/CD, API testing."),
  "automation"
);

// 3. Negative patterns must NOT penalize real QA vacancies mentioning Chrome, CRM, HR interview, designers
const crmQa = calculateQaRelevance(
  "Senior QA Engineer",
  "Testing web CRM panels in Chrome DevTools, collaborating with designers and product managers, HR interview first, Postman, SQL, regression testing."
);
assert.equal(crmQa.isRelevant, true, `Expected QA vacancy with CRM/Chrome/HR interview to be relevant, got score=${crmQa.score}`);

const nonQa = calculateQaRelevance(
  "HR Recruiter",
  "Hiring QA engineers and developers for IT projects."
);
assert.equal(nonQa.score < crmQa.score, true);

// 3a. Short but precise role names cross the normal threshold without inflating
// already-relevant jobs or changing their identity. Salary is not a QA signal.
for (const title of [
  "Mobile QA", "QA Mobile", "Senior Mobile QA", "QA Lead", "Lead QA", "QA Team Lead",
  "QA Tech Lead", "Head of QA", "Quality Assurance Lead", "Senior SDET", "SDET (Java)",
  "Software Development Engineer in Test", "Software Engineer in Test", "Software Developer in Test",
]) {
  const result = calculateQaRelevance(title);
  assert.deepEqual(result, { isRelevant: true, score: 35 }, title);
}
assert.equal(inferQaType("Senior SDET"), "automation");
assert.equal(inferQaType("Software Development Engineer in Test"), "automation");
assert.equal(inferQaType("SDET", "Manual testing and automated tests."), "mixed");
assert.deepEqual(calculateQaRelevance("Mobile QA Engineer"), { isRelevant: true, score: 64 });
assert.deepEqual(calculateQaRelevance("QA"), { isRelevant: false, score: 30 });
for (const [title, description, companyName] of [
  ["QA Lead Generator"], ["SDETrainee"], ["Executive Assistant to QA Lead"],
  ["Sales", "Mobile QA"], ["Recruiter", "Hiring a Senior SDET."],
  ["Customer Support", "Reports to the QA Lead."], ["Receptionist", "", "Senior SDET"],
  ["QA Lead", "Pharmaceutical GMP"], ["QA Lead", "HACCP for food safety"],
  ["QA Lead", "Call center quality monitoring"], ["Mobile QA", "", "MilTech Ltd"],
  ["Senior SDET", "Defence Tech"], ["QA Lead", "Оборонна промисловість"],
]) {
  assert.equal(normalizeVacancy({ source: "dou", title, description, companyName }).isRelevant, false, title);
}
assert.equal(mapRobotaVacancy({ id: 52, name: "QA Lead", companyName: "MedTech", salary: 12000 }).isRelevant, true);
const initial = normalizeVacancy({ source: "dou", title: "QA" });
const improved = { ...initial, description: "Write test cases for web applications. API testing with Postman." };
assert.equal(hasNewQaEvidence(initial, improved), true);
assert.equal(hasNewQaEvidence(improved, { ...improved, companyName: "Mobile QA" }), false);
for (const title of ["Software Engineer", "HR Recruiter", "QA Recruiter", "Customer Success"]) {
  assert.equal(hasNewQaEvidence(initial, { ...improved, title }), false, title);
}
assert.equal(hasNewQaEvidence(initial, { ...improved, companyName: "Mil-Tech" }), false);

// 4. Work format must prioritize location/title and ignore 'remote debugging' or 'no remote'
assert.equal(
  normalizeWorkFormat("Київ (офіс)", "QA Engineer", "Experience with remote debugging in Chrome DevTools. No remote work."),
  "office"
);
assert.equal(
  normalizeWorkFormat("Remote, Ukraine", "Senior QA Engineer", "Optional office visits in Kyiv."),
  "remote"
);

// 4a. Ukrainian work arrangements: explicit labels, not negations or tooling.
for (const [label, expected] of [
  ["Дистанційно", "remote"],
  ["Одеса (дистанційна робота)", "remote"],
  ["ДИСТАНЦІЙНИЙ ФОРМАТ", "remote"],
  ["Віддалено", "remote"],
  ["Є можливість віддаленої роботи", "remote"],
  ["Працюємо у дистанційному форматі", "remote"],
  ["Не передбачена дистанційна робота", "unknown"],
  ["Не передбачено віддаленої роботи", "unknown"],
  ["Віддалена робота не передбачена", "unknown"],
  ["Без дистанційної роботи", "unknown"],
  ["Офіс у Києві. Не передбачено віддаленої роботи", "office"],
  ["Досвід віддаленого налагодження та віддалений доступ", "unknown"],
  ["Віддалена діагностика", "unknown"],
  ["Experience with remote debugging. No remote work.", "unknown"],
]) {
  assert.equal(normalizeWorkFormat(label), expected, label);
}

// A mandatory visit disqualifies a remote-only label; optional benefits do not.
for (const [description, expected] of [
  ["Hybrid: mandatory office in Kyiv twice a week.", "hybrid"],
  ["Обов’язкові візити до офісу в Києві двічі на тиждень.", "hybrid"],
  ["Візити до офісу не обов'язкові.", "remote"],
  ["Office visits are not required.", "remote"],
  ["Microsoft Office required.", "remote"],
  ["Два дні вдома, офіс двічі на тиждень.", "hybrid"],
  ["In the office twice a week.", "hybrid"],
  ["Optional office twice a week.", "remote"],
]) {
  assert.equal(normalizeWorkFormat("Remote, Ukraine", "QA Engineer", description), expected, description);
}

// 4b. The Ukrainian title is a signal only for the role itself, not when mentioned in the description.
const uaDescription = "Ручне тестування мобільного застосунку. Тестування API, Postman, SQL.";
const uaJob = mapDouVacancy({
  title: "Тестувальник ПЗ в Acme, Дистанційно",
  link: "https://example.invalid/ua-qa",
  description: uaDescription,
});
assert.equal(uaJob.isRelevant, true);
assert.equal(uaJob.qaType, "manual");
assert.equal(uaJob.workFormat, "remote");
assert.equal(calculateQaRelevance("Інженер з тестування", uaDescription).isRelevant, true);
assert.equal(calculateQaRelevance("Тестувальник ПЗ", "Функціональне тестування").isRelevant, true);
assert.equal(calculateQaRelevance("Тестувальник ПЗ", "Тестування API").isRelevant, true);
assert.equal(calculateQaRelevance("Інженер з тестування", "Ручне тестування побутової техніки").isRelevant, false);
assert.equal(calculateQaRelevance("Тестувальник ПЗ", "").isRelevant, false);
assert.equal(calculateQaRelevance("Тестувальник ПЗ", "Capital building").isRelevant, false);
assert.equal(calculateQaRelevance("Рекрутер", "Тестувальник ПЗ. " + uaDescription).isRelevant, false);
assert.equal(calculateQaRelevance("Тестувальник обладнання", uaDescription).isRelevant, false);
assert.equal(inferQaType("Тестувальник ПЗ", "Playwright, API, SQL"), "automation");

// 5. Djinni JSON-LD baseSalary USD extraction
const djinniSalary = normalizeSalary({
  source: "djinni",
  title: "Senior QA",
  salaryText: JSON.stringify({
    "@type": "MonetaryAmount",
    currency: "USD",
    value: { "@type": "QuantitativeValue", minValue: 3000, maxValue: 4500 },
  }),
});
assert.equal(djinniSalary.min, 3000);
assert.equal(djinniSalary.max, 4500);
assert.equal(djinniSalary.currency, "USD");

// 6. DOU relative dates ("сьогодні", "вчора") and English " at " title delimiter
const now = new Date("2026-12-09T10:00:00Z");
assert.equal(douDate("сьогодні", now), "2026-12-09T00:00:00.000Z");
assert.equal(douDate("вчора", now), "2026-12-08T00:00:00.000Z");

const douEn = mapDouVacancy({
  title: "Senior QA Engineer at Acme Corp, Kyiv",
  link: "https://jobs.dou.ua/companies/acme/vacancies/12345/",
  description: "Senior QA Engineer testing web apps with Playwright and SQL.",
});
assert.equal(douEn.title, "Senior QA Engineer");
assert.equal(douEn.companyName, "Acme Corp");
assert.equal(douEn.locationNormalized, "Kyiv");

// 7. robota.ua salary currency defaults to UAH when numeric salary is present
const robotaJob = mapRobotaVacancy({
  id: 999,
  name: "Manual QA Engineer",
  notebookId: 42,
  companyName: "TestCo",
  cityName: "Одеса",
  date: "2026-12-09T09:30:00",
  description: "Manual testing, regression testing, Postman, Jira.",
  salary: 45000,
  salaryFrom: 40000,
  salaryTo: 50000,
});
assert.equal(robotaJob.salary.currency, "UAH");
assert.equal(robotaJob.salary.min, 40000);
assert.equal(robotaJob.salary.max, 50000);

// 8. Automatic sync window tolerates Vercel Cron jitter (09:00–09:10 Kyiv time = 07:00–07:10 UTC in winter)
assert.equal(isAutomaticSyncWindow(new Date("2026-12-09T07:04:00Z")), true);
assert.equal(isAutomaticSyncWindow(new Date("2026-12-09T07:25:00Z")), false);

// 9. QA Manager / QA Director / Test Manager / QC / AQA roles must remain relevant and get classified accurately
for (const title of [
  "QA Manager",
  "Senior QA Manager",
  "Test Manager",
  "Quality Assurance Manager",
  "QA Director",
  "IT Quality Governance & Assurance Manager",
  "QA Practice Lead",
]) {
  const normalized = normalizeVacancy({
    source: "dou",
    sourceCategory: "QA",
    title,
    description: "Manage QA processes, release readiness, mentoring, quality standards.",
  });
  assert.equal(normalized.isRelevant, true, `Expected ${title} to be relevant`);
  assert.equal(normalized.itDomain, "qa", `Expected ${title} to map to qa domain`);
  assert.equal(normalized.subSpecialization, "qa_management", `Expected ${title} subSpecialization qa_management`);
}

for (const [title, desc] of [
  ["Quality Assurance Engineer", "Testing web products and release candidates."],
  ["Quality Control Engineer", "Functional testing and defect verification."],
  ["Junior QC Specialist (PC Requirements Team)", "Testing PC builds and verifying requirements."],
  ["Інженер з автоматизованого тестування ПЗ (AQA)", "Автоматизоване тестування веб-сервісів та API."],
  ["Middle QA (Embedded/Hardware)", "Firmware and embedded device testing."],
]) {
  const normalized = normalizeVacancy({
    source: "dou",
    sourceCategory: "QA",
    title,
    description: desc,
  });
  assert.equal(normalized.isRelevant, true, `Expected ${title} to be relevant`);
  assert.equal(normalized.itDomain, "qa", `Expected ${title} itDomain qa`);
}

// QA Director appearing under DOU Engineering Manager category still classifies as QA Management
const qaDirectorFromEm = normalizeVacancy({
  source: "dou",
  sourceCategory: "Engineering Manager",
  title: "QA Director",
  description: "Lead engineering quality organization and release governance.",
});
assert.equal(qaDirectorFromEm.itDomain, "qa");
assert.equal(qaDirectorFromEm.subSpecialization, "qa_management");
assert.equal(qaDirectorFromEm.isRelevant, true);

// 10. Multi-IT domain classification & non-IT noise rejection
const frontendJob = normalizeVacancy({
  source: "dou",
  sourceCategory: "Front End",
  title: "Senior React Developer",
  description: "React, TypeScript, Next.js web platform.",
});
assert.equal(frontendJob.itDomain, "frontend");
assert.equal(frontendJob.subSpecialization, "nextjs");
assert.equal(frontendJob.isRelevant, true);

const pythonBackend = normalizeVacancy({
  source: "djinni",
  sourceCategory: "Python",
  title: "Middle Python Engineer",
  description: "FastAPI, PostgreSQL, Docker, AWS.",
});
assert.equal(pythonBackend.itDomain, "backend");
assert.equal(pythonBackend.subSpecialization, "python");
assert.equal(pythonBackend.isRelevant, true);

const fullstackJob = normalizeVacancy({
  source: "djinni",
  sourceCategory: "Fullstack",
  title: "Fullstack Developer (Node.js + React)",
  description: "Building SaaS product with TypeScript and PostgreSQL.",
});
assert.equal(fullstackJob.itDomain, "fullstack");
assert.equal(fullstackJob.isRelevant, true);

const constructionPm = normalizeVacancy({
  source: "robota",
  title: "Менеджер будівельних проєктів",
  description: "Будівництво сонячних електростанцій та контроль підрядників.",
});
assert.equal(constructionPm.isRelevant, false);

const itPm = normalizeVacancy({
  source: "robota",
  title: "IT Project Manager",
  description: "Managing agile software delivery teams in Jira and Scrum.",
});
assert.equal(itPm.itDomain, "product_project");
assert.equal(itPm.subSpecialization, "project_manager");
assert.equal(itPm.isRelevant, true);


for (const [title, domain] of [
  ["Дизайнер", "design"], ["Аналітик даних", "data_ai"], ["Проєктний менеджер", "product_project"],
  ["Фронтенд-розробник", "frontend"], ["Техпідтримка", "support_docs"], ["Рекрутер", "non_tech_it"],
  ["Мобільний розробник", "mobile"], ["Бекенд-розробниця", "backend"], ["Фулстек-розробник", "fullstack"],
]) {
  const job = normalizeVacancy({source:"robota", title, description:"Робота з продуктовою командою. QA, Postman, Selenium."});
  assert.equal(job.itDomain, domain, title);
  assert.equal(job.qaType, "unknown", title + " is not a testing position");
}

// Keep a selected Mobile stack tied to primary role evidence, not incidental mentions.
for (const [source, title, description, sourceCategory, domain, stack] of [
  ["robota", "Middle Flutter Developer", "", null, "mobile", "flutter"],
  ["dou", "Mobile Developer", "Build apps for Android and iOS", "Flutter", "mobile", "flutter"],
  ["robota", "Android Developer", "Kotlin; some exposure to Flutter and Dart", null, "mobile", "android"],
  ["robota", "Mobile Developer", "Dart tools only", null, "mobile", null],
  ["djinni", "QA Engineer", "Testing Flutter apps", "Flutter", "qa", null],
]) {
  const normalized = normalizeVacancy({ source, title, description, sourceCategory });
  assert.equal(normalized.itDomain, domain, title);
  if (domain === "mobile") assert.equal(normalized.subSpecialization, stack, title);
  if (title === "Middle Flutter Developer") assert.equal(normalized.isRelevant, true);
}

console.log("All vacancy parser & normalization checks passed!");
