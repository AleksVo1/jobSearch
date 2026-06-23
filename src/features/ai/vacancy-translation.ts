import { z } from "zod";

export const vacancyTranslationLanguageSchema = z.enum(["uk"]);

export const vacancyTranslationResultSchema = z.object({
  language: vacancyTranslationLanguageSchema,
  translatedDescription: z.string().trim().min(1),
  summary: z.string().trim().min(1).max(240),
});

export type VacancyTranslationResult = z.infer<typeof vacancyTranslationResultSchema>;
