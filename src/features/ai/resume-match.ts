import { z } from "zod";

export const resumeMatchRecommendationSchema = z.enum([
  "apply",
  "maybe_apply",
  "not_relevant",
]);

export const resumeMatchTailoredResumeSchema = z.object({
  summary: z.string().trim().min(1),
  skillsToHighlight: z.array(z.string().trim().min(1)).max(12),
  experiencePointsToHighlight: z.array(z.string().trim().min(1)).max(8),
  keywordsToAddIfTrue: z.array(z.string().trim().min(1)).max(8),
});

export const resumeMatchResultSchema = z.object({
  matchPercentage: z.number().int().min(0).max(100),
  strongMatches: z.array(z.string().trim().min(1)).max(8),
  possibleGaps: z.array(z.string().trim().min(1)).max(8),
  usefulResumeSkills: z.array(z.string().trim().min(1)).max(12),
  recommendation: resumeMatchRecommendationSchema,
  tailoredResume: resumeMatchTailoredResumeSchema,
});

export type ResumeMatchResult = z.infer<typeof resumeMatchResultSchema>;
