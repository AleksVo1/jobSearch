import { z } from "zod";

export const resumeBuilderAiSuggestionsSchema = z.object({
  summary: z.string().trim().min(1),
  skills: z.array(z.string().trim().min(1)).max(20),
  experienceBullets: z.array(z.string().trim().min(1)).max(12),
  finalActionPlan: z.array(z.string().trim().min(1)).max(8),
});

export type ResumeBuilderAiSuggestions = z.infer<
  typeof resumeBuilderAiSuggestionsSchema
>;
