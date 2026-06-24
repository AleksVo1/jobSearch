import { z } from "zod";

export const coverLetterTranslationLanguageSchema = z.enum(["uk"]);

export const coverLetterTranslationResultSchema = z.object({
  language: coverLetterTranslationLanguageSchema,
  translatedSubject: z.string().trim().min(1).max(140),
  translatedContent: z.string().trim().min(1),
  summary: z.string().trim().min(1).max(240),
});

export type CoverLetterTranslationResult = z.infer<
  typeof coverLetterTranslationResultSchema
>;
