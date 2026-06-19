import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const vacancySourceEnum = pgEnum("vacancy_source", [
  "jooble",
  "arbeitnow",
  "dou",
  "greenhouse",
  "djinni",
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
  ]
);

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

export const greenhouseCompanies = pgTable(
  "greenhouse_companies",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    boardToken: text("board_token").notNull(),
    companyName: text("company_name").notNull(),
    isEnabled: boolean("is_enabled").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [uniqueIndex("greenhouse_companies_board_token_uq").on(table.boardToken)]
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

export type Vacancy = typeof vacancies.$inferSelect;
export type NewVacancy = typeof vacancies.$inferInsert;
