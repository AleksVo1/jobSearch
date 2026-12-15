import type { GrammarExercise } from "./grammar";

export function evaluateGrammarAnswer(
  exercise: GrammarExercise,
  answer: string,
  selectedSegment?: number | null
) {
  const answerMatches = exercise.answers
    .map(normalizeGrammarAnswer)
    .includes(normalizeGrammarAnswer(answer));
  const fragmentMatches =
    exercise.type !== "proofreader" ||
    selectedSegment === exercise.errorSegmentIndex;

  return answerMatches && fragmentMatches;
}

export function normalizeGrammarAnswer(value: string) {
  return value
    .normalize("NFKC")
    .trim()
    .toLocaleLowerCase("en")
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\bcan't\b/g, "cannot")
    .replace(/\bwon't\b/g, "will not")
    .replace(/\b(i|you|we|they)'ve\b/g, "$1 have")
    .replace(/\b(i|you|we|they)'re\b/g, "$1 are")
    .replace(/\b(i)'m\b/g, "$1 am")
    .replace(/\b(\w+)n't\b/g, "$1 not")
    .replace(/[‐‑‒–—-]/g, " ")
    .replace(/[.,;:!?()[\]{}"']/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
