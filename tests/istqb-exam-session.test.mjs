import assert from "node:assert/strict";
import { test } from "node:test";

import {
  examCounts, examDurationMs, examPassScore, formatExamTime, questionStatus, readAttempt, updateAttempt,
} from "../src/features/istqb/exam-session.ts";

const startAt = 1_000;
const start = () => updateAttempt(null, { type: "start", now: startAt, set: "A" });
const multi = { id: "6", correct: ["b", "d"], options: ["a", "b", "c", "d"].map((id) => ({ id })) };
const event = (action) => ({ ...action, now: startAt + 100 });

test("multi-select answers count only after the required number is chosen", () => {
  const answer = (attempt, option) => updateAttempt(attempt, event({ type: "answer", question: multi, option }));
  let attempt = answer(start(), "d");
  assert.equal(questionStatus(attempt, multi), "incomplete");
  assert.deepEqual(examCounts(attempt, [multi]), { answered: 0, incomplete: 1, unanswered: 0, score: 0 });
  attempt = answer(attempt, "b");
  assert.equal(questionStatus(attempt, multi), "answered");
  assert.equal(examCounts(attempt, [multi]).score, 1);
  assert.equal(answer(attempt, "a"), attempt);
  assert.equal(questionStatus(answer(attempt, "b"), multi), "incomplete");
});

test("expiry uses the saved deadline and locks answers, including on resume", () => {
  const attempt = start();
  assert.equal(formatExamTime(attempt.deadline, startAt), "60:00");
  const expired = readAttempt(JSON.stringify(attempt), startAt + examDurationMs);
  assert.equal(expired.status, "expired");
  assert.equal(formatExamTime(attempt.deadline, startAt + examDurationMs + 1_000), "00:00");
  assert.equal(updateAttempt(expired, event({ type: "answer", question: multi, option: "b" })), expired);
  assert.equal(updateAttempt(attempt, { type: "submit", now: attempt.deadline }).status, "expired");
});

test("submission is explicit and preserves score, flags and selected set after refresh", () => {
  const questions = Array.from({ length: 40 }, (_, index) => ({
    id: String(index + 1), correct: ["b"], options: [{ id: "b" }],
  }));
  let attempt = start();
  for (const question of questions.slice(0, examPassScore)) {
    attempt = updateAttempt(attempt, event({ type: "answer", question, option: "b" }));
  }
  attempt = updateAttempt(attempt, event({ type: "flag", id: "1" }));
  attempt = updateAttempt(attempt, event({ type: "overview" }));
  assert.equal(attempt.status, "active");
  assert.equal(examCounts(attempt, questions).score, 26);
  const submitted = updateAttempt(attempt, event({ type: "submit" }));
  const restored = readAttempt(JSON.stringify(submitted), attempt.deadline + 1_000);
  assert.equal(restored.status, "submitted");
  assert.equal(restored.set, "A");
  assert.deepEqual(restored.flagged, ["1"]);
  assert.equal(updateAttempt(restored, event({ type: "clear", id: "1" })), restored);
});
