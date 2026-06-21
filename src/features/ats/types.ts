export type AtsStatus = "excellent" | "good" | "medium" | "high_risk";
export type AtsCategoryId =
  | "parseability"
  | "contact"
  | "structure"
  | "content"
  | "impact"
  | "optimization";
export type AtsCheckStatus = "pass" | "warning" | "fail";

export interface AtsIssue {
  code: string;
  severity: "low" | "medium" | "high" | "critical";
  title: string;
  description: string;
  impact: string;
}

export interface AtsImprovement {
  issueCode: string;
  title: string;
  howToFix: string;
  example: string | null;
}

export interface AtsParsedDataPreview {
  emailFound: boolean;
  phoneFound: boolean;
  linksFound: boolean;
  summaryFound: boolean;
  skillsFound: boolean;
  experienceFound: boolean;
  educationFound: boolean;
  analysis?: AtsAnalysis;
}

export interface AtsCheckItem {
  id: string;
  category: AtsCategoryId;
  label: string;
  status: AtsCheckStatus;
  message: string;
  recommendation: string | null;
}

export interface AtsCategoryScore {
  id: AtsCategoryId;
  label: string;
  score: number;
  weight: number;
  passedChecks: number;
  totalChecks: number;
}

export interface AtsMetrics {
  wordCount: number;
  estimatedPages: number;
  bulletCount: number;
  quantifiedBulletCount: number;
  actionVerbBulletCount: number;
  detectedKeywordCount: number;
}

export interface AtsAnalysis {
  version: string;
  checks: AtsCheckItem[];
  categories: AtsCategoryScore[];
  metrics: AtsMetrics;
}

export interface AtsCheckResult {
  id: string | null;
  resumeId: string;
  score: number;
  status: AtsStatus;
  summary: string;
  goodPoints: string[];
  issues: AtsIssue[];
  improvements: AtsImprovement[];
  detectedSkills: string[];
  missingRecommendedSkills: string[];
  extractedTextPreview: string | null;
  parsedDataPreview: AtsParsedDataPreview;
  analysis: AtsAnalysis;
  inputHash: string;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface AtsAiImprovementResult {
  improvedSummary: string;
  improvedSkillsBlock: string;
  improvedExperienceBullets: string[];
  keywordsToAddIfTrue: string[];
  shouldNotAdd: string[];
  finalActionPlan: string[];
}
