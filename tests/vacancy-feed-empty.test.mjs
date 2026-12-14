import assert from "node:assert/strict";
import { test } from "node:test";
import { vacancyFeedEmptyMode } from "../src/features/vacancies/feed-empty.ts";

test("unfiltered empty feed links to source settings", () => {
  assert.equal(vacancyFeedEmptyMode(1, { onlyRelevant: false }), "source-settings");
  assert.equal(vacancyFeedEmptyMode(1, {
    search: "  ", onlyRelevant: false, qaType: "all", workFormat: "all", source: "all", experienceLevel: "all",
  }), "source-settings");
});

test("every active filter independently offers Clear filters", () => {
  for (const filters of [
    { search: "QA" }, { source: "dou" }, { qaType: "manual" }, { workFormat: "remote" },
    { experienceLevel: "middle" }, { onlyRelevant: true },
  ]) {
    assert.equal(vacancyFeedEmptyMode(1, { onlyRelevant: false, ...filters }), "clear-filters");
  }
});

test("an empty later page returns to page one instead of discarding filters", () => {
  assert.equal(vacancyFeedEmptyMode(3, { source: "djinni", onlyRelevant: true }), "first-page");
  assert.equal(vacancyFeedEmptyMode(2, { onlyRelevant: false }), "first-page");
});
