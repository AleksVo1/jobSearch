import assert from "node:assert/strict";
import crypto from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import { z } from "zod";
import * as atsSchemas from "../src/features/ats/schemas.ts";
import * as builderTypes from "../src/features/resume-builder/types.ts";

import * as heuristics from "../src/features/ats/audit-heuristics.ts";
import * as keywords from "../src/features/ats/qa-keywords.ts";
import { hasOriginalAtsFeedback, localizeAtsFeedback } from "../src/features/ats/localize-feedback.ts";
import * as engine from "../src/server/services/ats-analysis-engine.ts";
import * as scoring from "../src/server/services/ats-score-service.ts";

// Exercise the same v12 payloads that can be read from storage, without a
// database, account, blob read or network request. Only expose internal pure
// functions in this test context; no changes to the production service API.
const source = readFileSync(new URL("../src/server/services/ats-check-service.ts", import.meta.url), "utf8");
const service = {};
const imports = new Map([
  ["@/features/ats/audit-heuristics", heuristics],
  ["@/features/ats/qa-keywords", keywords],
  ["@/server/services/ats-analysis-engine", engine],
  ["@/server/services/ats-score-service", scoring],
]);
runInNewContext(ts.transpileModule(source + "\nexport { buildAtsPayload, buildSummary };", {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, { exports: service, require: name => imports.get(name) ?? {} });

function saved(text) {
  return structuredClone({
    ...service.buildAtsPayload({ fileType: "pdf", fileSizeBytes: 4200 }, text),
    id: "cached", resumeId: "fixture", inputHash: "same-hash",
    createdAt: "2025-01-01T00:00:00Z", updatedAt: "2025-01-01T00:00:00Z",
  });
}

const strong = `Synthetic Candidate
QA Engineer
Remote | example@example.com | +380 00 000 00 00 | linkedin.com/in/fixture
Summary
Tests web and mobile applications, including payment flows, and documents release risks with concrete examples.
Skills
Manual testing, API testing, Postman, SQL, Jira
Work Experience
Sample Company
QA Engineer
Jan 2020 – Present
- Tested 120 API endpoints with Postman for regression coverage.
- Automated 10 SQL checks and tracked 4 defects in Jira.
- Verified 15 manual testing and API testing scenarios before release.
Education
Sample University`;
const risks = `Synthetic Candidate
Manual QA Engineer
Remote | test69@example.com
Skills
Playwright, Appium, GitHub Actions, Docker, Jenkins
Work Experience
QA Engineer / Full time
Jan 2020 – Dec 2020
- IOS,, Freelanshunt □
QA Engineer
01.2021 – Present
- Tested 20 hyphen-
ated cases
QA Engineer
Jan 2022 – Present
- Verified sample
Role      Company
Role      Company
Role      Company
Role      Company`;

function checkCopy(result, language) {
  const values = [
    result.summary, ...result.goodPoints,
    ...result.issues.flatMap(issue => [issue.title, issue.description, issue.impact]),
    ...result.improvements.flatMap(item => [item.title, item.howToFix]),
    ...result.analysis.categories.map(category => category.label),
    ...result.analysis.checks.flatMap(check => [check.label, check.message, check.recommendation]),
  ].filter(Boolean);
  for (const value of values) {
    if (language === "en") assert.doesNotMatch(value, /\p{Script=Cyrillic}/u);
    else assert.match(value, /\p{Script=Cyrillic}/u);
  }
}

test("real uploaded-file payloads cover all issue codes, strengths, summary branches and both languages", () => {
  const issueCodes = new Set();
  for (const raw of [saved("Short"), saved(risks), saved(strong)]) {
    for (const issue of raw.issues) issueCodes.add(issue.code);
    assert.equal(hasOriginalAtsFeedback(raw), false);
    for (const language of ["uk", "en"]) {
      const result = localizeAtsFeedback(raw, language);
      checkCopy(result, language);
      assert.deepEqual(result.analysis, result.parsedDataPreview.analysis);
      assert.equal(result.analysis.checks.length, 35);
      assert.equal(result.analysis.categories.length, 6);
      assert.deepEqual(result.issues.map(i => [i.code, i.severity]), raw.issues.map(i => [i.code, i.severity]));
      assert.deepEqual(result.improvements.map(i => i.issueCode), raw.improvements.map(i => i.issueCode));
    }
  }
  assert.equal(issueCodes.size, 14);
  assert.equal(saved(strong).goodPoints.length, 10);
  for (const status of ["excellent", "good", "medium", "high_risk"]) {
    for (const count of [0, 2]) {
      const raw = { ...saved(strong), status, summary: service.buildSummary(status, count) };
      assert.equal(hasOriginalAtsFeedback(raw), false);
      assert.doesNotMatch(localizeAtsFeedback(raw, "en").summary, /\p{Script=Cyrillic}/u);
    }
  }
});

test("conditional findings, numeric evidence and tool names survive both language projections", () => {
  const positive = {
    source: "uploaded", fileFormatSupported: true, fileSizeOk: true, textSelectable: true,
    cleanExtraction: true, singleColumnLikely: true, nameFound: true, emailFound: true,
    phoneFound: true, locationFound: true, professionalLinkFound: true, summaryFound: true,
    skillsFound: true, experienceFound: true, educationFound: true, standardHeadings: true,
    datesConsistent: true, chronologyComplete: true, targetTitleFound: true,
    summaryLength: 154, wordCount: 433, bulletCount: 13, rolesCount: 2, shortBulletCount: 0,
    longBulletCount: 0, quantifiedBulletCount: 7, actionVerbBulletCount: 11,
    duplicateBulletCount: 0, keywordCount: 16, keywordUniverseSize: 24, evidencedSkillCount: 6,
    firstPersonCount: 0, buzzwordCount: 0,
  };
  for (const options of [
    {}, { summaryLength: 32, wordCount: 127, keywordCount: 1, evidencedSkillCount: 0 },
    { fileFormatSupported: false, fileSizeOk: false, chronologyComplete: false, datesConsistent: false,
      cleanExtraction: false, summaryFound: false, wordCount: 79, rolesCount: 0, bulletCount: 0 },
    { summaryLength: 508, wordCount: 1624, hyphenatedBreakCount: 16, usesDotNumericDates: true,
      chronologyOrdered: false, concurrentActiveRolesCount: 3, maxConcurrentRolesCount: 5,
      employmentTypeInTitleCount: 4, typoOrPunctuationIssueCount: 2, emailProfessional: false,
      titlePositioningConflict: true, unverifiedCoreSkillsCount: 3, totalSkillsListed: 62,
      unverifiedCoreSkills: ["Playwright", "GitHub Actions", "k6"], shortBulletCount: 2,
      longBulletCount: 4, firstPersonCount: 2, buzzwordCount: 3, duplicateBulletCount: 1,
      actionVerbBulletCount: 6, quantifiedBulletCount: 4, rolesCount: 8 },
  ]) {
    const analysis = engine.buildAtsAnalysis({ ...positive, ...options });
    const original = { ...saved(strong), analysis, parsedDataPreview: {} };
    assert.equal(hasOriginalAtsFeedback(original), false);
    for (const language of ["uk", "en"]) {
      const result = localizeAtsFeedback(original, language);
      checkCopy(result, language);
      assert.equal(result.parsedDataPreview.analysis, undefined);
      assert.equal(engine.calculateAnalysisScore(result.analysis), engine.calculateAnalysisScore(original.analysis));
      for (const [i, item] of result.analysis.checks.entries()) {
        const raw = original.analysis.checks[i];
        assert.deepEqual([item.id, item.category, item.status], [raw.id, raw.category, raw.status]);
        const evidence = text => text.match(/\d+|Playwright|GitHub Actions|k6/g);
        assert.deepEqual(evidence(item.message), evidence(raw.message));
        assert.equal(item.recommendation === null, raw.recommendation === null);
      }
    }
  }
});

test("language changes leave the saved snapshot, raw CV and identity untouched, even for dictionary-like CV text", () => {
  const raw = saved(strong + "\n- Додати відгук\n- Supported file type");
  raw.parsedDataPreview.profile.name = "Email address";
  raw.parsedDataPreview.bulletInspection[0].text = "Вимірювані результати";
  raw.parsedDataPreview.bulletInspection[0].weakPhrases = ["брав участь у"];
  const before = structuredClone(raw);
  for (const language of ["en", "uk", "en"]) {
    const result = localizeAtsFeedback(raw, language);
    for (const key of ["score", "status", "id", "resumeId", "inputHash", "createdAt", "updatedAt",
      "detectedSkills", "missingRecommendedSkills", "extractedTextPreview"]) assert.equal(result[key], raw[key]);
    assert.equal(result.parsedDataPreview.profile, raw.parsedDataPreview.profile);
    assert.equal(result.parsedDataPreview.bulletInspection, raw.parsedDataPreview.bulletInspection);
    assert.equal(result.analysis.metrics, raw.analysis.metrics);
    assert.equal(result.analysis.version, raw.analysis.version);
    assert.deepEqual(raw, before);
    assert.equal(hasOriginalAtsFeedback(raw), false);
  }
});

test("unknown historical text is disclosed and preserved, including unknown variants of known rules", () => {
  const raw = saved("Short");
  const history = "Особливий результат перевірки за 2024 рік";
  const altered = structuredClone(raw.analysis.checks[0]);
  altered.message = history;
  const unknown = { ...altered, id: "constructor", message: "The resume uses an ATS-readable file type." };
  raw.analysis.checks = [altered, unknown, ...raw.analysis.checks.slice(2)];
  assert.equal(hasOriginalAtsFeedback(raw), true);
  raw.summary = history;
  raw.issues[0].title = history;
  raw.improvements[0].title = history;
  raw.goodPoints = [history];
  for (const language of ["en", "uk"]) {
    const result = localizeAtsFeedback(raw, language);
    assert.equal(result.summary, history);
    assert.equal(result.issues[0].title, history);
    assert.equal(result.improvements[0].title, history);
    assert.deepEqual([...result.goodPoints], [history]);
    assert.equal(result.analysis.checks[0].message, history);
    assert.deepEqual(result.analysis.checks[1], unknown);
  }
});

test("compact summary keeps its own counts, and hidden category copy does not trigger a fallback notice", () => {
  const raw = saved(strong);
  raw.summary = "Резюме загалом сумісне з ATS, але 9 пунктів потребують доопрацювання.";
  raw.goodPoints = ["Builder data is already structured for ATS-safe PDF export.", "SQL is present."];
  raw.analysis.categories[0].label = "Previous category name";
  assert.equal(hasOriginalAtsFeedback(raw), false);
  const english = localizeAtsFeedback(raw, "en");
  const ukrainian = localizeAtsFeedback(raw, "uk");
  assert.match(english.summary, /Items to review: 9/);
  assert.match(ukrainian.summary, /доопрацювати: 9/);
  assert.match(ukrainian.goodPoints[1], /згадано SQL/);
});

test("preserves unknown typo diagnostics as a unit instead of translating partial matches", () => {
  const raw = saved(risks);
  const item = raw.issues.find(issue => issue.code === "typos_and_punctuation");
  item.description = "Повторювана пунктуація (;;); Регістр «IOS» замість «iOS»; Непослідовні крапки в кінці булітів (3 без крапки із 8).";
  const translated = result => result.issues.find(issue => issue.code === item.code).description;
  assert.match(translated(localizeAtsFeedback(raw, "en")), /Repeated punctuation .*IOS.*3 of 8/);
  item.description += " Історична примітка.";
  assert.equal(translated(localizeAtsFeedback(raw, "en")), item.description);
});

// Builder uses a separate renderer and service. Exercise both actual Zod
// validators, the builder hash, and all 25 issue codes on synthetic drafts.
function builderFixture() {
  const dependencies = new Map([
    ...imports, ["node:crypto", { default: crypto }], ["zod", { z }],
    ["@/features/ats/schemas", atsSchemas], ["@/features/resume-builder/types", builderTypes],
  ]);
  function load(path) {
    const source = readFileSync(new URL("../src/" + path + ".ts", import.meta.url), "utf8");
    const exports = {};
    runInNewContext(ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText, { exports, require: name => {
      assert.ok(dependencies.has(name), "Unexpected dependency " + name);
      return dependencies.get(name);
    } });
    return exports;
  }
  dependencies.set("@/features/resume-builder/schemas", load("features/resume-builder/schemas"));
  const { runAtsCheckForResumeBuilder } = load("server/services/resume-builder-ats-service");
  return data => runAtsCheckForResumeBuilder({
    documentId: "22222222-2222-4222-8222-222222222222", data,
  });
}

test("both languages cover every builder finding, including shared issue IDs and generated examples", () => {
  const run = builderFixture();
  const rich = {
    personalInfo: {
      firstName: "Synthetic", lastName: "Candidate", jobTitle: "Manual QA",
      email: "test69@example.com", phone: "+380 00 000 00 00", location: "Remote",
      linkedin: "linkedin.com/in/fixture",
    },
    summary: "Experience with manual testing, API testing, Postman, SQL, Jira, Playwright and Selenium. Worked as a QA Tech Lead.",
    skills: { testing: Array.from({ length: 47 }, (_, index) => "Synthetic " + index) },
    workExperience: [
      { id: "a", position: "QA Engineer / Full time", startDate: "01.2019", endDate: "01.2020", bullets: ["Handled IOS,,"] },
      { id: "b", position: "QA Engineer", startDate: "Jun 2021", isCurrent: true },
      { id: "c", position: "QA Engineer", startDate: "Jun 2022", isCurrent: true },
      { id: "d" },
    ],
    education: [{ id: "a", institution: "Fixture College" }],
  };
  const codes = new Set();
  for (const draft of [builderTypes.emptyResumeBuilderData, rich, { ...rich, summary: "Brief" },
    { ...rich, summary: "Synthetic summary. ".repeat(30) }]) {
    const raw = run(draft);
    const before = JSON.stringify(raw);
    for (const issue of raw.issues) codes.add(issue.code);
    assert.equal(hasOriginalAtsFeedback(raw, { mode: "builder" }), false);
    for (const language of ["uk", "en"]) {
      const result = localizeAtsFeedback(raw, language);
      checkCopy(result, language);
      assert.equal(result.inputHash, raw.inputHash);
      assert.equal(result.score, raw.score);
      assert.equal(result.status, raw.status);
      assert.equal(result.extractedTextPreview, raw.extractedTextPreview);
      assert.equal(JSON.stringify(raw) === before, true);
      for (const item of result.improvements) {
        if (item.issueCode === "unprofessional_email") {
          assert.ok(item.example === "firstname.lastname@example.com");
        } else if (item.issueCode === "concurrent_roles_overlap") {
          assert.match(item.example, /Jun 2026 – Present/);
          assert.match(item.example, language === "uk" ? /окремий розділ/ : /separate section/);
        } else if (item.example && language === "en") {
          assert.doesNotMatch(item.example, /\p{Script=Cyrillic}/u);
        }
      }
    }
  }
  assert.equal(codes.size, 25);
  assert.equal(run(rich).goodPoints.length, 13);
});

test("builder fallback includes late recommendations and preserves unknown advice and examples", () => {
  const raw = builderFixture()(builderTypes.emptyResumeBuilderData);
  const mode = { mode: "builder" };
  assert.equal(hasOriginalAtsFeedback(raw, mode), false);
  const last = raw.improvements.at(-1);
  assert.ok(raw.improvements.length > 4);
  const original = last.howToFix;
  last.howToFix = "Збережіть історичну пораду.";
  assert.equal(hasOriginalAtsFeedback(raw, mode), true);
  assert.equal(localizeAtsFeedback(raw, "en").improvements.at(-1).howToFix, last.howToFix);
  last.howToFix = original;
  last.example = "Оригінальний текст прикладу";
  assert.equal(hasOriginalAtsFeedback(raw, mode), true);
  assert.equal(localizeAtsFeedback(raw, "en").improvements.at(-1).example, last.example);
});
