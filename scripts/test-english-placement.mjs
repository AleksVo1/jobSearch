import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const source = readFileSync(new URL("../src/features/english-learning/placement.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
});
const library = { exports: {} };
vm.runInNewContext(outputText, { module: library, exports: library.exports });
const { placementItems, placementBands, placementSkills, evaluatePlacement } = library.exports;

function answered(counts) {
  return Object.fromEntries(placementItems.map((item, i) => [
    item.id, i % 3 < counts[Math.floor(i / 3)] ? item.answer : (item.answer + 1) % item.choices.length,
  ]));
}

test("a balanced written sample, independent original questions and bilingual feedback", () => {
  assert.equal(placementItems.length, 12);
  assert.equal(new Set(placementItems.map(({ id }) => id)).size, 12);
  for (const band of placementBands) {
    const items = placementItems.filter(item => item.band === band);
    assert.equal(items.length, 3);
    assert.deepEqual(new Set(items.map(({ skill }) => skill)), new Set(placementSkills));
  }
  for (const item of placementItems) {
    assert.equal(item.choices.length, 4);
    assert.equal(new Set(item.choices).size, 4);
    assert.ok(item.choices[item.answer]?.trim());
    assert.match(item.why.uk, /[а-яіїє]/i);
    assert.doesNotMatch(item.why.en, /[а-яіїє]/i);
  }
});

test("skipped, missing and invalid responses never count as wrong or set a level", () => {
  const empty = evaluatePlacement({});
  assert.equal(empty.status, "incomplete");
  assert.equal(empty.attempted, 0);
  for (const answer of [null, undefined, "", false, -1, 4, 1.5, NaN, Infinity, "1"]) {
    const responses = { ...answered([3,3,3,3]), [placementItems[0].id]: answer, unknown: 1 };
    const result = evaluatePlacement(responses);
    assert.equal(result.status, "incomplete");
    assert.equal(result.recommendedBand, null);
    assert.equal(result.attempted, 11);
    assert.equal(result.correct, 11);
    assert.equal(result.bySkill[0].attempted, 3);
  }
});

test("the recommendation follows consecutive evidence, never total score alone", () => {
  for (const [counts, status, band] of [
    [[0,0,0,0], "start", "A2"],
    [[1,1,1,1], "start", "A2"],
    [[2,1,1,1], "practice", "A2"],
    [[3,2,1,0], "practice", "B1"],
    [[2,2,2,1], "practice", "B2"],
    [[3,3,3,2], "practice", "C1"],
    [[3,3,3,3], "practice", "C1"],
    [[3,0,3,0], "mixed", null],
    [[1,2,2,2], "mixed", null],
  ]) {
    const result = evaluatePlacement(Object.freeze(answered(counts)));
    assert.equal(result.status, status);
    assert.equal(result.recommendedBand, band);
    assert.equal(result.correct, counts.reduce((sum,n) => sum + n, 0));
    assert.equal(result.bySkill.reduce((sum,item) => sum + item.correct, 0), result.correct);
    assert.equal(result.overallCefr, undefined);
  }
});

test("all 4096 binary outcomes are deterministic and account for all responses", () => {
  for (let mask = 0; mask < 4096; mask++) {
    const options = placementItems.map((item, i) => [item.id, mask & (1 << i) ? item.answer : (item.answer + 1) % 4]);
    const result = evaluatePlacement(Object.fromEntries(options));
    const reversed = evaluatePlacement(Object.fromEntries(options.reverse()));
    assert.deepEqual(result, reversed);
    assert.equal(result.attempted, 12);
    assert.equal(result.byBand.reduce((sum,item) => sum + item.correct, 0), result.correct);
    if (result.status === "practice") {
      const last = placementBands.indexOf(result.recommendedBand);
      assert.ok(result.byBand.slice(0, last + 1).every(item => item.correct >= 2));
      assert.ok(result.byBand.slice(last + 1).every(item => item.correct < 2));
    }
  }
});

test("one order per check maps displayed choices to stable canonical answers", () => {
  const canonical = JSON.stringify(placementItems);
  const first = library.exports.placementOrder(() => 0);
  const second = library.exports.placementOrder(() => 0.999);
  assert.equal(first.length, placementItems.length);
  const responses = {};
  for (const [index, item] of placementItems.entries()) {
    const order = first[index];
    assert.deepEqual([...order].sort(), [0, 1, 2, 3]);
    assert.notDeepEqual(order, second[index]);
    const displayed = order.map(choice => item.choices[choice]);
    responses[item.id] = order[displayed.indexOf(item.choices[item.answer])];
  }
  assert.equal(evaluatePlacement(responses).correct, 12);
  assert.equal(JSON.stringify(placementItems), canonical);
});
