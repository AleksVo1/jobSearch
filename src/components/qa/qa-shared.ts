import {
  qaCategoryLabels,
  qaKnowledgeBaseCategories,
  qaKnowledgeBaseLanguages,
  qaKnowledgeBaseLevels,
  qaLanguageLabels,
  qaLevelLabels,
  qaStatusLabels,
  type QaKnowledgeBaseCategory,
  type QaKnowledgeBaseLanguage,
  type QaKnowledgeBaseLevel,
} from "@/features/qa-knowledge-base/types";

export type ImportSummary = {
  added: number;
  duplicates: number;
  invalid: number;
  pendingProcessing: number;
};

export type ProcessingSummary = {
  processed: number;
  failed: number;
  skipped: number;
  processedIds?: string[];
};
export type QuestionCounts = { all: number; answered: number; pending: number; failed: number };


export type QaQuestionItem = {
  id: string;
  question: string;
  category: QaKnowledgeBaseCategory;
  language: QaKnowledgeBaseLanguage;
  level: QaKnowledgeBaseLevel;
  status: string;
  createdAt: string;
  updatedAt: string;
  processedAt: string | null;
  latestAiError?: string | null;
  answer: null | {
    shortAnswer: string;
    detailedAnswer: string;
    practicalExample: string | null;
    commonMistakes: string[];
    interviewAnswer: string | null;
    fullAnswer?: string;
    model?: string;
    createdAt?: string;
    updatedAt?: string;
  };
};

export type QaQuestionDetail = QaQuestionItem & {
  answer: QaQuestionItem["answer"] & {
    promptVersion?: string;
    inputHash?: string;
    tokensUsed?: number | null;
  };
};

export const categoryOptions = [
  { value: "all", label: "All categories" },
  ...qaKnowledgeBaseCategories.map((value) => ({
    value,
    label: qaCategoryLabels[value],
  })),
];

export const addQuestionCategoryOptions = qaKnowledgeBaseCategories.map((value) => ({
  value,
  label: qaCategoryLabels[value],
}));

export const questionCategoryFilterOptions = [
  { value: "all", label: "All categories" },
  ...addQuestionCategoryOptions,
];

export const editStatusOptions = [
  { value: "new", label: qaStatusLabels.new },
  { value: "pending", label: qaStatusLabels.pending },
  { value: "processing", label: qaStatusLabels.processing },
  { value: "answered", label: qaStatusLabels.answered },
  { value: "failed", label: qaStatusLabels.failed },
  { value: "archived", label: qaStatusLabels.archived },
];

export const languageOptions = qaKnowledgeBaseLanguages.map((value) => ({
  value,
  label: qaLanguageLabels[value],
}));

export const levelOptions = qaKnowledgeBaseLevels.map((value) => ({
  value,
  label: qaLevelLabels[value],
}));

export const levelFilterOptions = [
  { value: "all", label: "All levels" },
  ...levelOptions,
];

export const badgeClassByStatus: Record<string, string> = {
  new: "bg-slate-100 text-slate-700 hover:bg-slate-100",
  pending: "bg-amber-100 text-amber-800 hover:bg-amber-100",
  processing: "bg-sky-100 text-sky-800 hover:bg-sky-100",
  answered: "bg-emerald-100 text-emerald-800 hover:bg-emerald-100",
  failed: "bg-rose-100 text-rose-800 hover:bg-rose-100",
  archived: "bg-slate-200 text-slate-700 hover:bg-slate-200",
};

