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

test("non-QA-only sync sends no default QA queries to any native provider", () => {
  for (const domain of itDomains.filter(d => d !== "qa")) {
    const plan = resolveSyncPlanForPreferences({selectedDomains: [domain]});
    for (const key of ["douCategories","djinniKeywords","robotaKeywords"]) {
      assert.ok(plan[key].length, domain + " / " + key);
      assert.ok(plan[key].every(term => !/\b(?:qa|sdet)\b/i.test(term)), domain + " / " + key);
    }
  }
});

test("competing profiles do not lose default stacks, union is fairly bounded over time", async () => {
  const {resolveSyncPlanForProfiles, IT_DOMAIN_MAP} = await import("../src/features/vacancies/domains.ts");
  const profiles = itDomains.map(domain => ({selectedDomains:[domain]}));
  profiles.push({selectedDomains:["backend"], selectedStacks:["golang"]});
  const seen = {douCategories:new Set(), djinniKeywords:new Set(), robotaKeywords:new Set()};
  for (let day=0; day<8; day++) {
    const now = day * 86400000;
    const plan = resolveSyncPlanForProfiles(profiles, now);
    for (const key of Object.keys(seen)) {
      assert.ok(plan[key].length <= 8);
      plan[key].forEach(k=>seen[key].add(k));
    }
  }
  for (const domain of itDomains) {
    for (const [key, defaults] of Object.entries({douCategories:"defaultDouCategories",djinniKeywords:"defaultDjinniKeywords",robotaKeywords:"defaultRobotaKeywords"})) {
      for (const term of IT_DOMAIN_MAP[domain][defaults]) assert.ok(seen[key].has(term), key + " lost " + term);
    }
  }
  assert.ok(seen.douCategories.has("Golang"));
  const small = resolveSyncPlanForProfiles([{selectedDomains:["backend"],selectedStacks:["python"]},{selectedDomains:["backend"]}]);
  assert.ok(small.douCategories.includes("Node.js"));
  assert.ok(small.douCategories.includes("Python"));
});


test("Mobile → Flutter is the exact native query plan, with no QA fallback", () => {
  const plan = resolveSyncPlanForPreferences({
    selectedDomains: ["mobile"],
    selectedStacks: ["flutter", "python"],
  });
  assert.deepEqual(plan.selectedDomains, ["mobile"]);
  assert.deepEqual(plan.selectedStacks, ["flutter"]);
  assert.deepEqual(plan.douCategories, ["Flutter"]);
  assert.deepEqual(plan.djinniKeywords, ["Flutter"]);
  assert.deepEqual(plan.robotaKeywords, ["Flutter Developer"]);
});

test("classifyItDomain handles .NET, Cyrillic titles and description fallback", async () => {
  const { readFileSync } = await import("node:fs");
  const { createHash } = await import("node:crypto");
  const { runInNewContext } = await import("node:vm");
  const ts = (await import("typescript")).default;
  const iso = (path, modules = {}) => {
    const code = ts.transpileModule(readFileSync(new URL("../src/" + path + ".ts", import.meta.url), "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const exports = {};
    runInNewContext(code, { exports, URL, URLSearchParams, require: (n) => modules[n] });
    return exports;
  };
  const { classifyItDomain } = iso("server/services/vacancy-normalization", {
    "node:crypto": { createHash },
    "@/features/vacancies/domains": iso("features/vacancies/domains"),
    "@/lib/constants/vacancy": iso("lib/constants/vacancy"),
    "@/lib/dates/normalize-date": iso("lib/dates/normalize-date"),
  });
  const c = (title, description = "", sourceCategory = null) => classifyItDomain({ title, description, technologies: [], sourceCategory });
  assert.equal(c("Senior .NET Developer"), "backend");
  assert.equal(c("UI дизайнер"), "design");
  assert.equal(c("Бізнес-аналітик"), "product_project");
  assert.equal(c("Рекрутер IT"), "non_tech_it");
  assert.equal(c("Software Engineer", "Kubernetes once. Node.js node.js node.js backend"), "backend");
});
