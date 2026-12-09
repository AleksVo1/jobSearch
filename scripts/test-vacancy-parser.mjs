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

// 4. Work format must prioritize location/title and ignore 'remote debugging' or 'no remote'
assert.equal(
  normalizeWorkFormat("Київ (офіс)", "QA Engineer", "Experience with remote debugging in Chrome DevTools. No remote work."),
  "office"
);
assert.equal(
  normalizeWorkFormat("Remote, Ukraine", "Senior QA Engineer", "Optional office visits in Kyiv."),
  "remote"
);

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

console.log("All vacancy parser & normalization checks passed!");
