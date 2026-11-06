import { z } from "zod";

export const resumeBuilderAiSkillGroupSchema = z.enum([
  "testing",
  "tools",
  "web",
  "databases",
  "automation",
  "mobile",
  "processes",
  "other",
]);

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

export const resumeBuilderAiSkillInsightSchema = z.object({
  group: resumeBuilderAiSkillGroupSchema,
  rationale: z.array(z.string().trim().min(1)).max(4),
});

export const resumeBuilderAiExperienceSuggestionSchema = z.object({
  experienceId: z.string().trim().min(1),
  experienceLabel: z.string().trim().min(1),
  suggestedBullets: z.array(z.string().trim().min(1)).max(8),
  rationale: z.array(z.string().trim().min(1)).max(4),
});

export const resumeBuilderAiSuggestionsSchema = z.object({
  atsPriorities: z.array(z.string().trim().min(1)).max(8),
  summary: z.string().trim().min(1),
  summaryRationale: z.array(z.string().trim().min(1)).max(4),
  skills: resumeBuilderAiSkillGroupsSchema,
  skillInsights: z.array(resumeBuilderAiSkillInsightSchema).max(8),
  experience: z.array(resumeBuilderAiExperienceSuggestionSchema).max(12),
  finalActionPlan: z.array(z.string().trim().min(1)).max(8),
});

export type ResumeBuilderAiSuggestions = z.infer<
  typeof resumeBuilderAiSuggestionsSchema
>;

export const resumeBuilderBulletRewriteSchema = z.object({
  variants: z.array(z.object({
    label: z.string().trim().min(1),
    text: z.string().trim().min(1).max(500),
  })).length(3),
});

export type ResumeBuilderBulletRewrite = z.infer<typeof resumeBuilderBulletRewriteSchema>;

export function validateBulletRewriteMetrics(result: ResumeBuilderBulletRewrite, source: { bullet: string; evidence: string }) {
  const numbers = (text: string) => (text.match(/\d+(?:[.,]\d+)?(?:\s*%)?/g) ?? []).map(value => value.replace(/\s/g, "").replace(",", "."));
  const allowed = new Set(numbers(`${source.bullet}\n${source.evidence}`));
  if (result.variants.some(variant => numbers(variant.text).some(number => !allowed.has(number)))) {
    throw new Error("AI додав непідтверджену цифру або відсоток. Уточніть факти й повторіть генерацію.");
  }
  return result;
}
