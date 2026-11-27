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

test("reconstructs list items without bullets in a stored English vacancy", () => {
  const description = "Your expertise: Experience in testing more than 5+ years Experience in REST API testing "
    + "Knowledge of SQL Would be a plus Experience with Playwright Basic Experience with CI / CD "
    + "We offer*: Flexible working format A competitive salary";
  assert.deepEqual(formatVacancyDescription(description), [
    { kind: "heading", text: "Your expertise:" },
    { kind: "list", items: ["Experience in testing more than 5+ years", "Experience in REST API testing", "Knowledge of SQL"] },
    { kind: "heading", text: "Would be a plus" },
    { kind: "list", items: ["Experience with Playwright", "Basic Experience with CI / CD"] },
    { kind: "heading", text: "We offer*:" },
    { kind: "list", items: ["Flexible working format", "A competitive salary"] },
  ]);
});

test("reconstructs headings without colons and bullet-free lists in Ukrainian", () => {
  const description = "У цій ролі ти будеш Відповідати за мануальне тестування Активно брати участь у Scrum "
    + "Наш метч, якщо ти Маєш 2+ роки досвіду роботи Маєш практичний досвід тестування API "
    + "Що ми пропонуємо Компенсація занять спортом Допомога на відновлення";
  assert.deepEqual(formatVacancyDescription(description), [
    { kind: "heading", text: "У цій ролі ти будеш" },
    { kind: "list", items: ["Відповідати за мануальне тестування", "Активно брати участь у Scrum"] },
    { kind: "heading", text: "Наш метч, якщо ти" },
    { kind: "list", items: ["Маєш 2+ роки досвіду роботи", "Маєш практичний досвід тестування API"] },
    { kind: "heading", text: "Що ми пропонуємо" },
    { kind: "list", items: ["Компенсація занять спортом", "Допомога на відновлення"] },
  ]);
});

test("keeps prose intact when splitting it into readable paragraphs", () => {
  const sentence = "We are building an application for customers who use our tools in several markets around the world.";
  const text = Array(9).fill(sentence).join(" ");
  const blocks = formatVacancyDescription(text);
  assert(blocks.length > 1);
  assert(blocks.every((block) => block.kind === "paragraph" && block.text.length <= 420));
  assert.equal(blocks.map((block) => block.text).join(" "), text);
});
