CREATE TABLE IF NOT EXISTS "public"."hr_user_cases" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "owner_key" text DEFAULT 'default' NOT NULL,
  "title" text NOT NULL,
  "category" text NOT NULL,
  "situation" text NOT NULL,
  "action" text NOT NULL,
  "result" text NOT NULL,
  "keywords" text[] DEFAULT '{}'::text[] NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "hr_user_cases_owner_id_uq"
  ON "public"."hr_user_cases" USING btree ("owner_key", "id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "hr_user_cases_owner_updated_idx"
  ON "public"."hr_user_cases" USING btree ("owner_key", "updated_at");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "public"."hr_job_analyses" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "owner_key" text DEFAULT 'default' NOT NULL,
  "vacancy_id" uuid NOT NULL REFERENCES "public"."vacancies"("id") ON DELETE cascade,
  "input_hash" text NOT NULL,
  "prompt_version" text NOT NULL,
  "analysis" jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "hr_job_analyses_owner_hash_uq"
  ON "public"."hr_job_analyses" USING btree ("owner_key", "input_hash");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "public"."hr_resume_tailor_previews" (
  "id" uuid PRIMARY KEY NOT NULL,
  "owner_key" text DEFAULT 'default' NOT NULL,
  "input_hash" text NOT NULL,
  "source_document_id" uuid REFERENCES "public"."resume_builder_documents"("id") ON DELETE set null,
  "preview" jsonb NOT NULL,
  "saved_document_id" uuid REFERENCES "public"."resume_builder_documents"("id") ON DELETE set null,
  "saved_version_id" uuid REFERENCES "public"."resume_builder_versions"("id") ON DELETE set null,
  "applied_item_ids" jsonb,
  "expires_at" timestamp with time zone NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "hr_resume_tailor_previews_owner_hash_idx"
  ON "public"."hr_resume_tailor_previews" USING btree ("owner_key", "input_hash", "expires_at");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "public"."application_pipeline_events" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "owner_key" text DEFAULT 'default' NOT NULL,
  "application_id" uuid NOT NULL REFERENCES "public"."applications"("id") ON DELETE cascade,
  "kind" text NOT NULL,
  "stage" text,
  "from_status" text,
  "to_status" text,
  "request_id" uuid,
  "occurred_at" timestamp with time zone NOT NULL,
  "recorded_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "application_pipeline_events_owner_app_idx"
  ON "public"."application_pipeline_events" USING btree ("owner_key", "application_id", "occurred_at");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "application_pipeline_events_owner_request_uq"
  ON "public"."application_pipeline_events" USING btree ("owner_key", "request_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "public"."application_submission_snapshots" (
  "id" uuid PRIMARY KEY NOT NULL,
  "owner_key" text DEFAULT 'default' NOT NULL,
  "application_id" uuid NOT NULL REFERENCES "public"."applications"("id") ON DELETE cascade,
  "request_id" uuid NOT NULL,
  "request_hash" text NOT NULL,
  "snapshot" jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "application_submission_snapshots_owner_request_uq"
  ON "public"."application_submission_snapshots" USING btree ("owner_key", "request_id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "application_submission_snapshots_owner_hash_uq"
  ON "public"."application_submission_snapshots" USING btree ("owner_key", "request_hash");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "application_submission_snapshots_app_idx"
  ON "public"."application_submission_snapshots" USING btree ("owner_key", "application_id", "created_at");
