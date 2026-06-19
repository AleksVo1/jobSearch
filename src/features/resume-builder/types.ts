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
}

export interface ResumeBuilderSkills {
  testing: string[];
  tools: string[];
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
  url: string;
}

export interface ResumeBuilderProjectItem {
  id: string;
  name: string;
  role: string;
  description: string;
  technologies: string[];
  url: string;
}

export interface ResumeBuilderData {
  personalInfo: ResumeBuilderPersonalInfo;
  summary: string;
  skills: ResumeBuilderSkills;
  workExperience: ResumeBuilderExperienceItem[];
  education: ResumeBuilderEducationItem[];
  languages: ResumeBuilderLanguageItem[];
  certifications: ResumeBuilderCertificationItem[];
  projects: ResumeBuilderProjectItem[];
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
  },
  summary: "",
  skills: {
    testing: [],
    tools: [],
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
