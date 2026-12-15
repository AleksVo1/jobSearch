import { z } from "zod";

export type MistakeOrigin = "grammar" | "speaking" | "coach";
export type MistakeStatus = "active" | "mastered";

export interface EnglishMistakeItem {
  id: string;
  origin: MistakeOrigin;
  topicId: string | null;
  errorCategory: string;
  originalText: string;
  correctedText: string;
  explanationUk: string | null;
  status: MistakeStatus;
  occurrenceCount: number;
  lastSeenAt: string;
  masteredAt: string | null;
}

export interface EnglishMistakeSummary {
  items: EnglishMistakeItem[];
  counts: {
    active: number;
    mastered: number;
    total: number;
  };
}

export const createEnglishMistakeSchema = z.object({
  originalText: z.string().trim().min(1).max(400),
  correctedText: z.string().trim().min(1).max(400),
  explanationUk: z.string().trim().max(400).optional(),
  errorCategory: z.string().trim().min(1).max(80).default("coach:expression"),
  origin: z.enum(["grammar", "speaking", "coach"]).default("coach"),
});

export const updateEnglishMistakeStatusSchema = z.object({
  status: z.enum(["active", "mastered"]),
});

export function deriveMistakeOrigin(source: string, contextKey: string): MistakeOrigin {
  if (source === "grammar_exercise") return "grammar";
  if (contextKey.startsWith("coach:")) return "coach";
  return "speaking";
}

export function normalizeMistakeDrillAnswer(value: string): string {
  return value
    .normalize("NFKC")
    .toLocaleLowerCase("en")
    .replace(/[’'`]/g, "'")
    .replace(/[^a-z0-9'\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function isMistakeDrillMatch(userAnswer: string, expectedAnswer: string): boolean {
  const normalizedUser = normalizeMistakeDrillAnswer(userAnswer);
  const normalizedExpected = normalizeMistakeDrillAnswer(expectedAnswer);
  return normalizedUser.length > 0 && normalizedUser === normalizedExpected;
}
