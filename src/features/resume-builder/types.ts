export const resumeBuilderDocumentStatuses = [
  "draft",
  "active",
  "archived",
] as const;

export type ResumeBuilderDocumentStatus =
  (typeof resumeBuilderDocumentStatuses)[number];

export const resumeBuilderVersionSources = [
  "manual",
  "imported_pdf",
  "ai_improved",
  "tailored_to_vacancy",
] as const;

export type ResumeBuilderVersionSource =
  (typeof resumeBuilderVersionSources)[number];

export const resumeBuilderImportStatuses = [
  "uploaded",
  "text_extracted",
  "parsed",
  "applied",
  "failed",
] as const;

export type ResumeBuilderImportStatus =
  (typeof resumeBuilderImportStatuses)[number];

export const resumeBuilderExportFormats = ["pdf"] as const;

export type ResumeBuilderExportFormat =
  (typeof resumeBuilderExportFormats)[number];

export const resumeBuilderDensities = ["comfortable", "compact"] as const;

export type ResumeBuilderDensity = (typeof resumeBuilderDensities)[number];

export const resumeBuilderTemplateIds = [
  "ats-classic",
  "modern-two-column",
] as const;

export type ResumeBuilderTemplateId = (typeof resumeBuilderTemplateIds)[number];

export interface ResumeBuilderPersonalInfo {
  firstName: string;
  lastName: string;
  jobTitle: string;
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  github: string;
  portfolio: string;
  photoUrl: string;
}

export interface ResumeBuilderSkills {
  testing: string[];
  tools: string[];
  web: string[];
  databases: string[];
  automation: string[];
  mobile: string[];
  processes: string[];
  other: string[];
}

export interface ResumeBuilderExperienceItem {
  id: string;
  company: string;
  position: string;
  location: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  bullets: string[];
  technologies: string[];
}

export interface ResumeBuilderEducationItem {
  id: string;
  institution: string;
  degree: string;
  fieldOfStudy: string;
  startYear: string;
  endYear: string;
  location: string;
}

export interface ResumeBuilderLanguageItem {
  id: string;
  language: string;
  level: string;
}

export interface ResumeBuilderCertificationItem {
  id: string;
  name: string;
  issuer: string;
  date: string;
  credentialUrl: string;
}

export interface ResumeBuilderProjectItem {
  id: string;
  name: string;
  role: string;
  description: string;
  technologies: string[];
  url: string;
}

export interface ResumeBuilderLayoutSettings {
  density: ResumeBuilderDensity;
  showPhotoInPdf: boolean;
}

export interface ResumeBuilderData {
  personalInfo: ResumeBuilderPersonalInfo;
  layout: ResumeBuilderLayoutSettings;
  summary: string;
  skills: ResumeBuilderSkills;
  workExperience: ResumeBuilderExperienceItem[];
  education: ResumeBuilderEducationItem[];
  languages: ResumeBuilderLanguageItem[];
  certifications: ResumeBuilderCertificationItem[];
  projects: ResumeBuilderProjectItem[];
}

export interface ResumeBuilderDocumentSummary {
  id: string;
  ownerKey: string;
  title: string;
  targetRole: string | null;
  status: ResumeBuilderDocumentStatus;
  templateId: string;
  atsScore: number | null;
  activeVersionId: string | null;
  lastAtsCheckId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ResumeBuilderVersionRecord {
  id: string;
  documentId: string;
  ownerKey: string;
  versionName: string;
  data: ResumeBuilderData;
  source: ResumeBuilderVersionSource;
  vacancyId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ResumeBuilderDocumentRecord {
  document: ResumeBuilderDocumentSummary;
  activeVersion: ResumeBuilderVersionRecord | null;
}

export const emptyResumeBuilderData: ResumeBuilderData = {
  personalInfo: {
    firstName: "",
    lastName: "",
    jobTitle: "",
    email: "",
    phone: "",
    location: "",
    linkedin: "",
    github: "",
    portfolio: "",
    photoUrl: "",
  },
  layout: {
    density: "comfortable",
    showPhotoInPdf: false,
  },
  summary: "",
  skills: {
    testing: [],
    tools: [],
    web: [],
    databases: [],
    automation: [],
    mobile: [],
    processes: [],
    other: [],
  },
  workExperience: [],
  education: [],
  languages: [],
  certifications: [],
  projects: [],
};
