import assert from "node:assert/strict";
import { test } from "node:test";
import { vacancyDetailsHref, resolveVacancyListReturn } from "../src/features/vacancies/list-navigation.ts";

const base = "https://job-search.local";

test("feed discovery details preserve search, source, work format, sort and page", () => {
  const query = new URLSearchParams({
    search: "QA + мобільний & API", qaType: "manual", experienceLevel: "middle", workFormat: "remote",
    source: "dou", sort: "oldest", onlyRelevant: "true", limit: "20", page: "2",
  });
  const detail = new URL(vacancyDetailsHref("42", `/vacancies?${query}#vacancy-list`), base);
  assert.equal(detail.pathname, "/vacancies/42");
  const back = resolveVacancyListReturn(detail.searchParams.get("fromList"));
  assert.equal(back.hidden, false);
  const restored = new URL(back.href, base);
  assert.equal(restored.pathname, "/vacancies");
  assert.equal(restored.hash, "#vacancy-list");
  assert.deepEqual(Object.fromEntries(restored.searchParams), Object.fromEntries(query));
});

test("hidden list retains its own route, filter, and page", () => {
  const detail = new URL(vacancyDetailsHref("42", "/hidden?source=djinni&page=3#hidden-list"), base);
  assert.deepEqual(resolveVacancyListReturn(detail.searchParams.get("fromList")), {
    href: "/hidden?source=djinni&page=3#hidden-list", hidden: true,
  });
});

test("a direct link or unrecognized return target uses the plain vacancy feed", () => {
  for (const value of [undefined, ["", "/hidden"], "https://example.invalid/vacancies", "/applications", "/vacancies/42"]) {
    assert.deepEqual(resolveVacancyListReturn(value), { href: "/vacancies", hidden: false });
  }
});

test("return URLs contain only supported filter parameters and a list anchor", () => {
  assert.deepEqual(resolveVacancyListReturn("/vacancies?page=2&sort=oldest&unrelated=1#other"), {
    href: "/vacancies?sort=oldest&page=2#vacancy-list", hidden: false,
  });
});
