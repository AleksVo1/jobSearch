import type { AtsImprovement, AtsIssue, AtsStatus } from "@/features/ats/types";
import type { HrActiveSkill, HrSeniorityLevel } from "@/features/hr-agent/hr-skills";

export interface HrAgentVacancy {
  id: string;
  title: string;
  companyName: string;
  description: string;
  source: string;
  url: string;
  publishedAt: string | null;
}

export interface HrAgentFunnel {
  considered?: number;
  total: number;
  noResponse: number;
  replied: number;
  rejected: number;
  offers: number;
  responseRate: number | null;
  recommendations: string[];
}

export type HrAgentAiError = "configuration" | "authentication" | "permission" | "quota" | "rate_limit" | "timeout" | "output_truncated" | "output_validation" | "provider_error";

export interface HrAgentContext {
  ai: {
    configured: boolean;
    model: string | null;
    providers?: Array<"openai" | "gemini">;
    primary?: "openai" | "gemini" | null;
  };
  builderResumes: { id: string; title: string }[];
  resume: {
    id: string;
    title: string;
    text: string;
    source: "uploaded" | "builder";
    updatedAt: string | null;
    atsState: "ready" | "missing" | "stale" | "failed";
    ats: {
      score: number;
      status: AtsStatus;
      checkedAt: string | null;
      mode: "saved" | "live";
      detectedSkills: string[];
      issues: AtsIssue[];
      improvements: AtsImprovement[];
    } | null;
    atsScore: number | null;
    builderDocumentId: string | null;
    linkedinUrl: string;
  } | null;
  vacancies: HrAgentVacancy[];
  applications: HrAgentFunnel;
  appliedVacancyIds: string[];
  warnings: string[];
}

export interface HrAgentInput {
  resumeId?: string;
  resumeBuilderDocumentId?: string;
  language?: "en" | "uk";
  draftLanguage?: "en" | "uk";
  linkedinUrl?: string;
  linkedinText?: string;
  selectedVacancyId?: string;
  externalVacancyText?: string;
  useAi?: boolean;
}

export interface HrAgentResult {
  resume?: { id: string; source: "uploaded" | "builder"; title: string; updatedAt: string | null };
  generatedAt: string;
  metrics: { linkedinScore: number | null; consistency: number | null; targetMatch: number | null; topMatches: number };
  audit: { section: string; current: string; suggested: string; reason: string }[];
  matches: { vacancyId: string; title: string; companyName: string; score: number | null; matchedSkills: string[]; missingSkills: string[]; reason: string }[];
  pathfinder: { roles: { title: string; entryBarrier: string; reason: string }[]; contacts: string[]; outreach: string; recommendation?: string };
  preparation: { skill: string; reason: string; href: string }[];
  tailored: { summary: string; experienceBullets: string[]; coverLetter: string; elevatorPitch: string; draftIssues?: Partial<Record<"summary" | "coverLetter" | "elevatorPitch", string>> };
  funnel: HrAgentFunnel;
  ai: { available: boolean; model: string | null; reason: string | null; errorCode?: HrAgentAiError };
  activeSkills?: HrActiveSkill[];
  detectedSeniority?: HrSeniorityLevel;
  warnings: string[];
}
