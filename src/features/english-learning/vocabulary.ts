import { z } from "zod";

import type { WordCard } from "./word-cards";

// Only this compact index is needed to schedule reviews. The sentences and
// explanations are split into lazy chunks, not serialized in the page or store.
export type VocabularyBatch = {
  lemmas: string;
  load: () => Promise<unknown>;
};
export type VocabularySlot = {
  id: string;
  deck: "vocabulary";
  batch: VocabularyBatch;
  offset: number;
};

export const vocabularyBatchSize = 40;
const lemma = /^[a-z]{1,48}$/;
const word = z.string().regex(lemma);
const text = z.string().min(1).max(320).refine(value =>
  value === value.trim() && !/[<>\p{Cc}\p{Cf}]/u.test(value));
const translations = z.strictObject({ uk: text, en: text });
const exercise = z.strictObject({
  id: z.string().regex(/^vocab-[a-z]{1,48}$/),
  deck: z.literal("vocabulary"),
  cue: translations,
  gap: text,
  answer: word,
  distractors: z.tuple([word, word, word]),
  example: text,
  why: translations,
}).refine(card =>
  card.id === "vocab-" + card.answer &&
  new Set([card.answer, ...card.distractors]).size === 4 &&
  card.gap.split("___").length === 2 &&
  !card.gap.replace("___", "").includes("_") &&
  card.gap.replace("___", card.answer) === card.example &&
  [card.cue.en, card.cue.uk, card.why.uk].every(value => /[а-яіїєґ]/iu.test(value)) &&
  /[a-z]/i.test(card.cue.en) && /[a-z]/i.test(card.why.en) &&
  !/[а-яіїєґ]/iu.test(card.example)
);
const batchSchema = z.array(exercise).min(1).max(vocabularyBatchSize);

export function indexVocabulary(batches: readonly VocabularyBatch[]): VocabularySlot[] {
  if (!batches.length) return [];
  const ids = new Set<string>();
  const slots: VocabularySlot[] = [];
  for (const batch of batches) {
    const lemmas = batch.lemmas.split(" ");
    if (lemmas.length > vocabularyBatchSize) throw new Error("Vocabulary batch too large");
    for (const [offset, answer] of lemmas.entries()) {
      const id = "vocab-" + answer;
      if (!lemma.test(answer) || ids.has(id)) throw new Error("Invalid or duplicate vocabulary ID");
      ids.add(id);
      slots.push({ id, deck: "vocabulary", batch, offset });
    }
  }
  // Leave space in the v1 progress store for existing phrases and retired IDs.
  if (slots.length < 2_000 || slots.length > 4_000) throw new Error("Invalid vocabulary size");
  return slots;
}

export async function loadVocabulary(slots: readonly VocabularySlot[]): Promise<WordCard[]> {
  const unique = new Set(slots.map(slot => slot.batch));
  const chunks = new Map(await Promise.all(Array.from(unique, async batch => {
    const data = batchSchema.parse(await batch.load());
    if (data.map(card => card.answer).join(" ") !== batch.lemmas) throw new Error("Vocabulary index mismatch");
    return [batch, data] as const;
  })));
  return slots.map(({ batch, offset, id }) => {
    const card = chunks.get(batch)?.[offset];
    if (!card || card.id !== id) throw new Error("Vocabulary exercise missing");
    return card;
  });
}
