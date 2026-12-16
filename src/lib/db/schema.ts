import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const vacancySourceEnum = pgEnum("vacancy_source", [
  // Keep historical values readable for existing application records.
  "jooble",
  "arbeitnow",
  "dou",
  "greenhouse",
  "djinni",
  "robota",
  "linkedin",
  "manual",
]);

export const qaTypeEnum = pgEnum("qa_type", [
  "manual",
  "automation",
  "mixed",
  "unknown",
]);

export const experienceLevelEnum = pgEnum("experience_level", [
  "trainee",
  "junior",
  "middle",
  "senior",
  "lead",
  "unknown",
]);

export const workFormatEnum = pgEnum("work_format", [
  "remote",
  "hybrid",
  "office",
  "unknown",
]);

export const parserRunStatusEnum = pgEnum("parser_run_status", [
  "running",
  "success",
  "partial",
  "failed",
]);

export const resumeFileTypeEnum = pgEnum("resume_file_type", [
  "pdf",
  "docx",
  "txt",
]);

export const aiOutputTypeEnum = pgEnum("ai_output_type", [
  "vacancy_summary",
  "resume_match",
  "cover_letter",
  "resume_ats_improvements",
]);

export const atsCheckStatusEnum = pgEnum("ats_check_status", [
  "excellent",
  "good",
  "medium",
  "high_risk",
]);

export const aiOutputStatusEnum = pgEnum("ai_output_status", [
  "ready",
  "error",
]);

export const coverLetterStatusEnum = pgEnum("cover_letter_status", [
  "draft",
  "saved",
  "copied",
]);

export const applicationResponseStatusEnum = pgEnum(
  "application_response_status",
  [
    "no_response",
    "recruiter_replied",
    "screening",
    "interview_scheduled",
    "test_task",
    "offer",
    "rejected",
    "withdrawn",
  ]
);

export const resumeBuilderDocumentStatusEnum = pgEnum(
  "resume_builder_document_status",
  ["draft", "active", "archived"]
);

export const resumeBuilderVersionSourceEnum = pgEnum(
  "resume_builder_version_source",
  ["manual", "imported_pdf", "ai_improved", "tailored_to_vacancy"]
);

export const resumeBuilderImportStatusEnum = pgEnum(
  "resume_builder_import_status",
  ["uploaded", "text_extracted", "parsed", "applied", "failed"]
);

export const resumeBuilderExportFormatEnum = pgEnum(
  "resume_builder_export_format",
  ["pdf"]
);

export const qaKnowledgeBaseCategoryEnum = pgEnum("qa_knowledge_base_category", [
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
]);

export const qaKnowledgeBaseLanguageEnum = pgEnum("qa_knowledge_base_language", [
  "uk",
  "en",
  "auto",
]);

export const qaKnowledgeBaseLevelEnum = pgEnum("qa_knowledge_base_level", [
  "junior",
  "middle",
  "senior",
]);

export const qaKnowledgeBaseQuestionStatusEnum = pgEnum(
  "qa_knowledge_base_question_status",
  ["new", "pending", "processing", "answered", "failed", "archived"]
);

export const qaKnowledgeBaseAiRunStatusEnum = pgEnum(
  "qa_knowledge_base_ai_run_status",
  ["started", "success", "failed"]
);

export const englishCefrLevelEnum = pgEnum("english_cefr_level", [
  "a2",
  "b1",
  "b1_plus",
  "b2",
  "c1",
]);

export const englishProgressStatusEnum = pgEnum("english_progress_status", [
  "not_started",
  "in_progress",
  "completed",
]);

export const englishMistakeSourceEnum = pgEnum("english_mistake_source", [
  "grammar_exercise",
  "speaking_session",
]);

export const englishMistakeStatusEnum = pgEnum("english_mistake_status", [
  "active",
  "mastered",
]);

export const companyLeadStatusEnum = pgEnum("company_lead_status", [
  "new",
  "contacted",
  "replied",
  "not_interested",
]);

export const vacancies = pgTable(
  "vacancies",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    source: vacancySourceEnum("source").notNull(),
    externalId: text("external_id").notNull(),
    title: text("title").notNull(),
    companyName: text("company_name").notNull(),
    description: text("description").notNull(),
    vacancyUrl: text("vacancy_url").notNull(),
    originalSourceUrl: text("original_source_url"),
    locationRaw: text("location_raw"),
    locationNormalized: text("location_normalized"),
    salaryMin: numeric("salary_min", { precision: 12, scale: 2 }),
    salaryMax: numeric("salary_max", { precision: 12, scale: 2 }),
    salaryCurrency: text("salary_currency"),
    employmentType: text("employment_type"),
    itDomain: text("it_domain").notNull().default("non_tech_it"),
    subSpecialization: text("sub_specialization"),
    qaType: qaTypeEnum("qa_type").notNull().default("unknown"),
    experienceLevel: experienceLevelEnum("experience_level")
      .notNull()
      .default("unknown"),
    workFormat: workFormatEnum("work_format").notNull().default("unknown"),
    technologies: text("technologies").array().notNull().default([]),
    relevanceScore: integer("relevance_score").notNull().default(0),
    isRelevant: boolean("is_relevant").notNull().default(true),
    contentHash: text("content_hash").notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    discoveredAt: timestamp("discovered_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    sourcePayload: jsonb("source_payload"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("vacancies_content_hash_uq").on(table.contentHash),
    uniqueIndex("vacancies_source_external_uq").on(table.source, table.externalId),
    index("vacancies_published_at_idx").on(table.publishedAt),
    index("vacancies_source_idx").on(table.source),
    index("vacancies_filters_idx").on(
      table.qaType,
      table.experienceLevel,
      table.workFormat
    ),
    index("vacancies_domain_filters_idx").on(
      table.itDomain,
      table.experienceLevel,
      table.workFormat
    ),
  ]
);

export const userSearchPreferences = pgTable("user_search_preferences", {
  ownerKey: text("owner_key").primaryKey(),
  selectedDomains: text("selected_domains").array().notNull().default(["qa"]),
  selectedStacks: text("selected_stacks").array().notNull().default([]),
  customKeywords: text("custom_keywords").array().notNull().default([]),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const userVacancies = pgTable("user_vacancies", {
  ownerKey: text("owner_key").notNull(),
  vacancyId: uuid("vacancy_id").notNull().references(() => vacancies.id, { onDelete: "cascade" }),
}, (table) => [
  primaryKey({ columns: [table.ownerKey, table.vacancyId] }),
  index("user_vacancies_vacancy_idx").on(table.vacancyId),
]);

export const userVacancySources = pgTable("user_vacancy_sources", {
  ownerKey: text("owner_key").notNull(),
  source: vacancySourceEnum("source").notNull(),
}, (table) => [
  primaryKey({ columns: [table.source, table.ownerKey] }),
]);

export const vacancySourceLinks = pgTable(
  "vacancy_source_links",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    vacancyId: uuid("vacancy_id")
      .notNull()
      .references(() => vacancies.id, { onDelete: "cascade" }),
    source: vacancySourceEnum("source").notNull(),
    externalId: text("external_id").notNull(),
    sourceUrl: text("source_url").notNull(),
    originalSourceUrl: text("original_source_url"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("vacancy_source_links_source_external_uq").on(
      table.source,
      table.externalId
    ),
    uniqueIndex("vacancy_source_links_vacancy_source_url_uq").on(
      table.vacancyId,
      table.sourceUrl
    ),
  ]
);

export const parserRuns = pgTable(
  "parser_runs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    source: vacancySourceEnum("source").notNull(),
    status: parserRunStatusEnum("status").notNull().default("running"),
    triggerType: text("trigger_type").notNull().default("cron"),
    startedAt: timestamp("started_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    fetchedCount: integer("fetched_count").notNull().default(0),
    acceptedCount: integer("accepted_count").notNull().default(0),
    createdCount: integer("created_count").notNull().default(0),
    updatedCount: integer("updated_count").notNull().default(0),
    duplicateCount: integer("duplicate_count").notNull().default(0),
    errorCount: integer("error_count").notNull().default(0),
    durationMs: integer("duration_ms"),
    details: jsonb("details"),
  },
  (table) => [
    index("parser_runs_source_started_at_idx").on(table.source, table.startedAt),
    index("parser_runs_status_idx").on(table.status),
  ]
);

export const parserErrors = pgTable(
  "parser_errors",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    parserRunId: uuid("parser_run_id").references(() => parserRuns.id, {
      onDelete: "set null",
    }),
    source: vacancySourceEnum("source").notNull(),
    code: text("code"),
    message: text("message").notNull(),
    details: jsonb("details"),
    retryable: boolean("retryable").notNull().default(false),
    occurredAt: timestamp("occurred_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("parser_errors_source_occurred_at_idx").on(table.source, table.occurredAt),
    index("parser_errors_parser_run_idx").on(table.parserRunId),
  ]
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerKey: text("owner_key").notNull().default("default"),
    vacancyId: uuid("vacancy_id")
      .notNull()
      .references(() => vacancies.id, { onDelete: "cascade" }),
    type: text("type").notNull().default("new_relevant_vacancy"),
    title: text("title").notNull(),
    message: text("message").notNull(),
    vacancyUrl: text("vacancy_url").notNull(),
    isRead: boolean("is_read").notNull().default(false),
    isHidden: boolean("is_hidden").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    readAt: timestamp("read_at", { withTimezone: true }),
    hiddenAt: timestamp("hidden_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("notifications_owner_vacancy_type_uq").on(
      table.ownerKey,
      table.vacancyId,
      table.type
    ),
    index("notifications_owner_created_at_idx").on(table.ownerKey, table.createdAt),
  ]
);

export const savedVacancies = pgTable(
  "saved_vacancies",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerKey: text("owner_key").notNull().default("default"),
    vacancyId: uuid("vacancy_id")
      .notNull()
      .references(() => vacancies.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("saved_vacancies_owner_vacancy_uq").on(
      table.ownerKey,
      table.vacancyId
    ),
  ]
);

export const applications = pgTable(
  "applications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerKey: text("owner_key").notNull().default("default"),
    vacancyId: uuid("vacancy_id")
      .notNull()
      .references(() => vacancies.id, { onDelete: "cascade" }),
    applicationDate: timestamp("application_date", { withTimezone: true })
      .notNull()
      .defaultNow(),
    responseStatus: applicationResponseStatusEnum("response_status")
      .notNull()
      .default("no_response"),
    responseDate: timestamp("response_date", { withTimezone: true }),
    notes: text("notes"),
    channel: text("channel").notNull().default("job_board"),
    nextFollowUpAt: timestamp("next_follow_up_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("applications_owner_vacancy_uq").on(
      table.ownerKey,
      table.vacancyId
    ),
    index("applications_owner_application_date_idx").on(
      table.ownerKey,
      table.applicationDate
    ),
    index("applications_owner_status_idx").on(table.ownerKey, table.responseStatus),
  ]
);

export const hiddenVacancies = pgTable(
  "hidden_vacancies",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerKey: text("owner_key").notNull().default("default"),
    vacancyId: uuid("vacancy_id")
      .notNull()
      .references(() => vacancies.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("hidden_vacancies_owner_vacancy_uq").on(
      table.ownerKey,
      table.vacancyId
    ),
  ]
);

export const sourceConnectors = pgTable(
  "source_connectors",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    source: vacancySourceEnum("source").notNull(),
    name: text("name").notNull(),
    isEnabled: boolean("is_enabled").notNull().default(true),
    config: jsonb("config"),
    lastRunAt: timestamp("last_run_at", { withTimezone: true }),
    lastSuccessAt: timestamp("last_success_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [uniqueIndex("source_connectors_source_uq").on(table.source)]
);

export const resumes = pgTable(
  "resumes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerKey: text("owner_key").notNull().default("default"),
    fileName: text("file_name").notNull(),
    fileType: resumeFileTypeEnum("file_type").notNull(),
    fileUrl: text("file_url").notNull(),
    fileSizeBytes: integer("file_size_bytes").notNull(),
    extractedText: text("extracted_text"),
    detectedSkills: text("detected_skills").array().notNull().default([]),
    isActive: boolean("is_active").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("resumes_owner_key_idx").on(table.ownerKey),
    index("resumes_owner_active_idx").on(table.ownerKey, table.isActive),
  ]
);

export const atsChecks = pgTable(
  "ats_checks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerKey: text("owner_key").notNull().default("default"),
    resumeId: uuid("resume_id")
      .notNull()
      .references(() => resumes.id, { onDelete: "cascade" }),
    score: integer("score").notNull(),
    status: atsCheckStatusEnum("status").notNull(),
    summary: text("summary").notNull(),
    goodPoints: jsonb("good_points").notNull().default([]),
    issues: jsonb("issues").notNull().default([]),
    improvements: jsonb("improvements").notNull().default([]),
    detectedSkills: text("detected_skills").array().notNull().default([]),
    missingRecommendedSkills: text("missing_recommended_skills")
      .array()
      .notNull()
      .default([]),
    extractedTextPreview: text("extracted_text_preview"),
    parsedDataPreview: jsonb("parsed_data_preview").notNull(),
    inputHash: text("input_hash").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("ats_checks_resume_hash_uq").on(table.resumeId, table.inputHash),
    index("ats_checks_owner_resume_idx").on(table.ownerKey, table.resumeId),
  ]
);

export const aiOutputs = pgTable(
  "ai_outputs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    type: aiOutputTypeEnum("type").notNull(),
    status: aiOutputStatusEnum("status").notNull().default("ready"),
    vacancyId: uuid("vacancy_id").references(() => vacancies.id, {
      onDelete: "cascade",
    }),
    resumeId: uuid("resume_id").references(() => resumes.id, {
      onDelete: "set null",
    }),
    inputHash: text("input_hash").notNull(),
    model: text("model").notNull(),
    promptVersion: text("prompt_version").notNull().default("v1"),
    rawText: text("raw_text"),
    output: jsonb("output"),
    errorMessage: text("error_message"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("ai_outputs_type_hash_uq").on(table.type, table.inputHash),
    index("ai_outputs_vacancy_idx").on(table.vacancyId),
    index("ai_outputs_resume_idx").on(table.resumeId),
  ]
);

export const coverLetters = pgTable(
  "cover_letters",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerKey: text("owner_key").notNull().default("default"),
    vacancyId: uuid("vacancy_id")
      .notNull()
      .references(() => vacancies.id, { onDelete: "cascade" }),
    resumeId: uuid("resume_id").references(() => resumes.id, {
      onDelete: "set null",
    }),
    aiOutputId: uuid("ai_output_id").references(() => aiOutputs.id, {
      onDelete: "set null",
    }),
    inputHash: text("input_hash").notNull(),
    language: text("language").notNull().default("en"),
    status: coverLetterStatusEnum("status").notNull().default("draft"),
    content: text("content").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    savedAt: timestamp("saved_at", { withTimezone: true }),
    copiedAt: timestamp("copied_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("cover_letters_owner_hash_uq").on(table.ownerKey, table.inputHash),
    index("cover_letters_vacancy_idx").on(table.vacancyId),
    index("cover_letters_resume_idx").on(table.resumeId),
  ]
);

export const resumeBuilderDocuments = pgTable(
  "resume_builder_documents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerKey: text("owner_key").notNull().default("default"),
    title: text("title").notNull(),
    targetRole: text("target_role"),
    status: resumeBuilderDocumentStatusEnum("status").notNull().default("draft"),
    templateId: text("template_id").notNull().default("ats-classic"),
    atsScore: integer("ats_score"),
    activeVersionId: uuid("active_version_id"),
    lastAtsCheckId: uuid("last_ats_check_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("resume_builder_documents_owner_updated_idx").on(
      table.ownerKey,
      table.updatedAt
    ),
    index("resume_builder_documents_owner_status_idx").on(
      table.ownerKey,
      table.status
    ),
  ]
);

export const resumeBuilderVersions = pgTable(
  "resume_builder_versions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    documentId: uuid("document_id")
      .notNull()
      .references(() => resumeBuilderDocuments.id, { onDelete: "cascade" }),
    ownerKey: text("owner_key").notNull().default("default"),
    versionName: text("version_name").notNull(),
    data: jsonb("data").notNull(),
    source: resumeBuilderVersionSourceEnum("source")
      .notNull()
      .default("manual"),
    vacancyId: uuid("vacancy_id").references(() => vacancies.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("resume_builder_versions_document_created_idx").on(
      table.documentId,
      table.createdAt
    ),
    index("resume_builder_versions_owner_document_idx").on(
      table.ownerKey,
      table.documentId
    ),
  ]
);

export const resumeBuilderImports = pgTable(
  "resume_builder_imports",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerKey: text("owner_key").notNull().default("default"),
    documentId: uuid("document_id").references(() => resumeBuilderDocuments.id, {
      onDelete: "set null",
    }),
    fileName: text("file_name").notNull(),
    fileUrl: text("file_url").notNull(),
    fileSizeBytes: integer("file_size_bytes").notNull(),
    extractedText: text("extracted_text").notNull().default(""),
    parsedJson: jsonb("parsed_json"),
    status: resumeBuilderImportStatusEnum("status")
      .notNull()
      .default("uploaded"),
    errorMessage: text("error_message"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("resume_builder_imports_owner_created_idx").on(
      table.ownerKey,
      table.createdAt
    ),
    index("resume_builder_imports_document_idx").on(table.documentId),
  ]
);

export const resumeBuilderExports = pgTable(
  "resume_builder_exports",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerKey: text("owner_key").notNull().default("default"),
    documentId: uuid("document_id")
      .notNull()
      .references(() => resumeBuilderDocuments.id, { onDelete: "cascade" }),
    versionId: uuid("version_id")
      .notNull()
      .references(() => resumeBuilderVersions.id, { onDelete: "cascade" }),
    fileUrl: text("file_url").notNull(),
    fileName: text("file_name").notNull(),
    fileSizeBytes: integer("file_size_bytes").notNull(),
    format: resumeBuilderExportFormatEnum("format").notNull().default("pdf"),
    atsScore: integer("ats_score"),
    inputHash: text("input_hash").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("resume_builder_exports_version_hash_uq").on(
      table.versionId,
      table.inputHash
    ),
    index("resume_builder_exports_owner_created_idx").on(
      table.ownerKey,
      table.createdAt
    ),
    index("resume_builder_exports_document_idx").on(table.documentId),
  ]
);

export const qaQuestions = pgTable(
  "qa_questions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerKey: text("owner_key").notNull().default("default"),
    question: text("question").notNull(),
    normalizedQuestion: text("normalized_question").notNull(),
    questionHash: text("question_hash").notNull(),
    category: qaKnowledgeBaseCategoryEnum("category").notNull().default("general"),
    language: qaKnowledgeBaseLanguageEnum("language").notNull().default("auto"),
    level: qaKnowledgeBaseLevelEnum("level").notNull().default("middle"),
    status: qaKnowledgeBaseQuestionStatusEnum("status").notNull().default("new"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    processedAt: timestamp("processed_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("qa_questions_owner_question_hash_uq").on(
      table.ownerKey,
      table.questionHash
    ),
    index("qa_questions_owner_status_idx").on(table.ownerKey, table.status),
    index("qa_questions_owner_category_idx").on(table.ownerKey, table.category),
    index("qa_questions_owner_level_idx").on(table.ownerKey, table.level),
    index("qa_questions_owner_created_idx").on(table.ownerKey, table.createdAt),
  ]
);

export const qaAnswers = pgTable(
  "qa_answers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    questionId: uuid("question_id")
      .notNull()
      .references(() => qaQuestions.id, { onDelete: "cascade" }),
    ownerKey: text("owner_key").notNull().default("default"),
    shortAnswer: text("short_answer").notNull(),
    detailedAnswer: text("detailed_answer").notNull(),
    practicalExample: text("practical_example"),
    commonMistakes: text("common_mistakes").array().notNull().default([]),
    interviewAnswer: text("interview_answer"),
    fullAnswer: text("full_answer").notNull(),
    model: text("model").notNull(),
    promptVersion: text("prompt_version").notNull().default("v1"),
    inputHash: text("input_hash").notNull(),
    tokensUsed: integer("tokens_used"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("qa_answers_question_uq").on(table.questionId),
    uniqueIndex("qa_answers_owner_input_hash_uq").on(table.ownerKey, table.inputHash),
    index("qa_answers_owner_created_idx").on(table.ownerKey, table.createdAt),
  ]
);

export const qaAiRuns = pgTable(
  "qa_ai_runs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    questionId: uuid("question_id")
      .notNull()
      .references(() => qaQuestions.id, { onDelete: "cascade" }),
    ownerKey: text("owner_key").notNull().default("default"),
    status: qaKnowledgeBaseAiRunStatusEnum("status").notNull().default("started"),
    model: text("model").notNull(),
    promptVersion: text("prompt_version").notNull().default("v1"),
    errorMessage: text("error_message"),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (table) => [
    index("qa_ai_runs_question_started_idx").on(table.questionId, table.startedAt),
    index("qa_ai_runs_owner_started_idx").on(table.ownerKey, table.startedAt),
  ]
);

export const hrUserCases = pgTable(
  "hr_user_cases",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerKey: text("owner_key").notNull().default("default"),
    title: text("title").notNull(),
    category: text("category").notNull(),
    situation: text("situation").notNull(),
    action: text("action").notNull(),
    result: text("result").notNull(),
    keywords: text("keywords").array().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  table => [
    uniqueIndex("hr_user_cases_owner_id_uq").on(table.ownerKey, table.id),
    index("hr_user_cases_owner_updated_idx").on(table.ownerKey, table.updatedAt),
  ]
);

// Versioned, source-hashed HR interpretations for saved vacancies. Not an ATS score.
export const hrJobAnalyses = pgTable("hr_job_analyses", {
  id: uuid("id").defaultRandom().primaryKey(),
  ownerKey: text("owner_key").notNull().default("default"),
  vacancyId: uuid("vacancy_id").notNull().references(() => vacancies.id, { onDelete: "cascade" }),
  inputHash: text("input_hash").notNull(),
  promptVersion: text("prompt_version").notNull(),
  analysis: jsonb("analysis").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, table => [uniqueIndex("hr_job_analyses_owner_hash_uq").on(table.ownerKey, table.inputHash)]);

export const hrResumeTailorPreviews = pgTable("hr_resume_tailor_previews", {
  id: uuid("id").primaryKey(),
  ownerKey: text("owner_key").notNull().default("default"),
  inputHash: text("input_hash").notNull(),
  sourceDocumentId: uuid("source_document_id").references(() => resumeBuilderDocuments.id, { onDelete: "set null" }),
  preview: jsonb("preview").notNull(),
  savedDocumentId: uuid("saved_document_id").references(() => resumeBuilderDocuments.id, { onDelete: "set null" }),
  savedVersionId: uuid("saved_version_id").references(() => resumeBuilderVersions.id, { onDelete: "set null" }),
  appliedItemIds: jsonb("applied_item_ids"),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, table => [index("hr_resume_tailor_previews_owner_hash_idx").on(table.ownerKey, table.inputHash, table.expiresAt)]);

export const applicationPipelineEvents = pgTable("application_pipeline_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  ownerKey: text("owner_key").notNull().default("default"),
  applicationId: uuid("application_id").notNull().references(() => applications.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(),
  stage: text("stage"),
  fromStatus: text("from_status"),
  toStatus: text("to_status"),
  requestId: uuid("request_id"),
  occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
  recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull().defaultNow(),
}, table => [index("application_pipeline_events_owner_app_idx").on(table.ownerKey, table.applicationId, table.occurredAt), uniqueIndex("application_pipeline_events_owner_request_uq").on(table.ownerKey, table.requestId)]);

export const applicationSubmissionSnapshots = pgTable("application_submission_snapshots", {
  id: uuid("id").primaryKey(),
  ownerKey: text("owner_key").notNull().default("default"),
  applicationId: uuid("application_id").notNull().references(() => applications.id, { onDelete: "cascade" }),
  requestId: uuid("request_id").notNull(),
  requestHash: text("request_hash").notNull(),
  snapshot: jsonb("snapshot").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, table => [uniqueIndex("application_submission_snapshots_owner_request_uq").on(table.ownerKey, table.requestId), uniqueIndex("application_submission_snapshots_owner_hash_uq").on(table.ownerKey, table.requestHash), index("application_submission_snapshots_app_idx").on(table.ownerKey, table.applicationId, table.createdAt)]);

export const hrCareerProfiles = pgTable("hr_career_profiles", {
  id: uuid("id").defaultRandom().primaryKey(),
  ownerKey: text("owner_key").notNull().default("default"),
  targetRole: text("target_role").notNull().default(""),
  roleFamily: text("role_family").notNull().default("engineering"),
  targetSeniority: text("target_seniority").notNull().default("middle"),
  targetSalaryMin: integer("target_salary_min"),
  targetSalaryMax: integer("target_salary_max"),
  salaryCurrency: text("salary_currency").notNull().default("USD"),
  englishLevel: text("english_level").notNull().default("B2"),
  workFormat: text("work_format").notNull().default("remote"),
  valueProposition: text("value_proposition").notNull().default(""),
  skillsGapSnapshot: jsonb("skills_gap_snapshot"),
  linkedinChecklistState: jsonb("linkedin_checklist_state").notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, table => [uniqueIndex("hr_career_profiles_owner_uq").on(table.ownerKey)]);

export const hrMockInterviews = pgTable("hr_mock_interviews", {
  id: uuid("id").defaultRandom().primaryKey(),
  ownerKey: text("owner_key").notNull().default("default"),
  vacancyId: uuid("vacancy_id").references(() => vacancies.id, { onDelete: "set null" }),
  roleTitle: text("role_title").notNull(),
  vacancySnapshot: text("vacancy_snapshot").notNull(),
  interviewType: text("interview_type").notNull().default("behavioral_star"),
  language: text("language").notNull().default("uk"),
  status: text("status").notNull().default("in_progress"),
  turns: jsonb("turns").notNull().default([]),
  overallScore: integer("overall_score"),
  summaryFeedback: jsonb("summary_feedback"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, table => [index("hr_mock_interviews_owner_updated_idx").on(table.ownerKey, table.updatedAt)]);

export const hrJobOffers = pgTable("hr_job_offers", {
  id: uuid("id").defaultRandom().primaryKey(),
  ownerKey: text("owner_key").notNull().default("default"),
  applicationId: uuid("application_id").references(() => applications.id, { onDelete: "set null" }),
  companyName: text("company_name").notNull(),
  roleTitle: text("role_title").notNull(),
  baseSalary: integer("base_salary").notNull(),
  currency: text("currency").notNull().default("USD"),
  period: text("period").notNull().default("monthly"),
  employmentModel: text("employment_model").notNull().default("fop_3"),
  bonusAnnual: integer("bonus_annual").notNull().default(0),
  equityAnnual: integer("equity_annual").notNull().default(0),
  ptoDays: integer("pto_days").notNull().default(20),
  workFormat: text("work_format").notNull().default("remote"),
  benefitsNotes: text("benefits_notes").notNull().default(""),
  priorityScores: jsonb("priority_scores").notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, table => [index("hr_job_offers_owner_updated_idx").on(table.ownerKey, table.updatedAt)]);

export const englishGrammarTopics = pgTable(
  "english_grammar_topics",
  {
    id: text("id").primaryKey(),
    level: englishCefrLevelEnum("level").notNull(),
    title: jsonb("title").notNull(),
    summary: jsonb("summary").notNull(),
    rule: jsonb("rule").notNull(),
    typicalErrors: jsonb("typical_errors").notNull().default([]),
    exerciseTypes: text("exercise_types").array().notNull().default([]),
    sortOrder: integer("sort_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("english_grammar_topics_level_active_idx").on(
      table.level,
      table.isActive,
      table.sortOrder
    ),
  ]
);

export const englishUserProgress = pgTable(
  "english_user_progress",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerKey: text("owner_key").notNull().default("default"),
    topicId: text("topic_id")
      .notNull()
      .references(() => englishGrammarTopics.id, { onDelete: "cascade" }),
    status: englishProgressStatusEnum("status").notNull().default("not_started"),
    completedExerciseIds: text("completed_exercise_ids").array().notNull().default([]),
    completedCount: integer("completed_count").notNull().default(0),
    totalExerciseCount: integer("total_exercise_count").notNull().default(0),
    correctFirstAttemptCount: integer("correct_first_attempt_count").notNull().default(0),
    attemptCount: integer("attempt_count").notNull().default(0),
    lastScore: integer("last_score"),
    startedAt: timestamp("started_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    lastPracticedAt: timestamp("last_practiced_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("english_user_progress_owner_topic_uq").on(table.ownerKey, table.topicId),
    index("english_user_progress_owner_status_idx").on(table.ownerKey, table.status),
    index("english_user_progress_owner_practiced_idx").on(table.ownerKey, table.lastPracticedAt),
    check("english_user_progress_completed_count_check", sql`${table.completedCount} >= 0`),
    check("english_user_progress_total_count_check", sql`${table.totalExerciseCount} >= 0`),
    check("english_user_progress_first_attempt_count_check", sql`${table.correctFirstAttemptCount} >= 0`),
    check("english_user_progress_attempt_count_check", sql`${table.attemptCount} >= 0`),
    check("english_user_progress_completed_total_check", sql`${table.completedCount} <= ${table.totalExerciseCount}`),
    check("english_user_progress_first_attempt_completed_check", sql`${table.correctFirstAttemptCount} <= ${table.completedCount}`),
    check("english_user_progress_attempt_completed_check", sql`${table.attemptCount} >= ${table.completedCount}`),
    check("english_user_progress_exercise_ids_count_check", sql`cardinality(${table.completedExerciseIds}) = ${table.completedCount}`),
    check("english_user_progress_score_check", sql`${table.lastScore} IS NULL OR (${table.lastScore} >= 0 AND ${table.lastScore} <= 100)`),
    check("english_user_progress_completed_at_check", sql`(${table.status} = 'completed' AND ${table.completedAt} IS NOT NULL) OR (${table.status} <> 'completed' AND ${table.completedAt} IS NULL)`),
  ]
);

export const englishMistakeBank = pgTable(
  "english_mistake_bank",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerKey: text("owner_key").notNull().default("default"),
    topicId: text("topic_id").references(() => englishGrammarTopics.id, {
      onDelete: "set null",
    }),
    source: englishMistakeSourceEnum("source").notNull(),
    contextKey: text("context_key").notNull(),
    exerciseId: text("exercise_id"),
    mistakeHash: text("mistake_hash").notNull(),
    errorCategory: text("error_category").notNull(),
    originalText: text("original_text").notNull(),
    correctedText: text("corrected_text").notNull(),
    explanationUk: text("explanation_uk"),
    status: englishMistakeStatusEnum("status").notNull().default("active"),
    occurrenceCount: integer("occurrence_count").notNull().default(1),
    firstSeenAt: timestamp("first_seen_at", { withTimezone: true }).notNull().defaultNow(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
    masteredAt: timestamp("mastered_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("english_mistake_bank_owner_context_hash_uq").on(
      table.ownerKey,
      table.source,
      table.contextKey,
      table.mistakeHash
    ),
    index("english_mistake_bank_owner_status_seen_idx").on(
      table.ownerKey,
      table.status,
      table.lastSeenAt
    ),
    index("english_mistake_bank_topic_status_idx").on(table.topicId, table.status),
    check("english_mistake_bank_occurrence_count_check", sql`${table.occurrenceCount} > 0`),
    check("english_mistake_bank_mastered_at_check", sql`(${table.status} = 'mastered' AND ${table.masteredAt} IS NOT NULL) OR (${table.status} <> 'mastered' AND ${table.masteredAt} IS NULL)`),
  ]
);

export const englishSpeakingSessions = pgTable(
  "english_speaking_sessions",
  {
    id: uuid("id").primaryKey(),
    ownerKey: text("owner_key").notNull(),
    roleId: text("role_id").notNull(),
    questionIndex: integer("question_index").notNull(),
    question: text("question").notNull(),
    grammarTarget: text("grammar_target").notNull(),
    transcript: text("transcript").notNull(),
    overallCefr: text("overall_cefr").notNull(),
    grammarScore: integer("grammar_score").notNull(),
    fluencyScore: integer("fluency_score").notNull(),
    vocabularyScore: integer("vocabulary_score").notNull(),
    relevanceScore: integer("relevance_score").notNull(),
    metrics: jsonb("metrics").notNull(),
    feedback: jsonb("feedback").notNull(),
    model: text("model").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("english_speaking_sessions_owner_created_idx").on(table.ownerKey, table.createdAt),
    index("english_speaking_sessions_owner_role_idx").on(table.ownerKey, table.roleId, table.createdAt),
    check("english_speaking_sessions_question_index_check", sql`${table.questionIndex} >= 0`),
    check("english_speaking_sessions_grammar_score_check", sql`${table.grammarScore} >= 0 AND ${table.grammarScore} <= 100`),
    check("english_speaking_sessions_fluency_score_check", sql`${table.fluencyScore} >= 0 AND ${table.fluencyScore} <= 100`),
    check("english_speaking_sessions_vocabulary_score_check", sql`${table.vocabularyScore} >= 0 AND ${table.vocabularyScore} <= 100`),
    check("english_speaking_sessions_relevance_score_check", sql`${table.relevanceScore} >= 0 AND ${table.relevanceScore} <= 100`),
  ]
);

export const ownerDataClaims = pgTable(
  "owner_data_claims",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    sourceOwnerKey: text("source_owner_key").notNull(),
    targetOwnerKey: text("target_owner_key").notNull(),
    claimedAt: timestamp("claimed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("owner_data_claims_source_owner_uq").on(table.sourceOwnerKey),
    index("owner_data_claims_target_owner_idx").on(table.targetOwnerKey),
  ]
);

export const companies = pgTable(
  "companies",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerKey: text("owner_key").notNull().default("default"),
    name: text("name").notNull(),
    website: text("website").notNull(),
    email: text("email"),
    linkedinUrl: text("linkedin_url"),
    telegramUrl: text("telegram_url"),
    description: text("description"),
    qualification: text("qualification").notNull().default("review"),
    matchEvidence: text("match_evidence"),
    regionEvidence: text("region_evidence"),
    status: companyLeadStatusEnum("status").notNull().default("new"),
    sourceQuery: text("source_query"),
    sourceUrl: text("source_url"),
    extractedAt: timestamp("extracted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("companies_owner_website_uq").on(table.ownerKey, table.website),
    index("companies_owner_status_updated_idx").on(table.ownerKey, table.status, table.updatedAt),
  ]
);
