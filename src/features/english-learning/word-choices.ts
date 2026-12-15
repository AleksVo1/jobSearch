import type { WordCard } from "./word-cards";

// Conservative duplicate checking for options only; typed answer grading is unchanged.
function choiceKey(phrase: string) {
  return phrase.normalize("NFKC").trim().toLowerCase()
    .replace(/[.!?]+$/u, "").replace(/[\s\p{Pd}]/gu, "").replaceAll("’", "'");
}

function isOption(value: unknown): value is string {
  return typeof value === "string" && value.length <= 120 && value === value.trim() &&
    /^[\p{L}\p{N}][\p{L}\p{N} '\u2019\p{Pd}]*$/u.test(value);
}

export function wordChoices(card: WordCard, retry: boolean, orderSeed = ""): readonly string[] | null {
  if (!Array.isArray(card.distractors) || card.distractors.length !== 3 || !isOption(card.answer)) return null;
  const seen = new Set([card.answer, ...(card.accepted ?? []), ...(card.alternatives ?? [])].map(choiceKey));
  const distractors: string[] = [];
  for (const value of card.distractors) {
    if (!isOption(value)) return null;
    const key = choiceKey(value);
    if (seen.has(key)) return null;
    seen.add(key);
    distractors.push(value);
  }

  // Preserve order through language changes and hints; move the correct option on retry.
  let hash = 2166136261;
  for (const char of card.id + orderSeed) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0;
  const cut = (hash >>> 4) % 3;
  const options = [...distractors.slice(cut), ...distractors.slice(0, cut)];
  const answerPosition = (hash % 4 + (retry ? 1 + ((hash >>> 12) % 3) : 0)) % 4;
  options.splice(answerPosition, 0, card.answer);
  return options;
}
