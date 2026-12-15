import assert from "node:assert/strict";
import { test } from "node:test";

import { indexVocabulary, loadVocabulary, vocabularyBatchSize } from "../src/features/english-learning/vocabulary.ts";
import { wordCards } from "../src/features/english-learning/word-cards.ts";
import { wordChoices } from "../src/features/english-learning/word-choices.ts";
import {
  applyWordEvent, planWordSession, readWordProgress, startWordSession, wordFeedback, wordPrompt,
} from "../src/features/english-learning/words.ts";
import { testVocabulary } from "./fixtures/english-vocabulary.mjs";

const owner = "guest:lesson-0001";
const now = Date.parse("2026-12-15T09:00:00Z");
const previous = { lastAt: now - 86_400_000 * 3, streak: 1 };
const read = (raw = null) => readWordProgress(raw, owner, "Europe/Kyiv").progress;
const makeBatch = (rows, loads) => ({
  lemmas: rows.map(row => row.answer).join(" "),
  load: async () => { loads.push(rows[0].id); return rows; },
});
function fixture(rows = testVocabulary()) {
  const loads = [];
  const batches = [];
  for (let i = 0; i < rows.length; i += vocabularyBatchSize) {
    batches.push(makeBatch(rows.slice(i, i + vocabularyBatchSize), loads));
  }
  return { batches, loads, rows };
}

test("no release means no vocabulary; reject partial, duplicate, oversized or invalid indexes", () => {
  assert.deepEqual(indexVocabulary([]), []);
  const { batches, rows, loads } = fixture();
  assert.throws(() => indexVocabulary(batches.slice(1)));
  assert.throws(() => indexVocabulary([...batches, batches[0]]));
  assert.throws(() => indexVocabulary([...batches, makeBatch(rows.slice(0, 41), loads)]));
  assert.throws(() => indexVocabulary([{ ...batches[0], lemmas: "bad-id" }, ...batches]));
  assert.throws(() => indexVocabulary(fixture(testVocabulary(4_001)).batches));
  assert.deepEqual(loads, []);
});

test("a five-word lesson defers content; repeated entries in one batch fetch only once", async () => {
  const { loads, batches, rows } = fixture();
  const slots = indexVocabulary(batches);
  const plan = planWordSession(read(), slots, "vocabulary", now);
  assert.deepEqual(plan.selected, { due: 0, new: 5 });
  assert.equal(slots.length, 2_000);
  assert.deepEqual(loads, []);
  assert.deepEqual(await loadVocabulary(plan.cards), rows.slice(0, 5));
  assert.deepEqual(loads, [rows[0].id]);
});

test("oldest reviews across distant chunks come first; no duplicates or skipped fresh cards", async () => {
  const { loads, batches, rows } = fixture();
  const slots = indexVocabulary(batches);
  const progress = read();
  for (const [index, days] of [[1999, 9], [42, 2], [43, 2], [1332, 5], [0, 0]]) {
    progress.cards[rows[index].id] = { lastAt: now - days * 86_400_000, streak: 1 };
    progress.revision++;
  }
  const plan = planWordSession(progress, slots, "vocabulary", now);
  assert.deepEqual(plan.selected, { due: 4, new: 1 });
  const cards = await loadVocabulary(plan.cards);
  assert.deepEqual(cards, [1999, 1332, 42, 43, 1].map(index => rows[index]));
  assert.equal(loads.length, 4);
  assert.deepEqual(startWordSession(progress, cards, "vocabulary", now).queue.map(t => t.card), cards);
});

test("all 2,000 cards have exactly four options, one correct, bilingual feedback and a moved retry", async () => {
  const { batches } = fixture();
  const cards = await loadVocabulary(indexVocabulary(batches));
  const positionCount = [0, 0, 0, 0];
  for (const card of cards) {
    const first = wordChoices(card, false, ":0");
    assert.equal(new Set(first).size, 4);
    const pos = first.indexOf(card.answer);
    assert.ok(pos >= 0);
    positionCount[pos]++;
    assert.deepEqual(first, wordChoices(card, false, ":0"));
    assert.notEqual(pos, wordChoices(card, true, ":0").indexOf(card.answer));
    assert.notEqual(pos, wordChoices(card, false, ":1").indexOf(card.answer));
  }
  assert.ok(positionCount.every(count => count > 400));
  const session = startWordSession(read(), cards, "vocabulary", now);
  for (const lang of ["uk", "en"]) {
    const { cardId, eventId, cue } = wordPrompt(session, lang);
    assert.match(cue, /відчинити вікно/);
    for (const value of wordChoices(cards[0], false)) {
      const next = applyWordEvent(session, { owner, at: now, eventId, cardId, type: "answer", value });
      const feedback = wordFeedback(next, lang);
      assert.equal(feedback.outcome, value === cards[0].answer ? "recalled" : "missed");
      assert.equal(feedback.example, cards[0].example);
      assert.equal(feedback.why, cards[0].why[lang]);
    }
  }
});

test("v1 phrase progress survives vocabulary writes, reload, owner isolation and all 2,024 records", async () => {
  const { batches } = fixture();
  const index = indexVocabulary(batches);
  const result = read();
  for (const card of [...wordCards, ...index.slice(0, -1)]) {
    result.cards[card.id] = { ...previous, lastAt: now };
    result.revision++;
  }
  const restored = read(JSON.stringify(result));
  const plan = planWordSession(restored, index, "vocabulary", now);
  assert.deepEqual(plan.selected, { due: 0, new: 1 });
  const cards = await loadVocabulary(plan.cards);
  const session = startWordSession(restored, cards, "vocabulary", now);
  const { cardId, eventId } = wordPrompt(session, "uk");
  const next = applyWordEvent(session, { owner, at: now, eventId, cardId, type: "answer", value: cards[0].answer });
  const raw = JSON.stringify(next.progress);
  const reloaded = read(raw);
  assert.equal(Object.keys(reloaded.cards).length, 2_024);
  for (const card of wordCards) assert.deepEqual(reloaded.cards[card.id], restored.cards[card.id]);
  assert.equal(reloaded.revision, result.revision + 1);
  assert.equal(readWordProgress(raw, "guest:lesson-0002", "UTC").status, "owner-mismatch");
  assert.equal(planWordSession(reloaded, index, "vocabulary", now).cards.length, 0);
  assert.equal(raw.includes("distractors"), false);
});

test("a corrupt exercise, missing chunk or wrong index never falls back to typing or a partial session", async () => {
  const { batches, rows } = fixture();
  const selected = indexVocabulary(batches).slice(0, 5);
  const row = rows[0];
  for (const bad of [
    { gap: "___ ___" }, { id: "work-01" }, { id: rows[1].id }, { deck: "general" },
    { distractors: [row.answer, "two", "three"] }, { distractors: ["one", "two", "two"] },
    { distractors: ["a b", "one", "two"] }, { distractors: [] }, { answer: "bad---id" },
    { cue: { uk: "Брати", en: "Take" } }, { example: "not the gap" }, { why: { en: "only" } },
  ]) {
    batches[0].load = async () => [{ ...row, ...bad }, ...rows.slice(1, vocabularyBatchSize)];
    await assert.rejects(() => loadVocabulary(selected));
  }
  batches[0].load = async () => rows.slice(0, vocabularyBatchSize).reverse();
  await assert.rejects(() => loadVocabulary(selected), /index mismatch/);
  batches[0].load = async () => { throw new Error("offline"); };
  await assert.rejects(() => loadVocabulary(selected), /offline/);
});
