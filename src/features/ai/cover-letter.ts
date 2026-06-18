import { z } from "zod";

export const coverLetterLanguageSchema = z.enum(["en"]);

export const coverLetterResultSchema = z.object({
  language: coverLetterLanguageSchema,
  subject: z.string().min(1).max(140),
  summary: z.string().min(1).max(280),
  keyPoints: z.array(z.string().min(1).max(160)).min(2).max(5),
  content: z.string().min(120),
});

export type CoverLetterResult = z.infer<typeof coverLetterResultSchema>;
