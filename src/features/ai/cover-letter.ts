import { z } from "zod";

export const coverLetterLanguageSchema = z.enum(["en"]);

export const coverLetterResultSchema = z.object({
  language: coverLetterLanguageSchema,
  subject: z.string().min(1).max(100),
  summary: z.string().min(1).max(180),
  keyPoints: z.array(z.string().min(1).max(120)).min(2).max(4),
  content: z.string().min(120).max(1200),
});

export type CoverLetterResult = z.infer<typeof coverLetterResultSchema>;