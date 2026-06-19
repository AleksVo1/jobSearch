export type AtsStatus = "excellent" | "good" | "medium" | "high_risk";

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
