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
