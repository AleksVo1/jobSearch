CREATE TYPE "public"."ai_output_status" AS ENUM('ready', 'error');--> statement-breakpoint
CREATE TYPE "public"."ai_output_type" AS ENUM('vacancy_summary', 'resume_match', 'cover_letter');--> statement-breakpoint
CREATE TYPE "public"."cover_letter_status" AS ENUM('draft', 'saved', 'copied');--> statement-breakpoint
CREATE TYPE "public"."experience_level" AS ENUM('trainee', 'junior', 'middle', 'senior', 'lead', 'unknown');--> statement-breakpoint
CREATE TYPE "public"."parser_run_status" AS ENUM('running', 'success', 'partial', 'failed');--> statement-breakpoint
CREATE TYPE "public"."qa_type" AS ENUM('manual', 'automation', 'mixed', 'unknown');--> statement-breakpoint
CREATE TYPE "public"."resume_file_type" AS ENUM('pdf', 'docx', 'txt');--> statement-breakpoint
CREATE TYPE "public"."vacancy_source" AS ENUM('jooble', 'arbeitnow', 'dou', 'greenhouse', 'djinni');--> statement-breakpoint
CREATE TYPE "public"."work_format" AS ENUM('remote', 'hybrid', 'office', 'unknown');--> statement-breakpoint
CREATE TABLE "ai_outputs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"type" "ai_output_type" NOT NULL,
	"status" "ai_output_status" DEFAULT 'ready' NOT NULL,
	"vacancy_id" uuid,
	"resume_id" uuid,
	"input_hash" text NOT NULL,
	"model" text NOT NULL,
	"prompt_version" text DEFAULT 'v1' NOT NULL,
	"raw_text" text,
	"output" jsonb,
	"error_message" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cover_letters" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_key" text DEFAULT 'default' NOT NULL,
	"vacancy_id" uuid NOT NULL,
	"resume_id" uuid,
	"ai_output_id" uuid,
	"input_hash" text NOT NULL,
	"language" text DEFAULT 'en' NOT NULL,
	"status" "cover_letter_status" DEFAULT 'draft' NOT NULL,
	"content" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"saved_at" timestamp with time zone,
	"copied_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "hidden_vacancies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_key" text DEFAULT 'default' NOT NULL,
	"vacancy_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_key" text DEFAULT 'default' NOT NULL,
	"vacancy_id" uuid NOT NULL,
	"type" text DEFAULT 'new_relevant_vacancy' NOT NULL,
	"title" text NOT NULL,
	"message" text NOT NULL,
	"vacancy_url" text NOT NULL,
	"is_read" boolean DEFAULT false NOT NULL,
	"is_hidden" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"read_at" timestamp with time zone,
	"hidden_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "parser_errors" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"parser_run_id" uuid,
	"source" "vacancy_source" NOT NULL,
	"code" text,
	"message" text NOT NULL,
	"details" jsonb,
	"retryable" boolean DEFAULT false NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "parser_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source" "vacancy_source" NOT NULL,
	"status" "parser_run_status" DEFAULT 'running' NOT NULL,
	"trigger_type" text DEFAULT 'cron' NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	"fetched_count" integer DEFAULT 0 NOT NULL,
	"accepted_count" integer DEFAULT 0 NOT NULL,
	"created_count" integer DEFAULT 0 NOT NULL,
	"updated_count" integer DEFAULT 0 NOT NULL,
	"duplicate_count" integer DEFAULT 0 NOT NULL,
	"error_count" integer DEFAULT 0 NOT NULL,
	"duration_ms" integer,
	"details" jsonb
);
--> statement-breakpoint
CREATE TABLE "resumes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_key" text DEFAULT 'default' NOT NULL,
	"file_name" text NOT NULL,
	"file_type" "resume_file_type" NOT NULL,
	"file_url" text NOT NULL,
	"file_size_bytes" integer NOT NULL,
	"extracted_text" text,
	"detected_skills" text[] DEFAULT '{}' NOT NULL,
	"is_active" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "saved_vacancies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_key" text DEFAULT 'default' NOT NULL,
	"vacancy_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "source_connectors" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source" "vacancy_source" NOT NULL,
	"name" text NOT NULL,
	"is_enabled" boolean DEFAULT true NOT NULL,
	"config" jsonb,
	"last_run_at" timestamp with time zone,
	"last_success_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "vacancies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source" "vacancy_source" NOT NULL,
	"external_id" text NOT NULL,
	"title" text NOT NULL,
	"company_name" text NOT NULL,
	"description" text NOT NULL,
	"vacancy_url" text NOT NULL,
	"original_source_url" text,
	"location_raw" text,
	"location_normalized" text,
	"salary_min" numeric(12, 2),
	"salary_max" numeric(12, 2),
	"salary_currency" text,
	"employment_type" text,
	"qa_type" "qa_type" DEFAULT 'unknown' NOT NULL,
	"experience_level" "experience_level" DEFAULT 'unknown' NOT NULL,
	"work_format" "work_format" DEFAULT 'unknown' NOT NULL,
	"technologies" text[] DEFAULT '{}' NOT NULL,
	"relevance_score" integer DEFAULT 0 NOT NULL,
	"is_relevant" boolean DEFAULT true NOT NULL,
	"content_hash" text NOT NULL,
	"published_at" timestamp with time zone,
	"discovered_at" timestamp with time zone DEFAULT now() NOT NULL,
	"source_payload" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "vacancy_source_links" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"vacancy_id" uuid NOT NULL,
	"source" "vacancy_source" NOT NULL,
	"external_id" text NOT NULL,
	"source_url" text NOT NULL,
	"original_source_url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ai_outputs" ADD CONSTRAINT "ai_outputs_vacancy_id_vacancies_id_fk" FOREIGN KEY ("vacancy_id") REFERENCES "public"."vacancies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_outputs" ADD CONSTRAINT "ai_outputs_resume_id_resumes_id_fk" FOREIGN KEY ("resume_id") REFERENCES "public"."resumes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cover_letters" ADD CONSTRAINT "cover_letters_vacancy_id_vacancies_id_fk" FOREIGN KEY ("vacancy_id") REFERENCES "public"."vacancies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cover_letters" ADD CONSTRAINT "cover_letters_resume_id_resumes_id_fk" FOREIGN KEY ("resume_id") REFERENCES "public"."resumes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cover_letters" ADD CONSTRAINT "cover_letters_ai_output_id_ai_outputs_id_fk" FOREIGN KEY ("ai_output_id") REFERENCES "public"."ai_outputs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hidden_vacancies" ADD CONSTRAINT "hidden_vacancies_vacancy_id_vacancies_id_fk" FOREIGN KEY ("vacancy_id") REFERENCES "public"."vacancies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_vacancy_id_vacancies_id_fk" FOREIGN KEY ("vacancy_id") REFERENCES "public"."vacancies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parser_errors" ADD CONSTRAINT "parser_errors_parser_run_id_parser_runs_id_fk" FOREIGN KEY ("parser_run_id") REFERENCES "public"."parser_runs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "saved_vacancies" ADD CONSTRAINT "saved_vacancies_vacancy_id_vacancies_id_fk" FOREIGN KEY ("vacancy_id") REFERENCES "public"."vacancies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vacancy_source_links" ADD CONSTRAINT "vacancy_source_links_vacancy_id_vacancies_id_fk" FOREIGN KEY ("vacancy_id") REFERENCES "public"."vacancies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "ai_outputs_type_hash_uq" ON "ai_outputs" USING btree ("type","input_hash");--> statement-breakpoint
CREATE INDEX "ai_outputs_vacancy_idx" ON "ai_outputs" USING btree ("vacancy_id");--> statement-breakpoint
CREATE INDEX "ai_outputs_resume_idx" ON "ai_outputs" USING btree ("resume_id");--> statement-breakpoint
CREATE UNIQUE INDEX "cover_letters_owner_hash_uq" ON "cover_letters" USING btree ("owner_key","input_hash");--> statement-breakpoint
CREATE INDEX "cover_letters_vacancy_idx" ON "cover_letters" USING btree ("vacancy_id");--> statement-breakpoint
CREATE INDEX "cover_letters_resume_idx" ON "cover_letters" USING btree ("resume_id");--> statement-breakpoint
CREATE UNIQUE INDEX "hidden_vacancies_owner_vacancy_uq" ON "hidden_vacancies" USING btree ("owner_key","vacancy_id");--> statement-breakpoint
CREATE UNIQUE INDEX "notifications_owner_vacancy_type_uq" ON "notifications" USING btree ("owner_key","vacancy_id","type");--> statement-breakpoint
CREATE INDEX "notifications_owner_created_at_idx" ON "notifications" USING btree ("owner_key","created_at");--> statement-breakpoint
CREATE INDEX "parser_errors_source_occurred_at_idx" ON "parser_errors" USING btree ("source","occurred_at");--> statement-breakpoint
CREATE INDEX "parser_errors_parser_run_idx" ON "parser_errors" USING btree ("parser_run_id");--> statement-breakpoint
CREATE INDEX "parser_runs_source_started_at_idx" ON "parser_runs" USING btree ("source","started_at");--> statement-breakpoint
CREATE INDEX "parser_runs_status_idx" ON "parser_runs" USING btree ("status");--> statement-breakpoint
CREATE INDEX "resumes_owner_key_idx" ON "resumes" USING btree ("owner_key");--> statement-breakpoint
CREATE INDEX "resumes_owner_active_idx" ON "resumes" USING btree ("owner_key","is_active");--> statement-breakpoint
CREATE UNIQUE INDEX "saved_vacancies_owner_vacancy_uq" ON "saved_vacancies" USING btree ("owner_key","vacancy_id");--> statement-breakpoint
CREATE UNIQUE INDEX "source_connectors_source_uq" ON "source_connectors" USING btree ("source");--> statement-breakpoint
CREATE UNIQUE INDEX "vacancies_content_hash_uq" ON "vacancies" USING btree ("content_hash");--> statement-breakpoint
CREATE UNIQUE INDEX "vacancies_source_external_uq" ON "vacancies" USING btree ("source","external_id");--> statement-breakpoint
CREATE INDEX "vacancies_published_at_idx" ON "vacancies" USING btree ("published_at");--> statement-breakpoint
CREATE INDEX "vacancies_source_idx" ON "vacancies" USING btree ("source");--> statement-breakpoint
CREATE INDEX "vacancies_filters_idx" ON "vacancies" USING btree ("qa_type","experience_level","work_format");--> statement-breakpoint
CREATE UNIQUE INDEX "vacancy_source_links_source_external_uq" ON "vacancy_source_links" USING btree ("source","external_id");--> statement-breakpoint
CREATE UNIQUE INDEX "vacancy_source_links_vacancy_source_url_uq" ON "vacancy_source_links" USING btree ("vacancy_id","source_url");