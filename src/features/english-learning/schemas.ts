import { z } from "zod";

export const englishProgressQuerySchema = z.object({
  topicId: z.string().trim().min(1).max(120),
});

export const englishAttemptSchema = z.object({
  topicId: z.string().trim().min(1).max(120),
  exerciseId: z.string().trim().min(1).max(120),
  answer: z.string().trim().min(1).max(1200),
  selectedSegment: z.number().int().min(0).max(50).nullable().optional(),
});

export const englishProgressImportSchema = z.object({
  topicId: z.string().trim().min(1).max(120),
  completedExerciseIds: z
    .array(z.string().trim().min(1).max(120))
    .min(1)
    .max(50),
});

export type EnglishAttemptInput = z.infer<typeof englishAttemptSchema>;
export type EnglishProgressImportInput = z.infer<
  typeof englishProgressImportSchema
>;
