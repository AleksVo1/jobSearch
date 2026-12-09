import assert from "node:assert/strict";
import { hasQuantifiedEvidence, startsWithActionVerb } from "../src/features/ats/qa-keywords";
import { buildAtsAnalysis, calculateAnalysisScore } from "../src/server/services/ats-analysis-engine";
import { validateBulletRewriteMetrics } from "../src/features/resume-builder/ai";

assert.equal(hasQuantifiedEvidence("Managed daily operations"), false);
assert.equal(hasQuantifiedEvidence("Documented 32 defects"), true);
assert.equal(hasQuantifiedEvidence("Improved coverage by 15%"), true);
assert.equal(startsWithActionVerb("• Перевірив API"), true);
assert.equal(startsWithActionVerb("Managed daily operations"), true);
assert.equal(startsWithActionVerb("Managedness is unclear"), false);
for (const bullet of ["• Investigated defects", "1. Retested fixes", "Analysed logs", "— Перевірила API", " • Задокументовано помилки"]) {
  assert.equal(startsWithActionVerb(bullet), true, bullet);
}
for (const bullet of ["Investigatedness", "Перевірилами", "Responsible for testing", "The team tested releases"]) {
  assert.equal(startsWithActionVerb(bullet), false, bullet);
}

const rewriteSource = { bullet: "Documented 32 defects", evidence: "32 defects found during regression." };
assert.doesNotThrow(() => validateBulletRewriteMetrics({ variants: [
  { label: "Конкретно", text: "Documented 32 defects during regression." },
  { label: "Коротко", text: "Logged 32 defects." },
  { label: "Метрика", text: "Recorded 32 confirmed defects." },
] }, rewriteSource));
assert.throws(() => validateBulletRewriteMetrics({ variants: [
  { label: "Конкретно", text: "Documented 32% more defects." },
  { label: "Коротко", text: "Logged 32 defects." },
  { label: "Метрика", text: "Recorded 32 confirmed defects." },
] }, rewriteSource));
assert.throws(() => validateBulletRewriteMetrics({ variants: [
  { label: "Конкретно", text: "Documented 40 defects." },
  { label: "Коротко", text: "Logged 32 defects." },
  { label: "Метрика", text: "Recorded 32 confirmed defects." },
] }, rewriteSource));

const signals = {
  source: "builder" as const, fileFormatSupported: true, fileSizeOk: true, textSelectable: true,
  cleanExtraction: true, singleColumnLikely: true, nameFound: true, emailFound: true,
  phoneFound: true, locationFound: true, professionalLinkFound: true, summaryFound: true,
  skillsFound: true, experienceFound: true, educationFound: true, standardHeadings: true,
  datesConsistent: true, chronologyComplete: true, targetTitleFound: true, summaryLength: 200,
  wordCount: 600, bulletCount: 10, rolesCount: 2, shortBulletCount: 0, longBulletCount: 0,
  quantifiedBulletCount: 4, actionVerbBulletCount: 10, duplicateBulletCount: 0,
  keywordCount: 15, keywordUniverseSize: 24, evidencedSkillCount: 5, firstPersonCount: 0, buzzwordCount: 0,
};
const review = buildAtsAnalysis(signals);
const metricCheck = review.checks.find((check) => check.id === "quantified_impact");
assert.equal(metricCheck?.status, "warning");
assert.ok(metricCheck?.recommendation);
assert.equal(buildAtsAnalysis({ ...signals, quantifiedBulletCount: 5 }).checks.find((check) => check.id === "quantified_impact")?.status, "pass");
assert.equal(calculateAnalysisScore({ ...review, categories: review.categories.map((category) => ({ ...category, score: 100 })), metrics: { ...review.metrics, estimatedPages: 3 } }), 100);
console.log("ATS logic checks passed");

import {
  analyzeRoleChronology,
  countHyphenatedLineBreaks,
  detectEmploymentTypeInTitles,
  detectTypoAndPunctuationIssues,
  findUnverifiedCoreSkills,
  hasTitlePositioningConflict,
  isProfessionalEmail,
} from "../src/features/ats/audit-heuristics";

// v8 strict audit checks: prevent inflated 98% scores on flawed resumes
assert.equal(isProfessionalEmail("walkmanxxx@gmail.com"), false);
assert.equal(isProfessionalEmail("oleksandr.volkhin@gmail.com"), true);
assert.equal(countHyphenatedLineBreaks("QA docu-\nmentation and market-\nplaces"), 2);
assert.equal(detectEmploymentTypeInTitles(["Senior QA Engineer / Full time", "Senior QA Engineer"]), 1);
assert.ok(detectTypoAndPunctuationIssues("Selenide,, IOS testing Freelanshunt", []).count >= 3);
assert.deepEqual(
  findUnverifiedCoreSkills("Playwright, RestAssured, Jenkins, Postman", "Tested REST APIs with Postman"),
  ["Playwright", "RestAssured", "Jenkins"]
);
assert.equal(
  hasTitlePositioningConflict("Senior Manual QA Engineer", "QA Tech Lead. Automated smoke suites with Java, Selenium, Appium."),
  true
);
const flawedChronology = analyzeRoleChronology([
  { startDate: "06.2026", endDate: "Present", isCurrent: true },
  { startDate: "06.2025", endDate: "Present", isCurrent: true },
  { startDate: "05.2024", endDate: "06.2025" },
  { startDate: "09.2024", endDate: "12.2025" },
  { startDate: "04.2022", endDate: "Present", isCurrent: true },
]);
assert.equal(flawedChronology.usesDotNumericDates, true);
assert.equal(flawedChronology.isReverseChronological, false);
assert.equal(flawedChronology.concurrentActiveCount, 3);
assert.ok(flawedChronology.maxConcurrentCount >= 3);

const flawedAnalysis = buildAtsAnalysis({
  ...signals,
  wordCount: 1244,
  quantifiedBulletCount: 25,
  bulletCount: 47,
  actionVerbBulletCount: 44,
  emailProfessional: false,
  hyphenatedBreakCount: 2,
  usesDotNumericDates: true,
  chronologyOrdered: false,
  concurrentActiveRolesCount: 3,
  maxConcurrentRolesCount: 5,
  employmentTypeInTitleCount: 8,
  typoOrPunctuationIssueCount: 3,
  unverifiedCoreSkillsCount: 4,
  unverifiedCoreSkills: ["Playwright", "RestAssured", "Jenkins", "Firebase"],
  titlePositioningConflict: true,
  totalSkillsListed: 65,
});
const flawedScore = calculateAnalysisScore(flawedAnalysis);
assert.ok(flawedScore < 72, `Expected flawed resume score < 72, got ${flawedScore}`);
console.log(`v8 strict ATS score on flawed resume: ${flawedScore}% (previously ~98%)`);
