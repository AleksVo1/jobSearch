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

export const speakingAiEvaluationSchema = z.object({
  grammarScore: z.number().int().min(0).max(100),
  vocabularyScore: z.number().int().min(0).max(100),
  relevanceScore: z.number().int().min(0).max(100),
  summaryUk: z.string().trim().min(1).max(600),
  strengths: z.array(z.string().trim().min(1).max(240)).max(3),
  improvements: z.array(z.string().trim().min(1).max(240)).max(3),
  sentenceComparisons: z.array(z.object({
    original: z.string().trim().min(1).max(500),
    grammarFix: z.string().trim().min(1).max(500),
    seniorUpgrade: z.string().trim().min(1).max(500),
    ruleUk: z.string().trim().min(1).max(300),
  })).max(3),
  vocabularyBooster: z.array(z.object({
    basic: z.string().trim().min(1).max(120),
    upgrade: z.string().trim().min(1).max(160),
    example: z.string().trim().min(1).max(400),
  })).max(4),
});

export const speakingCefrSchema = z.enum(["A2", "B1", "B1+", "B2", "B2+", "C1"]);

export const speakingEvaluationResultSchema = z.object({
  sessionId: z.string().uuid(),
  overallCefr: speakingCefrSchema,
  transcript: z.string(),
  scores: z.object({
    grammar: z.number().int().min(0).max(100),
    fluency: z.number().int().min(0).max(100),
    vocabulary: z.number().int().min(0).max(100),
    relevance: z.number().int().min(0).max(100),
  }),
  metrics: z.object({
    durationSeconds: z.number().nonnegative(),
    wordCount: z.number().int().nonnegative(),
    wordsPerMinute: z.number().int().nonnegative(),
    pauseCount: z.number().int().nonnegative(),
    fillerWordCount: z.number().int().nonnegative(),
  }),
  summaryUk: z.string(),
  strengths: z.array(z.string()),
  improvements: z.array(z.string()),
  sentenceComparisons: speakingAiEvaluationSchema.shape.sentenceComparisons,
  vocabularyBooster: speakingAiEvaluationSchema.shape.vocabularyBooster,
});

export const speakingSessionSummarySchema = z.object({
  id: z.string().uuid(),
  roleId: z.string(),
  question: z.string(),
  overallCefr: speakingCefrSchema,
  scores: speakingEvaluationResultSchema.shape.scores,
  metrics: speakingEvaluationResultSchema.shape.metrics,
  createdAt: z.string().datetime(),
});

export type EnglishAttemptInput = z.infer<typeof englishAttemptSchema>;
export type EnglishProgressImportInput = z.infer<
  typeof englishProgressImportSchema
>;
export type SpeakingAiEvaluation = z.infer<typeof speakingAiEvaluationSchema>;
export type SpeakingEvaluationResult = z.infer<typeof speakingEvaluationResultSchema>;
export type SpeakingSessionSummary = z.infer<typeof speakingSessionSummarySchema>;
