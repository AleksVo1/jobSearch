import { z } from "zod";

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
