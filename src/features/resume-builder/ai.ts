import { z } from "zod";

export const resumeBuilderAiSkillGroupsSchema = z.object({
  testing: z.array(z.string().trim().min(1)).max(12),
  tools: z.array(z.string().trim().min(1)).max(12),
  web: z.array(z.string().trim().min(1)).max(12),
  databases: z.array(z.string().trim().min(1)).max(12),
  automation: z.array(z.string().trim().min(1)).max(12),
  mobile: z.array(z.string().trim().min(1)).max(12),
  processes: z.array(z.string().trim().min(1)).max(12),
  other: z.array(z.string().trim().min(1)).max(12),
});

export const resumeBuilderAiExperienceSuggestionSchema = z.object({
  experienceId: z.string().trim().min(1),
  experienceLabel: z.string().trim().min(1),
  suggestedBullets: z.array(z.string().trim().min(1)).max(8),
});

export const resumeBuilderAiSuggestionsSchema = z.object({
  summary: z.string().trim().min(1),
  skills: resumeBuilderAiSkillGroupsSchema,
  experience: z.array(resumeBuilderAiExperienceSuggestionSchema).max(12),
  finalActionPlan: z.array(z.string().trim().min(1)).max(8),
});

export type ResumeBuilderAiSuggestions = z.infer<
  typeof resumeBuilderAiSuggestionsSchema
>;
