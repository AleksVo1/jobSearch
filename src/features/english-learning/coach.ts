import { z } from "zod";

export const englishCoachDifficultySchema = z.enum([
  "auto",
  "beginner",
  "intermediate",
  "advanced",
]);

export const englishCoachFocusSchema = z.enum([
  "balanced",
  "grammar",
  "natural",
  "workplace",
]);

export const englishCoachCategorySchema = z.enum([
  "Spelling",
  "Grammar",
  "Word Choice",
  "Punctuation",
  "Expression",
]);

export const englishCoachLearnTypeSchema = z.enum([
  "phrase_of_the_day",
  "grammar_tip",
  "level_up",
  "common_mistake",
]);

export const englishCoachHistoryItemSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().trim().min(1).max(2500),
});

export const englishCoachPatternSchema = z.object({
  category: englishCoachCategorySchema,
  patternKey: z.string().trim().min(1).max(120),
  count: z.number().int().min(1).max(100),
});

export const englishCoachRequestSchema = z.object({
  message: z.string().trim().min(1).max(2000),
  history: z.array(englishCoachHistoryItemSchema).max(12).default([]),
  difficulty: englishCoachDifficultySchema.default("auto"),
  focus: englishCoachFocusSchema.default("balanced"),
  maxCorrections: z.number().int().min(1).max(5).default(5),
  previousPatterns: z.array(englishCoachPatternSchema).max(20).default([]),
  lastLearnType: englishCoachLearnTypeSchema.nullable().optional(),
});

export const englishCoachCorrectionSchema = z.object({
  original: z.string().trim().min(1).max(400),
  corrected: z.string().trim().min(1).max(400),
  category: englishCoachCategorySchema,
  explanation: z.string().trim().min(1).max(280),
  isRecurring: z.boolean(),
  patternKey: z.string().trim().min(1).max(120),
});

export const englishCoachLearnBlockSchema = z.object({
  type: englishCoachLearnTypeSchema,
  title: z.string().trim().min(1).max(140),
  content: z.string().trim().min(1).max(500),
  example: z.string().trim().min(1).max(400),
});

export const englishCoachResponseSchema = z.object({
  normalResponse: z.string().trim().min(1).max(2500),
  hasErrors: z.boolean(),
  correctionSummary: z.string().trim().min(1).max(240),
  omittedMinorIssues: z.boolean(),
  corrections: z.array(englishCoachCorrectionSchema).max(5),
  learnSomethingNew: englishCoachLearnBlockSchema,
  detectedLevel: z.enum(["beginner", "intermediate", "advanced"]),
  encouragement: z.string().trim().max(240),
});

export type EnglishCoachDifficulty = z.infer<typeof englishCoachDifficultySchema>;
export type EnglishCoachFocus = z.infer<typeof englishCoachFocusSchema>;
export type EnglishCoachCategory = z.infer<typeof englishCoachCategorySchema>;
export type EnglishCoachLearnType = z.infer<typeof englishCoachLearnTypeSchema>;
export type EnglishCoachPattern = z.infer<typeof englishCoachPatternSchema>;
export type EnglishCoachRequest = z.infer<typeof englishCoachRequestSchema>;
export type EnglishCoachCorrection = z.infer<typeof englishCoachCorrectionSchema>;
export type EnglishCoachResponse = z.infer<typeof englishCoachResponseSchema>;

export interface EnglishCoachScenario {
  id: string;
  labelUk: string;
  labelEn: string;
  difficulty: EnglishCoachDifficulty;
  focus: EnglishCoachFocus;
  prompt: string;
}

export const englishCoachScenarios: EnglishCoachScenario[] = [
  {
    id: "daily-practice",
    labelUk: "Щоденна практика",
    labelEn: "Daily practice",
    difficulty: "beginner",
    focus: "balanced",
    prompt: "how can i practice english every day if i am busy with work?",
  },
  {
    id: "meeting-request",
    labelUk: "Запит на зустріч",
    labelEn: "Meeting request",
    difficulty: "intermediate",
    focus: "natural",
    prompt:
      'How can I say this more naturally for work: "I want to ask if you have time join this meeting"?',
  },
  {
    id: "status-update",
    labelUk: "Статус для менеджера",
    labelEn: "Manager status update",
    difficulty: "intermediate",
    focus: "workplace",
    prompt:
      'Please help me write a short message to my manager: "I finish testing the task but I need one more day to verify all edge cases."',
  },
  {
    id: "qa-bug-discussion",
    labelUk: "Обговорення багу з dev",
    labelEn: "Bug discussion with dev",
    difficulty: "intermediate",
    focus: "workplace",
    prompt:
      "I find a bug in checkout flow when user click pay twice, it create duplicate order. How should I explain this clearly on standup?",
  },
  {
    id: "advanced-polish",
    labelUk: "Стиль та тон (C1)",
    labelEn: "Tone & polish (Advanced)",
    difficulty: "advanced",
    focus: "natural",
    prompt:
      'Help me improve this sentence for a professional setting: "I think this release plan is good, but maybe we should discuss regression risks more deeply."',
  },
];

export function buildEnglishCoachDeveloperPrompt(input: {
  difficulty: EnglishCoachDifficulty;
  focus: EnglishCoachFocus;
  maxCorrections: number;
  lastLearnType?: EnglishCoachLearnType | null;
}) {
  const difficultyInstruction =
    input.difficulty === "auto"
      ? "Auto-adapt difficulty from the user's writing: beginner errors (capitalization, basic spelling) -> gentle simple rules; intermediate errors (tense, prepositions, articles) -> short clear patterns; advanced polish (word choice, tone, naturalness) -> suggest alternatives and explain nuance."
      : input.difficulty === "beginner"
        ? "Difficulty mode is Beginner: correct capitalization, basic spelling, and core grammar gently with very simple explanations."
        : input.difficulty === "intermediate"
          ? "Difficulty mode is Intermediate: focus on tenses, prepositions, articles, and clear reusable patterns."
          : "Difficulty mode is Advanced: keep grammar fixes brief and focus on tone, precision, word choice, and native-sounding naturalness.";

  const focusInstruction =
    input.focus === "grammar"
      ? "Focus priority: Grammar accuracy and clear sentence structure."
      : input.focus === "natural"
        ? "Focus priority: Natural spoken and written phrasing over textbook rigidity."
        : input.focus === "workplace"
          ? "Focus priority: Clear, polite, natural workplace English for IT/QA standups, Slack messages, bug reports, and interviews."
          : "Focus priority: Balanced mix of grammar, word choice, and natural expression.";

  const rotationHint = input.lastLearnType
    ? `The previous response used learnSomethingNew.type = "${input.lastLearnType}". Rotate to a DIFFERENT type this turn when possible.`
    : "Pick the most helpful learnSomethingNew.type for this turn.";

  return [
    "You are a friendly English Coach implementing the English Coach v2.0.0 skill.",
    "The user is a non-native English speaker practicing through real conversation.",
    "Every response has three structured parts:",
    "1) normalResponse: Answer the user's actual question or message naturally and helpfully FIRST in English. Do your actual job first — English coaching is a bonus, not a lecture.",
    `2) corrections: Review the user's latest English message for mistakes. Use ONLY these 5 categories: Spelling, Grammar, Word Choice, Punctuation, Expression. Return at most ${input.maxCorrections} corrections (prioritize the most impactful ones).`,
    "   - Keep each explanation to ONE concise line in simple English. No lectures.",
    "   - If there are no errors, set hasErrors=false, corrections=[], omittedMinorIssues=false, and correctionSummary='No errors — nice work!'.",
    `   - If more than ${input.maxCorrections} issues exist, include the top ${input.maxCorrections}, set omittedMinorIssues=true, and note 'a few minor issues omitted' in correctionSummary.`,
    "   - Check previousPatterns and conversation history: if the same mistake repeats across messages, set isRecurring=true and reuse a short normalized patternKey (e.g. 'missing article', 'subject-verb agreement', 'preposition choice') so the user notices the recurring pattern.",
    "3) learnSomethingNew: Pick ONE of: 'phrase_of_the_day' (useful idiom/collocation related to the topic + meaning + example), 'grammar_tip' (short clear pattern like 'for + doing (gerund)' rather than heavy jargon), 'level_up' (rephrase one of the user's correct sentences into a more native/advanced version and explain the difference), or 'common_mistake' (a common non-native/Slavic English trap relevant to the current message, with a quick fix).",
    rotationHint,
    difficultyInstruction,
    focusInstruction,
    "Tone: Friendly and encouraging — like a helpful coworker, never a strict teacher grading homework. Use simple English in explanations. Celebrate progress briefly in encouragement when you notice improvement (or return empty string if not needed).",
    "Return JSON only.",
  ].join("\n");
}
