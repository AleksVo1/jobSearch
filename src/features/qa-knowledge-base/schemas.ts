import { z } from "zod";

import {
  qaKnowledgeBaseCategories,
  qaKnowledgeBaseLanguages,
  qaKnowledgeBaseLevels,
  qaKnowledgeBaseStatuses,
} from "@/features/qa-knowledge-base/types";

export const qaKnowledgeBaseCategorySchema = z.enum(qaKnowledgeBaseCategories);
export const qaKnowledgeBaseLanguageSchema = z.enum(qaKnowledgeBaseLanguages);
export const qaKnowledgeBaseLevelSchema = z.enum(qaKnowledgeBaseLevels);
export const qaKnowledgeBaseStatusSchema = z.enum(qaKnowledgeBaseStatuses);

export const qaBulkQuestionInputSchema = z.object({
  text: z.string().trim().min(1, "Questions text is required."),
  category: qaKnowledgeBaseCategorySchema.default("general"),
  language: qaKnowledgeBaseLanguageSchema.default("uk"),
  level: qaKnowledgeBaseLevelSchema.default("middle"),
});

export const qaQuestionUpdateSchema = z.object({
  question: z.string().trim().min(1).max(2000).optional(),
  category: qaKnowledgeBaseCategorySchema.optional(),
  language: qaKnowledgeBaseLanguageSchema.optional(),
  level: qaKnowledgeBaseLevelSchema.optional(),
  status: qaKnowledgeBaseStatusSchema.optional(),
});

export const qaAiAnswerSchema = z.object({
  shortAnswer: z.string().trim().min(1),
  detailedAnswer: z.string().trim().min(1),
  practicalExample: z.string().trim().min(1).nullable(),
  commonMistakes: z.array(z.string().trim().min(1)).default([]),
  interviewAnswer: z.string().trim().min(1).nullable(),
});

export const qaAiAnswerEvaluationSchema = z.object({
  isQaRelevant: z.boolean(),
  relevanceReason: z.string().trim().min(1).nullable(),
  answer: qaAiAnswerSchema.nullable(),
});

export type QaAiAnswer = z.infer<typeof qaAiAnswerSchema>;
export type QaAiAnswerEvaluation = z.infer<typeof qaAiAnswerEvaluationSchema>;

export const qaInterviewDistractorsSchema = z.object({
  distractors: z.array(z.string().trim().min(12).max(360)).length(3),
});

export type QaInterviewDistractors = z.infer<typeof qaInterviewDistractorsSchema>;
