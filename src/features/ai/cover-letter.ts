import { z } from "zod";

export const coverLetterLanguageSchema = z.enum(["en"]);

export const coverLetterResultSchema = z.object({
  language: coverLetterLanguageSchema,
  subject: z.string().min(1).max(100),
  summary: z.string().min(1).max(180),
  keyPoints: z.array(z.string().min(1).max(120)).min(1).max(3),
  content: z.string().trim().min(120).max(1600),
});

export type CoverLetterResult = z.infer<typeof coverLetterResultSchema>;
