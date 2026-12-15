import assert from "node:assert/strict";
import { test } from "node:test";

import { wordCards } from "../src/features/english-learning/word-cards.ts";
import { wordChoices } from "../src/features/english-learning/word-choices.ts";
import { applyWordEvent, readWordProgress, startWordSession, wordFeedback, wordPrompt } from "../src/features/english-learning/words.ts";

const owner = "user:choices-fixture";
const at = Date.parse("2026-12-15T09:00Z");
const expectedIds = ["work", "qa"].flatMap(prefix =>
  Array.from({ length: 12 }, (_, index) => prefix + "-" + String(index + 1).padStart(2, "0")));
const progress = readWordProgress(null, owner, "Europe/Kyiv").progress;
const fullDeck = wordCards.filter(card => card.deck === "general");

function send(session, action) {
  const { cardId, eventId } = wordPrompt(session, "en");
  return applyWordEvent(session, { owner, cardId, eventId, at, ...action });
}

test("all 24 existing IDs offer exactly one target and three wrong answers, with distinct retry positions", () => {
  assert.deepEqual(wordCards.map(card => card.id), expectedIds);
  const positions = [0, 0, 0, 0];
  for (const card of wordCards) {
    const session = startWordSession(progress, [card], card.deck, at);
    for (const retry of [false, true]) {
      const choices = wordChoices(card, retry);
      const hintText = card.cue.en + " " + card.cue.uk + " " + card.gap;
      assert.equal(choices.length, 4, card.id);
      assert.equal(new Set(choices).size, 4, card.id);
      assert.equal(choices.filter(choice => choice === card.answer).length, 1, card.id);
      for (const value of choices) {
        assert.ok(!(card.accepted ?? []).includes(value), card.id);
        assert.ok(!(card.alternatives ?? []).includes(value), card.id);
        if (value !== card.answer) {
          assert.ok(!(" " + hintText.toLowerCase() + " ").includes(" " + value.toLowerCase() + " "), card.id);
        }
        assert.equal(wordFeedback(send(session, { type: "answer", value }), "en").outcome,
          value === card.answer ? "recalled" : "missed", card.id + " / " + value);
      }
      assert.deepEqual(wordChoices(card, retry), choices);
    }
    const first = wordChoices(card, false).indexOf(card.answer);
    assert.notEqual(first, wordChoices(card, true).indexOf(card.answer), card.id);
    positions[first]++;
  }
  assert.ok(positions.every(count => count >= 4), JSON.stringify(positions));
});

test("the option boundary rejects empty, ambiguous, duplicated and malformed sets instead of padding", () => {
  const card = wordCards.find(c => c.id === "work-09");
  const valid = ["criticism", "reassurance", "joke"];
  for (const distractors of [
    undefined, "abc", { length: 3 }, [], ["criticism", "reassurance"], [...valid, "wrong"],
    ["heads-up", ...valid.slice(1)], ["Heads—up", ...valid.slice(1)],
    ["heads up", ...valid.slice(1)], ["warning", ...valid.slice(1)], ["Advance Notice", ...valid.slice(1)],
    ["Criticism", "criticism", "joke"], ["joke", "jo-ke", "criticism"],
    ["joke", "Ｊｏｋｅ", "criticism"], ["joke", "", "criticism"],
    ["joke", "bad<script>", "criticism"], ["joke", "x".repeat(121), "criticism"],
    ["joke", "bidi \u202E phrase", "criticism"], ["joke", " linebreak\n", "criticism"],
  ]) {
    assert.equal(wordChoices({ ...card, distractors }, false), null, JSON.stringify(distractors));
  }
  assert.deepEqual(new Set(wordChoices({ ...card, distractors: valid }, false)), new Set([card.answer, ...valid]));
});

test("recognition, hint, wrong answer and retry preserve the review queue and stored v1 record shape", () => {
  const saved = {
    version: 1, owner, timeZone: "Europe/Kyiv", revision: 2,
    cards: { "work-01": { lastAt: at - 4 * 86_400_000, streak: 2 } },
  };
  const existing = readWordProgress(JSON.stringify(saved), owner, "UTC").progress;
  assert.deepEqual(existing, saved);
  const session = startWordSession(existing, fullDeck, "general", at);
  assert.equal(session.queue[0].card.id, "work-01");
  assert.equal(session.selected.due, 1);
  const choices = wordChoices(session.queue[0].card, false);
  const correct = choices.find(value => value === session.queue[0].card.answer);
  const wrong = choices.find(value => value !== correct);
  const correctSession = send(session, { type: "answer", value: correct });
  assert.equal(correctSession.progress.cards["work-01"].streak, 3);
  const hint = send(session, { type: "hint" });
  assert.deepEqual(wordChoices(hint.queue[0].card, false), choices);
  assert.equal(wordFeedback(send(hint, { type: "answer", value: correct }), "uk").outcome, "assisted");
  const miss = send(session, { type: "answer", value: wrong });
  assert.equal(wordFeedback(miss, "en").outcome, "missed");
  const advance = day => send(day, { type: "answer", value: day.queue[0].card.answer });
  const retry = advance(advance(miss));
  assert.equal(retry.queue[0].card.id, "work-01");
  assert.equal(retry.queue[0].retry, true);
  assert.deepEqual(wordChoices(retry.queue[0].card, true), wordChoices(session.queue[0].card, true));
  assert.equal(wordFeedback(advance(retry), "en").outcome, "practised");
  const raw = JSON.stringify(advance(retry).progress);
  assert.ok(!raw.includes(correct) && !raw.includes(wrong));
  const stored = readWordProgress(raw, owner, "UTC").progress;
  assert.equal(stored.cards["work-01"].streak, 0);
  assert.deepEqual(Object.keys(stored).sort(), ["cards", "owner", "revision", "timeZone", "version"]);
});
