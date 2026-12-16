import assert from "node:assert/strict";
import { test } from "node:test";

import {
  formatItDomainLabel,
  formatSubSpecializationLabel,
  itDomains,
  normalizeSearchPreferences,
  resolveDomainFromSourceCategory,
  resolveSyncPlanForPreferences,
} from "../src/features/vacancies/domains.ts";
import { resolveAtsKeywordUniverse } from "../src/features/ats/qa-keywords.ts";
import { vacancyFeedEmptyMode } from "../src/features/vacancies/feed-empty.ts";
import { resolveVacancyListReturn, vacancyDetailsHref } from "../src/features/vacancies/list-navigation.ts";

test("all 15 IT domains map cleanly and have UK/EN labels", () => {
  assert.equal(itDomains.length, 15);
  for (const domain of itDomains) {
    assert.ok(formatItDomainLabel(domain, true).length > 0);
    assert.ok(formatItDomainLabel(domain, false).length > 0);
    assert.ok(formatItDomainLabel(domain, true, true).length > 0);
  }
  assert.equal(formatSubSpecializationLabel("qa_management", true), "QA-менеджмент");
  assert.equal(formatSubSpecializationLabel("python", false), "Python");
});

test("resolveDomainFromSourceCategory maps real DOU and Djinni categories accurately", () => {
  assert.equal(resolveDomainFromSourceCategory("Front End"), "frontend");
  assert.equal(resolveDomainFromSourceCategory("JavaScript"), "frontend");
  assert.equal(resolveDomainFromSourceCategory("Fullstack"), "fullstack");
  assert.equal(resolveDomainFromSourceCategory(".NET"), "backend");
  assert.equal(resolveDomainFromSourceCategory("QA Hardware / Embedded"), "qa");
  assert.equal(resolveDomainFromSourceCategory("Engineering Manager"), "engineering_mgmt");
  assert.equal(resolveDomainFromSourceCategory("Scrum Master"), "product_project");
  assert.equal(resolveDomainFromSourceCategory("Technical Writer"), "support_docs");
  assert.equal(resolveDomainFromSourceCategory("Recruiter"), "non_tech_it");
});

test("resolveSyncPlanForPreferences respects backend/mobile stacks, custom keywords, and bounds", () => {
  const defaultPlan = resolveSyncPlanForPreferences({});
  assert.deepEqual(defaultPlan.selectedDomains, ["qa"]);
  assert.deepEqual(defaultPlan.douCategories, ["QA"]);
  assert.deepEqual(defaultPlan.djinniKeywords, ["QA", "QA Automation", "QA Hardware / Embedded"]);
  assert.deepEqual(defaultPlan.robotaKeywords, ["QA Engineer", "QA Manager", "QA Lead"]);

  const stackedPlan = resolveSyncPlanForPreferences({
    selectedDomains: ["backend", "frontend"],
    selectedStacks: ["python", "golang", "ios"], // ios should be pruned because mobile not selected
    customKeywords: ["FastAPI", "Next.js"],
  });
  assert.deepEqual(stackedPlan.selectedStacks, ["python", "golang"]);
  assert.deepEqual(stackedPlan.douCategories, ["Python", "Golang", "Front End"]);
  assert.deepEqual(stackedPlan.djinniKeywords, ["Python", "Golang", "JavaScript"]);
  assert.ok(stackedPlan.robotaKeywords.includes("FastAPI"));
  assert.ok(stackedPlan.robotaKeywords.includes("Next.js"));

  const normalized = normalizeSearchPreferences({
    selectedDomains: ["non_tech_it"],
    customKeywords: ["1", "A".repeat(80), "HR Tech", "HR Tech", "IT Recruiter"],
  });
  assert.deepEqual(normalized.selectedDomains, ["non_tech_it"]);
  assert.deepEqual(normalized.customKeywords, ["HR Tech", "IT Recruiter"]);
});

test("resolveAtsKeywordUniverse adapts to non-QA IT specializations while preserving QA default", () => {
  assert.ok(resolveAtsKeywordUniverse("Senior React Frontend Developer with TypeScript").includes("react"));
  assert.ok(resolveAtsKeywordUniverse("Middle Python Backend Developer with FastAPI and Docker").includes("postgresql"));
  assert.ok(resolveAtsKeywordUniverse("DevOps / SRE Engineer Kubernetes Terraform AWS").includes("terraform"));
  assert.ok(resolveAtsKeywordUniverse("QA Manager leading test strategy and releases").includes("test strategy"));
  assert.ok(resolveAtsKeywordUniverse("Manual QA Engineer testing web apps").includes("testrail"));
});

test("list navigation and feed-empty handle itDomain query parameter", () => {
  const detail = vacancyDetailsHref("12", "/vacancies?itDomain=backend&page=2#vacancy-list");
  const back = resolveVacancyListReturn(new URL(detail, "https://job-search.local").searchParams.get("fromList"));
  assert.equal(back.href, "/vacancies?itDomain=backend&page=2#vacancy-list");
  assert.equal(vacancyFeedEmptyMode(1, { onlyRelevant: false, itDomain: "frontend" }), "clear-filters");
});
