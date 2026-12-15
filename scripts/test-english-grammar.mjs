import assert from "node:assert/strict";
import { test } from "node:test";
import { require as load } from "tsx/cjs/api";

const { getGrammarCatalog, getGrammarLesson, getGrammarExercisesForTopic, evaluateGrammarAnswer } =
  load("../src/features/english-learning/grammar.ts", import.meta.url);
const { getEnglishPracticeScope } = load("../src/lib/auth/english-practice-scope.ts", import.meta.url);
const { rememberStep, readStep, writeProgress, readProgress, progressRequest, SessionChanged } =
  load("../src/components/english-learning/grammar-progress.ts", import.meta.url);
const catalog = getGrammarCatalog();

test("one bilingual index, no exercise bank in the dashboard payload", () => {
  assert.equal(new Set(catalog.map((row) => row.id)).size, 45);
  assert.deepEqual(["A2", "B1", "B1+", "B2", "C1"].map((level) => catalog.filter((row) => row.level === level).length), [11, 10, 8, 8, 8]);
  assert.equal(catalog.filter((row) => row.careerFocused).length, 41);
  for (const row of catalog) {
    assert.deepEqual(Object.keys(row).sort(), ["careerFocused", "id", "level", "title", "total"]);
    assert.ok(row.title.uk.trim() && row.title.en.trim());
    assert.equal(row.total, 30);
  }
  assert.equal(getGrammarLesson("unknown-topic"), null);
});

test("each lesson contains exactly its three sets, preserving answer and segment indices", () => {
  const unique = new Set();
  let blankSegments = 0;
  for (const { id } of catalog) {
    const { topic, combining, proofreader } = getGrammarLesson(id);
    const sets = [topic.exercises, combining, proofreader];
    assert.deepEqual(sets.map((set) => set.length), [10, 10, 10]);
    assert.deepEqual(sets.flat(), getGrammarExercisesForTopic(id));
    for (const item of sets.flat()) {
      unique.add(item.id);
      assert.equal(evaluateGrammarAnswer(item, item.answers[0], item.errorSegmentIndex), true);
      if (item.type !== "proofreader") continue;
      blankSegments += item.segments.filter((segment) => !segment.trim()).length;
      assert.ok(item.segments[item.errorSegmentIndex].trim());
      assert.equal(evaluateGrammarAnswer(item, item.answers[0], null), false);
    }
  }
  assert.equal(unique.size, 1350);
  assert.equal(blankSegments, 32);
});

test("an unknown legacy owner is never adopted; last step and offline answers are partitioned", (t) => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, "localStorage", previous);
    else delete globalThis.localStorage;
  });
  const a = getEnglishPracticeScope("synthetic-owner-a");
  const b = getEnglishPracticeScope("synthetic-owner-b");
  assert.notEqual(a, b);
  assert.equal(getEnglishPracticeScope("default"), undefined);
  const id = catalog[0].id;
  const legacy = `english-grammar-completed-v2:${id}`;
  const store = new Map([[legacy, '["unknown"]']]);
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value),
  } });
  assert.deepEqual(readProgress(a, id), { completed: [], pending: [] });
  const step = getGrammarLesson(id).proofreader[8].id;
  const saved = { completed: [step], pending: [step] };
  rememberStep(a, id, step);
  assert.equal(writeProgress(a, id, saved), true);
  assert.deepEqual(readProgress(a, id), saved);
  assert.equal(readStep(a, id), step);
  assert.deepEqual(readProgress(b, id), { completed: [], pending: [] });
  assert.equal(readStep(b, id), null);
  assert.equal(store.get(legacy), '["unknown"]');
});

test("every new progress call includes its scope; a session change is not an offline retry", async (t) => {
  const scope = getEnglishPracticeScope("synthetic-owner-a");
  const fetch = t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 409 }));
  for (const method of ["GET", "POST", "PUT", "DELETE"]) {
    await assert.rejects(progressRequest(scope, "", new AbortController().signal, method), SessionChanged);
    const [url, init] = fetch.mock.calls.at(-1).arguments;
    assert.equal(url, "/api/english-learning/progress");
    assert.equal(init.method, method);
    assert.equal(init.headers["x-english-practice-scope"], scope);
    assert.equal(init.cache, "no-store");
  }
});
