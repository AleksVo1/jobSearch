export const qaKnowledgeBaseCategories = [
  "manual_qa",
  "api_testing",
  "web_testing",
  "mobile_testing",
  "documentation",
  "sql",
  "http_rest",
  "security_basics",
  "performance_basics",
  "automation_basics",
  "interview",
  "general",
] as const;

export const qaKnowledgeBaseLanguages = ["uk", "en", "auto"] as const;
export const qaKnowledgeBaseLevels = ["junior", "middle", "senior"] as const;

export const qaKnowledgeBaseStatuses = [
  "new",
  "pending",
  "processing",
  "answered",
  "failed",
  "archived",
] as const;

export type QaKnowledgeBaseCategory =
  (typeof qaKnowledgeBaseCategories)[number];
export type QaKnowledgeBaseLanguage =
  (typeof qaKnowledgeBaseLanguages)[number];
export type QaKnowledgeBaseLevel = (typeof qaKnowledgeBaseLevels)[number];
export type QaKnowledgeBaseStatus = (typeof qaKnowledgeBaseStatuses)[number];

export const qaCategoryLabels: Record<QaKnowledgeBaseCategory, string> = {
  manual_qa: "Manual QA",
  api_testing: "API Testing",
  web_testing: "Web Testing",
  mobile_testing: "Mobile Testing",
  documentation: "Documentation",
  sql: "SQL",
  http_rest: "HTTP / REST",
  security_basics: "Security Basics",
  performance_basics: "Performance Basics",
  automation_basics: "Automation Basics",
  interview: "Interview",
  general: "General",
};

export const qaStatusLabels: Record<QaKnowledgeBaseStatus, string> = {
  new: "New",
  pending: "Pending",
  processing: "Processing",
  answered: "Answered",
  failed: "Failed",
  archived: "Archived",
};

export const qaLanguageLabels: Record<QaKnowledgeBaseLanguage, string> = {
  uk: "Ukrainian",
  en: "English",
  auto: "Auto",
};

export const qaLevelLabels: Record<QaKnowledgeBaseLevel, string> = {
  junior: "Junior",
  middle: "Middle",
  senior: "Senior",
};
