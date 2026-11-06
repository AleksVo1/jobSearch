export const QA_KEYWORDS = [
  "manual testing", "functional testing", "regression testing", "smoke testing",
  "api testing", "postman", "swagger", "openapi", "sql", "jira", "testrail",
  "bug reports", "test cases", "checklists", "web testing", "mobile testing",
  "cross-browser testing", "charles proxy", "selenium", "playwright", "cypress",
  "appium", "git", "ci/cd",
] as const;

export function formatQaKeyword(keyword: string) {
  const known: Record<string, string> = {
    "api testing": "API Testing", "ci/cd": "CI/CD", jira: "Jira", openapi: "OpenAPI",
    postman: "Postman", sql: "SQL", swagger: "Swagger", testrail: "TestRail",
  };

  return known[keyword] ?? keyword.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

const ACTION_VERBS = [
  "achieved", "analyzed", "automated", "built", "collaborated", "conducted", "configured",
  "created", "designed", "developed", "documented", "executed", "implemented", "improved",
  "increased", "led", "maintained", "managed", "optimized", "performed", "reduced", "reported",
  "resolved", "tested", "validated", "verified", "протестував", "розробив", "створив", "перевірив",
  "впровадив", "проаналізував", "автоматизував", "налагодив", "скоротив", "задокументував",
  "analysed", "assessed", "authored", "classified", "coordinated", "diagnosed", "discovered",
  "evaluated", "identified", "inspected", "investigated", "monitored", "prioritized", "prioritised",
  "reproduced", "retested", "reviewed", "tracked", "triaged", "wrote",
  "тестував", "тестувала", "протестувала", "розробила", "створила", "перевірила",
  "впровадила", "проаналізувала", "автоматизувала", "налагодила", "скоротила", "задокументувала",
  "виявив", "виявила", "дослідив", "дослідила", "відтворив", "відтворила", "проаналізовано",
  "протестовано", "перевірено", "створено", "розроблено", "задокументовано",
] as const;

const ACTION_VERB_EXPRESSION = new RegExp(`^(?:${ACTION_VERBS.join("|")})(?![\\p{L}\\p{N}_])`, "iu");

/** Removes list glyphs and PDF artefacts before looking at the first word. */
export function startsWithActionVerb(value: string) {
  const normalized = value
    .replace(/^[\s\u2022\u00a0•●▪◦\-–—*·\d.)]+/, "")
    .trim()
    .toLowerCase();

  return ACTION_VERB_EXPRESSION.test(normalized);
}

export function hasQuantifiedEvidence(value: string) {
  return /(?<![\p{L}\p{N}])\d+(?:[.,]\d+)?\s*%?(?![\p{L}\p{N}])/u.test(value);
}
