import { z } from "zod";

const atsCategoryIdSchema = z.enum([
  "parseability",
  "contact",
  "structure",
  "content",
  "impact",
  "optimization",
]);

const atsCheckItemSchema = z.object({
  id: z.string().trim().min(1),
  category: atsCategoryIdSchema,
  label: z.string().trim().min(1),
  status: z.enum(["pass", "warning", "fail"]),
  message: z.string().trim().min(1),
  recommendation: z.string().trim().min(1).nullable(),
});

const atsCategoryScoreSchema = z.object({
  id: atsCategoryIdSchema,
  label: z.string().trim().min(1),
  score: z.number().int().min(0).max(100),
  weight: z.number().int().min(0).max(100),
  passedChecks: z.number().int().nonnegative(),
  totalChecks: z.number().int().positive(),
});

const atsMetricsSchema = z.object({
  wordCount: z.number().int().nonnegative(),
  estimatedPages: z.number().int().positive(),
  bulletCount: z.number().int().nonnegative(),
  quantifiedBulletCount: z.number().int().nonnegative(),
  actionVerbBulletCount: z.number().int().nonnegative(),
  detectedKeywordCount: z.number().int().nonnegative(),
});

export const atsAnalysisSchema = z.object({
  version: z.string().trim().min(1),
  checks: z.array(atsCheckItemSchema).min(20).max(40),
  categories: z.array(atsCategoryScoreSchema).length(6),
  metrics: atsMetricsSchema,
});

export const atsIssueSchema = z.object({
  code: z.string().trim().min(1),
  severity: z.enum(["low", "medium", "high", "critical"]),
  title: z.string().trim().min(1),
  description: z.string().trim().min(1),
  impact: z.string().trim().min(1),
});

export const atsImprovementSchema = z.object({
  issueCode: z.string().trim().min(1),
  title: z.string().trim().min(1),
  howToFix: z.string().trim().min(1),
  example: z.string().trim().min(1).nullable(),
});

export const atsParsedDataPreviewSchema = z.object({
  emailFound: z.boolean(),
  phoneFound: z.boolean(),
  linksFound: z.boolean(),
  summaryFound: z.boolean(),
  skillsFound: z.boolean(),
  experienceFound: z.boolean(),
  educationFound: z.boolean(),
  profile: z.object({
    name: z.string().nullable(),
    email: z.string().nullable(),
    phone: z.string().nullable(),
    location: z.string().nullable(),
    links: z.array(z.string()),
    timeline: z.array(z.object({
      title: z.string().nullable(),
      company: z.string().nullable(),
      period: z.string(),
      durationMonths: z.number().int().positive().nullable(),
      bulletCount: z.number().int().nonnegative(),
    })),
  }).optional(),
  bulletInspection: z.array(z.object({
    index: z.number().int().positive(),
    text: z.string(),
    wordCount: z.number().int().nonnegative(),
    hasActionVerb: z.boolean(),
    hasMetric: z.boolean(),
    contextKeywords: z.array(z.string()),
    weakPhrases: z.array(z.string()),
    isDuplicate: z.boolean(),
  })).optional(),
  analysis: atsAnalysisSchema.optional(),
});

export const atsCheckResultSchema = z.object({
  id: z.string().uuid().nullable(),
  resumeId: z.string().uuid(),
  score: z.number().int().min(0).max(100),
  status: z.enum(["excellent", "good", "medium", "high_risk"]),
  summary: z.string().trim().min(1),
  goodPoints: z.array(z.string().trim().min(1)).max(20),
  issues: z.array(atsIssueSchema).max(20),
  improvements: z.array(atsImprovementSchema).max(20),
  detectedSkills: z.array(z.string().trim().min(1)).max(40),
  missingRecommendedSkills: z.array(z.string().trim().min(1)).max(40),
  extractedTextPreview: z.string().nullable(),
  parsedDataPreview: atsParsedDataPreviewSchema,
  analysis: atsAnalysisSchema,
  inputHash: z.string().trim().min(1),
  createdAt: z.string().datetime().nullable(),
  updatedAt: z.string().datetime().nullable(),
});

export const atsAiImprovementResultSchema = z.object({
  improvedSummary: z.string().trim().min(1),
  improvedSkillsBlock: z.string().trim().min(1),
  improvedExperienceBullets: z.array(z.string().trim().min(1)).max(8),
  keywordsToAddIfTrue: z.array(z.string().trim().min(1)).max(12),
  shouldNotAdd: z.array(z.string().trim().min(1)).max(12),
  finalActionPlan: z.array(z.string().trim().min(1)).max(8),
});
