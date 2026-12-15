import { z } from "zod";

export const hrRoleFamilies = [
  "backend",
  "frontend",
  "fullstack",
  "mobile",
  "qa_manual",
  "qa_automation",
  "devops",
  "data_ai",
  "product",
  "business_analysis",
  "design",
  "security",
  "other",
] as const;
export type HrRoleFamily = typeof hrRoleFamilies[number];

export const hrSeniorityLevels = ["junior", "middle", "senior", "lead_staff"] as const;
export type HrTargetSeniority = typeof hrSeniorityLevels[number];

export const hrEnglishLevels = ["A2", "B1", "B2", "C1", "C2"] as const;
export type HrEnglishLevel = typeof hrEnglishLevels[number];

export const hrWorkFormats = ["remote", "hybrid", "office", "any"] as const;
export type HrWorkFormat = typeof hrWorkFormats[number];

export const applicationChannels = ["job_board", "direct_outreach", "referral", "inbound"] as const;
export type ApplicationChannel = typeof applicationChannels[number];

export const employmentModels = ["fop_3", "diia_city", "b2b_eu", "employment"] as const;
export type EmploymentModel = typeof employmentModels[number];

// Stage 1: Career Profile & Onboarding
export const hrCareerProfileInputSchema = z.object({
  targetRole: z.string().trim().max(160).default(""),
  roleFamily: z.enum(hrRoleFamilies).default("fullstack"),
  targetSeniority: z.enum(hrSeniorityLevels).default("middle"),
  targetSalaryMin: z.number().int().min(0).max(500_000).nullable().optional(),
  targetSalaryMax: z.number().int().min(0).max(500_000).nullable().optional(),
  salaryCurrency: z.enum(["USD", "EUR", "UAH"]).default("USD"),
  englishLevel: z.enum(hrEnglishLevels).default("B2"),
  workFormat: z.enum(hrWorkFormats).default("remote"),
  valueProposition: z.string().trim().max(2000).default(""),
  linkedinChecklistState: z.record(z.string(), z.boolean()).optional(),
});

export type HrCareerProfileInput = z.infer<typeof hrCareerProfileInputSchema>;

export interface HrCareerProfile extends HrCareerProfileInput {
  id: string;
  skillsGapSnapshot: HrSkillsGapReport | null;
  linkedinChecklistState: Record<string, boolean>;
  updatedAt: string;
}

export const hrSkillsGapOutputSchema = z.object({
  valueProposition: z.string(),
  positioningPitch: z.string(),
  strengths: z.array(z.object({
    skill: z.string(),
    evidence: z.string(),
  })).max(8),
  gaps: z.array(z.object({
    skill: z.string(),
    importance: z.enum(["critical", "high", "nice_to_have"]),
    whyItMatters: z.string(),
    actionStep: z.string(),
  })).max(10),
  channelStrategy: z.array(z.object({
    channel: z.string(),
    sharePercent: z.number().int().min(5).max(100),
    tactics: z.string(),
  })).max(5),
  actionPlan2Weeks: z.array(z.string()).max(6),
});

export type HrSkillsGapAiResult = z.infer<typeof hrSkillsGapOutputSchema>;

export interface HrSalaryBenchmark {
  roleFamily: HrRoleFamily;
  seniority: HrTargetSeniority;
  currency: "USD";
  p25: number;
  median: number;
  p75: number;
  englishAdjustedMedian: number;
  englishFactor: number;
  sourceNote: string;
  liveSampleCount: number;
  liveMedian: number | null;
  liveMin: number | null;
  liveMax: number | null;
}

export interface HrSkillsGapReport extends HrSkillsGapAiResult {
  generatedAt: string;
  provider: "openai" | "gemini";
  model: string;
  salaryBenchmark: HrSalaryBenchmark;
}

// Stage 2: Compatibility Score (Knockout + Semantic Evidence)
export const hrCompatibilityOutputSchema = z.object({
  overallScore: z.number().int().min(0).max(100),
  verdict: z.enum(["strong_match", "good_match", "stretch", "low_match"]),
  summary: z.string(),
  knockouts: z.array(z.object({
    requirement: z.string(),
    status: z.enum(["met", "unclear", "gap"]),
    note: z.string(),
  })).max(6),
  matchedKeywords: z.array(z.object({
    keyword: z.string(),
    evidenceLevel: z.enum(["proven_in_action", "listed_in_skills"]),
    resumeQuote: z.string(),
  })).max(15),
  missingKeywords: z.array(z.object({
    keyword: z.string(),
    priority: z.enum(["must_have", "preferred"]),
    whyImportant: z.string(),
    howToAddress: z.string(),
  })).max(12),
  atsReadabilityTips: z.array(z.string()).max(5),
});

export type HrCompatibilityScore = z.infer<typeof hrCompatibilityOutputSchema> & {
  generatedAt: string;
  provider: "openai" | "gemini";
  model: string;
};

// Stage 2: Bullet Point Rewriter (XYZ / STAR)
export const hrBulletRewriteOutputSchema = z.object({
  items: z.array(z.object({
    original: z.string(),
    rewritten: z.string(),
    framework: z.enum(["XYZ", "STAR"]),
    whyStronger: z.string(),
    metricQuestion: z.string(),
  })).min(1).max(6),
});

export type HrBulletRewriteResult = z.infer<typeof hrBulletRewriteOutputSchema> & {
  provider: "openai" | "gemini";
  model: string;
};

// Stage 2 & 3: Adaptive Cover Letter & Communication Scripts
export const hrMessageScenarios = [
  "cover_letter",
  "recruiter_first_touch",
  "hiring_manager_direct",
  "referral_request",
  "follow_up_5_days",
  "post_interview_follow_up",
  "rejection_feedback",
] as const;
export type HrMessageScenario = typeof hrMessageScenarios[number];

export const hrMessageTones = ["formal", "startup", "short_linkedin"] as const;
export type HrMessageTone = typeof hrMessageTones[number];

export const hrAdaptiveMessageOutputSchema = z.object({
  subject: z.string(),
  body: z.string(),
  keyHooksUsed: z.array(z.string()).max(4),
  personalizationTip: z.string(),
});

export type HrAdaptiveMessageResult = z.infer<typeof hrAdaptiveMessageOutputSchema> & {
  scenario: HrMessageScenario;
  tone: HrMessageTone;
  provider: "openai" | "gemini";
  model: string;
};

// Stage 3: LinkedIn Audit & Optimization
export const hrLinkedinAuditOutputSchema = z.object({
  overallScore: z.number().int().min(0).max(100),
  headlineVariants: z.array(z.object({
    style: z.string(),
    text: z.string(),
  })).min(2).max(3),
  aboutVariants: z.array(z.object({
    style: z.string(),
    text: z.string(),
  })).min(1).max(2),
  topSkillsToPin: z.array(z.string()).max(10),
  sectionAudits: z.array(z.object({
    section: z.enum(["Headline", "About", "Experience", "Skills", "OpenToWork"]),
    status: z.enum(["strong", "needs_work", "missing"]),
    recommendation: z.string(),
  })).max(6),
  consistencyNote: z.string(),
});

export type HrLinkedinAuditResult = z.infer<typeof hrLinkedinAuditOutputSchema> & {
  provider: "openai" | "gemini";
  model: string;
};

// Stage 5: Interview Prep Sheet
export const hrInterviewPrepSheetOutputSchema = z.object({
  pitch90Seconds: z.string(),
  companyBrief: z.object({
    productAndModel: z.string(),
    likelyTeamFocus: z.string(),
    thingsToResearch: z.array(z.string()).max(4),
  }),
  topQuestions: z.array(z.object({
    question: z.string(),
    category: z.enum(["hr_screening", "behavioral_star", "technical", "role_specific"]),
    whatInterviewerTests: z.string(),
    answerAngle: z.string(),
    matchedCaseTitle: z.string().nullable(),
  })).min(5).max(10),
  resumeRedFlags: z.array(z.object({
    flag: z.string(),
    likelyQuestion: z.string(),
    howToAnswer: z.string(),
  })).max(5),
  questionsToAsk: z.array(z.object({
    question: z.string(),
    whySmart: z.string(),
  })).min(3).max(5),
});

export type HrInterviewPrepSheet = z.infer<typeof hrInterviewPrepSheetOutputSchema> & {
  generatedAt: string;
  provider: "openai" | "gemini";
  model: string;
};

// Stage 5: Text AI Mock Interviewer (STAR Rubric)
export const hrMockInterviewTypes = ["hr_screening", "behavioral_star", "technical"] as const;
export type HrMockInterviewType = typeof hrMockInterviewTypes[number];

export interface HrMockTurnEvaluation {
  situationScore: number; // 1-5
  actionScore: number; // 1-5
  resultScore: number; // 1-5
  clarityScore: number; // 1-5
  noFluffScore: number; // 1-5
  strengths: string[];
  improvements: string[];
  strongerVersion: string;
}

export interface HrMockTurn {
  index: number;
  question: string;
  category: string;
  answer: string | null;
  inputMode: "text" | "voice";
  evaluation: HrMockTurnEvaluation | null;
  followUpQuestion: string | null;
  answeredAt: string | null;
}

export interface HrMockSummary {
  overallScore: number; // 0-100
  readinessVerdict: string;
  topStrengths: string[];
  priorityFixes: string[];
}

export interface HrMockInterviewSession {
  id: string;
  vacancyId: string | null;
  roleTitle: string;
  interviewType: HrMockInterviewType;
  language: "uk" | "en";
  status: "in_progress" | "completed";
  turns: HrMockTurn[];
  overallScore: number | null;
  summaryFeedback: HrMockSummary | null;
  createdAt: string;
  updatedAt: string;
}

// Stage 6: Offers & Negotiation
export const hrJobOfferInputSchema = z.object({
  applicationId: z.string().uuid().nullable().optional(),
  companyName: z.string().trim().min(1).max(160),
  roleTitle: z.string().trim().min(1).max(160),
  baseSalary: z.number().int().min(100).max(1_000_000),
  currency: z.enum(["USD", "EUR", "UAH"]).default("USD"),
  period: z.enum(["monthly", "annual"]).default("monthly"),
  employmentModel: z.enum(employmentModels).default("fop_3"),
  bonusAnnual: z.number().int().min(0).max(500_000).default(0),
  equityAnnual: z.number().int().min(0).max(1_000_000).default(0),
  ptoDays: z.number().int().min(0).max(60).default(20),
  workFormat: z.enum(hrWorkFormats).default("remote"),
  benefitsNotes: z.string().trim().max(1500).default(""),
  priorityScores: z.object({
    compensation: z.number().int().min(1).max(10).default(7),
    growth: z.number().int().min(1).max(10).default(7),
    flexibility: z.number().int().min(1).max(10).default(7),
    product: z.number().int().min(1).max(10).default(7),
    stability: z.number().int().min(1).max(10).default(7),
  }).optional(),
});

export type HrJobOfferInput = z.infer<typeof hrJobOfferInputSchema>;

export interface HrJobOffer extends HrJobOfferInput {
  id: string;
  createdAt: string;
  updatedAt: string;
}

export const hrOfferNegotiationOutputSchema = z.object({
  assessment: z.string(),
  leveragePoints: z.array(z.string()).max(5),
  counterOfferEmail: z.string(),
  verbalTalkingPoints: z.array(z.string()).max(5),
  rejectionFeedbackEmail: z.string(),
});

export type HrOfferNegotiationResult = z.infer<typeof hrOfferNegotiationOutputSchema> & {
  provider: "openai" | "gemini";
  model: string;
};
