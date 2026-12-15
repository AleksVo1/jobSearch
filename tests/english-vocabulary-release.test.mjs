import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";

import { indexVocabulary, loadVocabulary, vocabularyBatchSize } from "../src/features/english-learning/vocabulary.ts";
import { wordCards } from "../src/features/english-learning/word-cards.ts";
import { wordChoices } from "../src/features/english-learning/word-choices.ts";
import { applyWordEvent, planWordSession, readWordProgress, startWordSession, wordFeedback, wordPrompt } from "../src/features/english-learning/words.ts";

const releasedSha = "b2efc8cf002bb9b5f4fe1bf2b6759bf09480ab91947e20f9cd6c79978bd4b272";
const vocabulary = new URL("../src/features/english-learning/vocabulary-" + releasedSha.slice(0, 12) + "/", import.meta.url);
const manifest = readFileSync(new URL("../src/features/english-learning/vocabulary-release.ts", import.meta.url), "utf8");
const files = readdirSync(vocabulary).filter(name => name.endsWith(".json")).sort();
const rows = files.flatMap(name => JSON.parse(readFileSync(new URL(name, vocabulary), "utf8")));
const sha = value => createHash("sha256").update(value).digest("hex");

test("generated assets reproduce the approved 2,000-row source digest and include its data rights", () => {
  assert.equal(rows.length, 2_000);
  assert.equal(files.length, 50);
  assert.equal(new Set(rows.map(row => row.id)).size, rows.length);
  assert.equal(sha("[\n" + rows.map(row => JSON.stringify(row)).join(",\n") + "\n]\n"), releasedSha);
  assert.equal(sha(readFileSync(new URL("DATA-NOTICE.md", vocabulary))), "c6cde2516074b210b568f109a6585ded4ac0b85407a5bb3947f05b4562e9f182");
  assert.equal(sha(readFileSync(new URL("CC-BY-SA-4.0.txt", vocabulary))), "28a9529c7d0bb4dc51f4bf5c116a3d16ef247a052f7591466768ddf563fd1cf5");
  assert.ok(manifest.includes(releasedSha));
});

function fixture(calls) {
  const batches = files.map((name, index) => {
    const relative = "./vocabulary-" + releasedSha.slice(0, 12) + "/" + name;
    const slice = rows.slice(index * vocabularyBatchSize, (index + 1) * vocabularyBatchSize);
    const lemmas = slice.map(row => row.answer).join(" ");
    assert.ok(manifest.includes('{ lemmas: "' + lemmas + '", load: () => import("' + relative + '").then(m => m.default) }'), relative);
    return {
      lemmas, load: async () => {
        calls.push(name);
        return JSON.parse(readFileSync(new URL(name, vocabulary), "utf8"));
      },
    };
  });
  return indexVocabulary(batches);
}

test("all shipped cards load by manifest, grade exactly one of four choices, and include both locale cues", async () => {
  const calls = [];
  const index = fixture(calls);
  assert.equal(calls.length, 0);
  const loaded = await loadVocabulary(index);
  assert.deepEqual(calls, files);
  assert.deepEqual(loaded, rows);

  const owner = "guest:production-fixture";
  const now = Date.parse("2026-12-15T09:00:00Z");
  const progress = readWordProgress(null, owner, "Europe/Kyiv").progress;
  let checked = 0;
  for (const card of loaded) {
    const session = startWordSession(progress, [card], "vocabulary", now);
    const prompt = wordPrompt(session, "uk");
    const choices = wordChoices(card, false, ":0");
    const retry = wordChoices(card, true, ":0");
    assert.equal(new Set(choices).size, 4, card.id);
    assert.notEqual(choices.indexOf(card.answer), retry.indexOf(card.answer), card.id);
    const cueUk = card.cue.uk.match(/«(.+)»/u)?.[1];
    assert.ok(cueUk && card.cue.en.includes("«" + cueUk + "»"), card.id);
    for (const value of choices) {
      const attempt = { type: "answer", value, owner, at: now, cardId: card.id, eventId: prompt.eventId };
      const after = applyWordEvent(session, attempt);
      const expected = value === card.answer ? "recalled" : "missed";
      for (const locale of ["uk", "en"]) {
        const feedback = wordFeedback(after, locale);
        assert.equal(feedback.outcome, expected, card.id);
        assert.equal(feedback.example, card.example, card.id);
        assert.equal(feedback.why, card.why[locale], card.id);
      }
      checked++;
    }
  }
  assert.equal(checked, 8_000);
});

test("first rounded lesson loads one batch; across packs only due cards and old progress reload", async () => {
  const calls = [];
  const slots = fixture(calls);
  const owner = "guest:production-fixture";
  const ticker = Date.parse("2026-12-15T09:00:00Z");
  const initial = readWordProgress(null, owner, "Europe/Kyiv").progress;
  const first = await loadVocabulary(planWordSession(initial, slots, "vocabulary", ticker).cards);
  assert.deepEqual(calls.splice(0), ["000.json"]);
  assert.deepEqual(first, rows.slice(0, 5));

  const progress = { ...initial, cards: Object.fromEntries([...wordCards, ...slots].map(c => [c.id, { lastAt: ticker, streak: 1 }])), revision: 2_024 };
  const spaced = [1999, 1630, 1204, 913, 501];
  for (const [order, i] of spaced.entries()) progress.cards[rows[i].id].lastAt -= (9 - order) * 86_400_000;
  const restored = readWordProgress(JSON.stringify(progress), owner, "UTC").progress;
  const planned = await loadVocabulary(planWordSession(restored, slots, "vocabulary", ticker).cards);
  assert.equal(calls.length, 5);
  assert.deepEqual(planned.map(c => c.id), spaced.map(i => rows[i].id));
  const session = startWordSession(restored, planned, "vocabulary", ticker);
  const input = planned[0];
  const changed = applyWordEvent(session, { type: "answer", value: input.answer, owner, at: ticker,
    cardId: input.id, eventId: wordPrompt(session, "uk").eventId });
  const result = readWordProgress(JSON.stringify(changed.progress), owner, "UTC").progress;
  assert.equal(Object.keys(result.cards).length, 2_024);
  assert.equal(result.revision, 2_025);
  assert.equal(result.cards[input.id].streak, 2);
  assert.deepEqual(result.cards["work-01"], progress.cards["work-01"]);
  assert.deepEqual(result.cards["qa-12"], progress.cards["qa-12"]);
  assert.equal(readWordProgress(JSON.stringify(result), "guest:another-fixture", "UTC").status, "owner-mismatch");
});
