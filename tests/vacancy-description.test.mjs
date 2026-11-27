import assert from "node:assert/strict";
import { test } from "node:test";

import {
  formatVacancyDescription,
  vacancyDescriptionToText,
} from "../src/lib/vacancy-description.ts";

test("formats newly imported and stored HTML descriptions into paragraphs and lists", () => {
  const html = "<p>Test the web &amp; mobile apps.</p><h3>Requirements:</h3>"
    + "<ul><li>API testing</li><li>SQL &ndash; basic</li></ul><p>Remote<br />Full-time</p>";
  const expected = [
    { kind: "paragraph", text: "Test the web & mobile apps." },
    { kind: "heading", text: "Requirements:" },
    { kind: "list", items: ["API testing", "SQL – basic"] },
    { kind: "paragraph", text: "Remote" },
    { kind: "paragraph", text: "Full-time" },
  ];

  assert.deepEqual(formatVacancyDescription(html), expected);
  assert.deepEqual(formatVacancyDescription(vacancyDescriptionToText(html)), expected);
});

test("recovers recognizable sections and bullets from a flattened vacancy", () => {
  assert.deepEqual(
    formatVacancyDescription("QA team for a web product. Вимоги: • API testing • SQL. Буде плюсом: Playwright"),
    [
      { kind: "paragraph", text: "QA team for a web product." },
      { kind: "heading", text: "Вимоги:" },
      { kind: "list", items: ["API testing", "SQL."] },
      { kind: "heading", text: "Буде плюсом:" },
      { kind: "paragraph", text: "Playwright" },
    ],
  );
});

test("ignores script contents and emits text instead of HTML", () => {
  assert.deepEqual(
    formatVacancyDescription('<p>QA <strong>Engineer</strong></p><script>ignored()</script><p>Level &lt; 3 &#x1f600;</p>'),
    [
      { kind: "paragraph", text: "QA Engineer" },
      { kind: "paragraph", text: "Level < 3 😀" },
    ],
  );
});
