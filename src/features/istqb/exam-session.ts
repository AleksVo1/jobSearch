import { z } from "zod";

export const examSets = ["A", "B", "C", "D"] as const;
export const examDurationMs = 60 * 60 * 1000;
export const examQuestionCount = 40;
export const examPassScore = 26;

const attemptSchema = z.object({
  set: z.enum(examSets),
  deadline: z.number().int().positive(),
  status: z.enum(["active", "submitted", "expired"]),
  index: z.number().int().min(0).max(examQuestionCount - 1),
  view: z.enum(["question", "overview"]),
  answers: z.record(z.string(), z.array(z.string())),
  flagged: z.array(z.string()),
});

export type ExamSet = (typeof examSets)[number];
export type ExamAttempt = z.infer<typeof attemptSchema>;
type ExamQuestion = { id: string; correct: string[]; options: { id: string }[] };

type AttemptAction =
  | { type: "restore"; attempt: ExamAttempt | null }
  | { type: "start"; set: ExamSet; now: number }
  | { type: "reset" }
  | ({ now: number } & (
    | { type: "answer"; question: ExamQuestion; option: string }
    | { type: "clear" | "flag"; id: string }
    | { type: "navigate"; index: number }
    | { type: "overview" | "submit" | "tick" }
  ));

export function readAttempt(raw: string | null, now: number) {
  try {
    const parsed = attemptSchema.safeParse(JSON.parse(raw ?? "null"));
    return parsed.success ? updateAttempt(parsed.data, { type: "tick", now }) : null;
  } catch {
    return null;
  }
}

export function sameAnswers(left: readonly string[], right: readonly string[]) {
  return left.length === right.length && right.every((value) => left.includes(value));
}

export function updateAttempt(attempt: ExamAttempt | null, action: AttemptAction): ExamAttempt | null {
  switch (action.type) {
    case "restore":
      return action.attempt;
    case "start":
      return { set: action.set, deadline: action.now + examDurationMs, status: "active", index: 0, view: "question", answers: {}, flagged: [] };
    case "reset":
      return null;
  }
  if (!attempt || attempt.status !== "active") return attempt;
  if (action.now >= attempt.deadline) return { ...attempt, status: "expired" };

  switch (action.type) {
    case "tick":
      return attempt;
    case "answer": {
      const { question, option } = action;
      if (!question.options.some((candidate) => candidate.id === option)) return attempt;
      const selected = attempt.answers[question.id] ?? [];
      if (question.correct.length === 1) return { ...attempt, answers: { ...attempt.answers, [question.id]: [option] } };
      const next = selected.includes(option) ? selected.filter((value) => value !== option) : [...selected, option];
      if (next.length > question.correct.length) return attempt;
      return { ...attempt, answers: { ...attempt.answers, [question.id]: next } };
    }
    case "clear":
      return { ...attempt, answers: { ...attempt.answers, [action.id]: [] } };
    case "flag":
      return { ...attempt, flagged: attempt.flagged.includes(action.id)
        ? attempt.flagged.filter((id) => id !== action.id)
        : [...attempt.flagged, action.id] };
    case "navigate":
      return { ...attempt, view: "question", index: Math.max(0, Math.min(examQuestionCount - 1, action.index)) };
    case "overview":
      return { ...attempt, view: "overview" };
    case "submit":
      return { ...attempt, status: "submitted" };
  }
}

export function questionStatus(attempt: ExamAttempt, question: ExamQuestion) {
  const count = attempt.answers[question.id]?.length ?? 0;
  if (count === question.correct.length) return "answered";
  return count ? "incomplete" : "unanswered";
}

export function examCounts(attempt: ExamAttempt, questions: readonly ExamQuestion[]) {
  let answered = 0;
  let incomplete = 0;
  let score = 0;
  for (const question of questions) {
    const status = questionStatus(attempt, question);
    if (status === "answered") answered++;
    if (status === "incomplete") incomplete++;
    if (sameAnswers(attempt.answers[question.id] ?? [], question.correct)) score++;
  }
  return { answered, incomplete, unanswered: questions.length - answered - incomplete, score };
}

export function formatExamTime(deadline: number, now: number) {
  const secondsLeft = Math.max(0, Math.ceil((deadline - now) / 1000));
  const minutes = Math.floor(secondsLeft / 60).toString().padStart(2, "0");
  const seconds = (secondsLeft % 60).toString().padStart(2, "0");
  return `${minutes}:${seconds}`;
}
