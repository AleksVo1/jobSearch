import assert from "node:assert/strict";
import { test } from "node:test";

import { wordCards, wordDeckNames } from "../src/features/english-learning/word-cards.ts";
import {
  applyWordEvent, readWordProgress, startWordSession, wordDueDate, wordFeedback,
  wordProgressKey, wordPrompt, wordSessionSize, wordSummary,
} from "../src/features/english-learning/words.ts";

const owner = "user:test-user-01";
const guest = "guest:test-user-01";
const now = Date.parse("2026-12-15T09:00Z");
const work = wordCards.filter(({ deck }) => deck === "general");
const first = work[0];
const single = [first];
function read(raw = null, zone = "Europe/Kyiv") {
  const result = readWordProgress(raw, owner, zone);
  assert.equal(result.status, "ready");
  return result.progress;
}
function start(cards = wordCards, progress = read(), at = now, deck = "general") {
  return startWordSession(progress, cards, deck, at);
}
function input(session, action) {
  const { cardId, eventId } = wordPrompt(session, "en");
  return { owner, at: session.lastAt, cardId, eventId, ...action };
}
const send = (session, action) => applyWordEvent(session, input(session, action));
const answer = (session, value = session.queue[0].card.answer) => send(session, { type: "answer", value });
const ids = (session) => session.queue.map(({ card }) => card.id);

test("two independent decks; cues, examples and explanations work in both languages", () => {
  assert.equal(new Set(wordCards.map((card) => card.id)).size, 24);
  for (const deck of ["general", "qa-interview"]) {
    assert.equal(wordCards.filter((card) => card.deck === deck).length, 12);
    assert.ok(start(wordCards, read(), now, deck).queue.every(({ card }) => card.deck === deck));
    assert.notEqual(wordDeckNames[deck].uk, wordDeckNames[deck].en);
  }
  for (const card of wordCards) {
    const session = start([card], read(), now, card.deck);
    assert.equal(card.gap.split("___").length, 2);
    assert.ok(card.example && !card.example.includes("___"));
    assert.match(card.cue.uk, /[а-яіїєґ]/i);
    assert.match(card.why.uk, /[а-яіїєґ]/i);
    assert.doesNotMatch(card.cue.en + card.why.en + card.gap + card.example, /[а-яіїєґ]/i);
    for (const locale of ["uk", "en"]) {
      const prompt = wordPrompt(session, locale);
      assert.equal(prompt.cue, card.cue[locale]);
      assert.equal(prompt.gap, card.gap);
      assert.equal(prompt.hint, null);
      assert.equal(wordFeedback(session, locale), null);
      for (const target of [card.answer, ...(card.accepted ?? [])]) {
        assert.ok(!JSON.stringify(prompt).toLowerCase().includes('"' + target + '"'));
        assert.doesNotMatch(prompt.cue + " " + prompt.gap, new RegExp("\\b" + target + "\\b", "i"));
        const result = answer(session, target);
        assert.deepEqual(wordFeedback(result, locale), {
          outcome: "recalled", answer: card.answer, example: card.example, why: card.why[locale],
        });
        assert.deepEqual(read(JSON.stringify(result.progress)), result.progress);
      }
    }
  }
});

test("normalises spacing, case and sentence punctuation, not a different word", () => {
  assert.equal(wordFeedback(answer(start(), "  FOLLow   UP.  "), "uk").outcome, "recalled");
  assert.equal(wordFeedback(answer(start(), "follow-up"), "uk").outcome, "missed");
  for (const card of wordCards) {
    for (const value of card.alternatives ?? []) {
      const result = answer(start([card], read(), now, card.deck), value);
      assert.equal(wordFeedback(result, "en").outcome, "alternative");
      assert.equal(wordSummary(result).correctOnFirstTry, 0);
    }
  }
});

test("due before new, oldest first, deduplicated, capped, future reviews excluded", () => {
  const saved = { ...read(), revision: 4, cards: {} };
  for (const [index, days] of [[1, 3], [3, 1], [5, 5], [7, 0]]) {
    saved.cards[work[index].id] = { lastAt: now - days * 86_400_000, streak: 1 };
  }
  const session = start([...work, ...work], read(JSON.stringify(saved)));
  assert.equal(wordSessionSize, 5);
  assert.deepEqual(ids(session), [5, 1, 3, 0, 2].map((index) => work[index].id));
  assert.deepEqual(session.selected, { due: 3, new: 2 });
  assert.equal(wordDueDate(saved, first.id), null);
});

test("a hint already counts as exposure, including abandonment or switching language", () => {
  const before = start(single);
  const hinted = send(before, { type: "hint" });
  assert.equal(wordPrompt(hinted, "uk").hint, "f… u…");
  assert.equal(wordPrompt(hinted, "en").hint, "f… u…");
  assert.equal(wordFeedback(hinted, "en"), null);
  assert.equal(send(hinted, { type: "hint" }), hinted);
  assert.equal(wordPrompt(start(single, read(JSON.stringify(hinted.progress))), "en"), null);
  const after = answer(hinted);
  assert.equal(wordFeedback(after, "en").outcome, "assisted");
  assert.equal(after.progress.cards[first.id].streak, 0);
  assert.equal(wordDueDate(after.progress, first.id), "2026-12-16");
  assert.deepEqual(wordSummary(after), {
    due: 0, new: 1, completed: 1, correctOnFirstTry: 0, needsReview: 1, finished: true,
  });
});

test("errors, skips and reveals reappear after two other cards and never gain same-day credit", () => {
  for (const action of [{ type: "skip" }, { type: "reveal" }, { type: "answer", value: "wrong" }]) {
    const session = start();
    let next = send(session, action);
    assert.deepEqual(ids(next).slice(0, 3), [work[1].id, work[2].id, first.id]);
    assert.equal(next.progress.cards[first.id].streak, 0);
    next = answer(answer(next));
    assert.equal(wordPrompt(next, "uk").retry, true);
    next = answer(next);
    assert.equal(wordFeedback(next, "uk").outcome, "practised");
    assert.equal(next.progress.cards[first.id].streak, 0);
    assert.equal(wordDueDate(next.progress, first.id), "2026-12-16");
    assert.deepEqual(wordSummary(next), {
      due: 0, new: 5, completed: 3, correctOnFirstTry: 2, needsReview: 1, finished: false,
    });
    assert.equal(session.progress.revision, 0);
    assert.equal(session.attempts.length, 0);
  }
});

test("all success/miss sequences terminate, including short tails, with one spaced retry at most", () => {
  for (let count = 0; count <= wordSessionSize; count++) {
    for (let mask = 0; mask < 2 ** count; mask++) {
      let session = start(work.slice(0, count));
      const seen = new Map();
      while (session.queue.length) {
        const { cardId, retry } = wordPrompt(session, "en");
        const turn = session.attempts.length;
        assert.ok(turn < 2 * count);
        if (retry) {
          assert.equal(turn - seen.get(cardId), 3);
          assert.equal(new Set(session.attempts.slice(-2).map(({ card }) => card.id)).size, 2);
        } else assert.ok(!seen.has(cardId));
        seen.set(cardId, turn);
        const miss = retry || Boolean(mask & (1 << (seen.size - 1)));
        session = miss ? send(session, { type: "reveal" }) : answer(session);
      }
      assert.equal(wordSummary(session).completed, count);
      assert.equal(wordSummary(session).finished, true);
      assert.equal(seen.size, count);
    }
  }
});

test("1, 3, 7, 14 calendar days, capped, and a later miss resets the interval", () => {
  let progress = read();
  let at = now;
  for (const days of [1, 3, 7, 14, 14]) {
    progress = answer(start(single, progress, at)).progress;
    assert.equal(wordPrompt(start(single, progress, at), "en"), null);
    at += days * 86_400_000;
    assert.equal(wordDueDate(progress, first.id), new Date(at).toISOString().slice(0, 10));
    assert.equal(start(single, progress, at).selected.due, 1);
  }
  const missed = send(start(single, progress, at), { type: "reveal" });
  assert.equal(missed.progress.cards[first.id].streak, 0);
  assert.equal(start(single, missed.progress, at + 86_400_000).selected.due, 1);
});

test("spring, autumn, leap day and year boundary use midnight in the saved zone, even after travel", () => {
  for (const [zone, startAt, nextMidnight] of [
    ["America/New_York", "2026-03-08T05:00Z", "2026-03-09T04:00Z"],
    ["America/New_York", "2026-11-01T04:00Z", "2026-11-02T05:00Z"],
    ["Europe/Kyiv", "2024-02-28T11:00Z", "2024-02-28T22:00Z"],
    ["Asia/Kathmandu", "2026-12-31T03:00Z", "2026-12-31T18:15Z"],
  ]) {
    const reviewed = answer(start(single, read(null, zone), Date.parse(startAt)));
    const progress = read(JSON.stringify(reviewed.progress), "Pacific/Auckland");
    assert.equal(progress.timeZone, zone);
    const midnight = Date.parse(nextMidnight);
    assert.equal(start(single, progress, midnight - 1).queue.length, 0);
    assert.equal(start(single, progress, midnight).selected.due, 1);
  }
});

test("partial sessions preserve only review data; never store input, an example or an unrelated deck", () => {
  const text = "private candidate notes";
  const session = answer(answer(start()), text);
  const raw = JSON.stringify(session.progress);
  assert.ok(!raw.includes(text) && !raw.includes(first.answer) && !raw.includes(first.example));
  const progress = read(raw);
  assert.equal(progress.revision, 2);
  assert.deepEqual(ids(start(work, progress)), work.slice(2, 7).map((card) => card.id));
  assert.deepEqual(start(wordCards, progress, now, "qa-interview").selected, { due: 0, new: 5 });
});

test("duplicate, stale, mismatched and malformed actions do not advance or corrupt the prompt", () => {
  const session = start();
  const event = input(session, { type: "answer", value: first.answer });
  const after = applyWordEvent(session, event);
  assert.equal(applyWordEvent(after, event), after);
  assert.equal(applyWordEvent(session, null), session);
  for (const change of [
    { eventId: 2 }, { eventId: NaN }, { owner: guest }, { cardId: work[1].id },
    { at: now - 1 }, { at: Infinity }, { type: "correct" }, { value: null }, { value: "" },
    { value: "   " }, { value: "x".repeat(121) }, { value: "???" },
  ]) assert.equal(applyWordEvent(session, { ...event, ...change }), session);
  const retry = answer(answer(send(session, { type: "reveal" })));
  assert.equal(wordPrompt(retry, "uk").cardId, first.id);
  assert.equal(applyWordEvent(retry, event), retry);
  const done = answer(start(single));
  assert.equal(applyWordEvent(done, event), done);
});

test("separate guest/user scopes; no automatic reset of corrupt, legacy or newer records", () => {
  const original = answer(start()).progress;
  const raw = JSON.stringify(original);
  assert.notEqual(wordProgressKey(owner), wordProgressKey(guest));
  assert.deepEqual(readWordProgress(raw, guest, "UTC"), { status: "owner-mismatch" });
  assert.deepEqual(readWordProgress(raw, "user:test-user-02", "UTC"), { status: "owner-mismatch" });
  for (const version of [0, 2]) {
    assert.deepEqual(readWordProgress(JSON.stringify({ ...original, version }), owner, "UTC"), {
      status: "unsupported-version",
    });
  }
  for (const value of [
    undefined, "", "null", "{}", "[]", "{bad", "x".repeat(65_537),
    ...[
      { revision: -1 }, { revision: 0 }, { timeZone: "Mars/Base" }, { rawAnswer: "foo" },
      { cards: { "work-01": { lastAt: -1, streak: 1 } } },
      { cards: { "work-01": { lastAt: now, streak: 5 } } },
      { cards: { "work-01": { lastAt: now, streak: 4 } } },
      { cards: { "work-01": { lastAt: now, streak: 0, value: "private" } } },
      { cards: { "bad key": { lastAt: now, streak: 0 } } },
    ].map((item) => JSON.stringify({ ...original, ...item })),
  ]) assert.deepEqual(readWordProgress(value, owner, "UTC"), { status: "invalid" });
  assert.deepEqual(readWordProgress(null, owner, "Mars/Base"), { status: "invalid" });
  assert.deepEqual(readWordProgress(null, "guest", "UTC"), { status: "invalid" });
  assert.deepEqual(read(raw), original);
});

test("persists and reloads a 2,000-word alphabetic catalog plus all legacy phrase cards", () => {
  const lexemeId = (index) => {
    const suffix = [index / 676, index / 26, index].map((part) => String.fromCharCode(97 + Math.floor(part) % 26)).join("");
    return "vocab-" + "a".repeat(45) + suffix;
  };
  const cardIds = [...wordCards.map((card) => card.id), ...Array.from({ length: 2_000 }, (_, index) => lexemeId(index))];
  const cards = Object.fromEntries(cardIds.map((id) => [id, { lastAt: now, streak: 1 }]));
  const progress = { ...read(), revision: cardIds.length, cards };
  const serialized = JSON.stringify(progress);
  assert.ok(serialized.length > 65_536);
  assert.deepEqual(read(serialized), progress);
  assert.equal(readWordProgress(serialized, guest, "UTC").status, "owner-mismatch");
  const extra = { ...first, id: lexemeId(2_001) };
  const updated = answer(start([extra], progress));
  assert.equal(updated.progress.revision, cardIds.length + 1);
  assert.equal(Object.keys(read(JSON.stringify(updated.progress)).cards).length, cardIds.length + 1);
  const wrong = { ...first, id: "vocab-too_long" };
  const invalid = start([wrong], progress);
  assert.equal(answer(invalid), invalid);
});

test("large vocabulary progress remains bounded without blocking existing cards", () => {
  const id = (i) => "vocab-" + [i / 676, i / 26, i].map((v) => String.fromCharCode(97 + Math.floor(v) % 26)).join("");
  const make = (count) => ({ ...read(), revision: count, cards: Object.fromEntries(Array.from({ length: count }, (_, i) => [id(i), { lastAt: now - 3 * 86_400_000, streak: 1 }])) });
  const full = read(JSON.stringify(make(4_096)));
  const existing = { ...first, id: id(0) };
  assert.equal(answer(start([existing], full)).progress.revision, 4_097);
  const next = start([{ ...first, id: id(4_096) }], full);
  assert.equal(answer(next), next);
  assert.equal(readWordProgress(JSON.stringify(make(4_097)), owner, "UTC").status, "invalid");
  assert.equal(readWordProgress(" ".repeat(512 * 1_024 + 1), owner, "UTC").status, "invalid");
});
