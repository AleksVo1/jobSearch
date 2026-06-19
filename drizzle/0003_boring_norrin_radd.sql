CREATE TYPE "public"."resume_builder_document_status" AS ENUM('draft', 'active', 'archived');--> statement-breakpoint
CREATE TYPE "public"."resume_builder_export_format" AS ENUM('pdf');--> statement-breakpoint
CREATE TYPE "public"."resume_builder_import_status" AS ENUM('uploaded', 'text_extracted', 'parsed', 'applied', 'failed');--> statement-breakpoint
CREATE TYPE "public"."resume_builder_version_source" AS ENUM('manual', 'imported_pdf', 'ai_improved', 'tailored_to_vacancy');--> statement-breakpoint
CREATE TABLE "resume_builder_documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_key" text DEFAULT 'default' NOT NULL,
	"title" text NOT NULL,
	"target_role" text,
	"status" "resume_builder_document_status" DEFAULT 'draft' NOT NULL,
	"template_id" text DEFAULT 'ats-classic' NOT NULL,
	"ats_score" integer,
	"active_version_id" uuid,
	"last_ats_check_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "resume_builder_exports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_key" text DEFAULT 'default' NOT NULL,
	"document_id" uuid NOT NULL,
	"version_id" uuid NOT NULL,
	"file_url" text NOT NULL,
	"file_name" text NOT NULL,
	"file_size_bytes" integer NOT NULL,
	"format" "resume_builder_export_format" DEFAULT 'pdf' NOT NULL,
	"ats_score" integer,
	"input_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "resume_builder_imports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_key" text DEFAULT 'default' NOT NULL,
	"document_id" uuid,
	"file_name" text NOT NULL,
	"file_url" text NOT NULL,
	"file_size_bytes" integer NOT NULL,
	"extracted_text" text DEFAULT '' NOT NULL,
	"parsed_json" jsonb,
	"status" "resume_builder_import_status" DEFAULT 'uploaded' NOT NULL,
	"error_message" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "resume_builder_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"document_id" uuid NOT NULL,
	"owner_key" text DEFAULT 'default' NOT NULL,
	"version_name" text NOT NULL,
	"data" jsonb NOT NULL,
	"source" "resume_builder_version_source" DEFAULT 'manual' NOT NULL,
	"vacancy_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "resume_builder_exports" ADD CONSTRAINT "resume_builder_exports_document_id_resume_builder_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."resume_builder_documents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resume_builder_exports" ADD CONSTRAINT "resume_builder_exports_version_id_resume_builder_versions_id_fk" FOREIGN KEY ("version_id") REFERENCES "public"."resume_builder_versions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resume_builder_imports" ADD CONSTRAINT "resume_builder_imports_document_id_resume_builder_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."resume_builder_documents"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resume_builder_versions" ADD CONSTRAINT "resume_builder_versions_document_id_resume_builder_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."resume_builder_documents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resume_builder_versions" ADD CONSTRAINT "resume_builder_versions_vacancy_id_vacancies_id_fk" FOREIGN KEY ("vacancy_id") REFERENCES "public"."vacancies"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "resume_builder_documents_owner_updated_idx" ON "resume_builder_documents" USING btree ("owner_key","updated_at");--> statement-breakpoint
CREATE INDEX "resume_builder_documents_owner_status_idx" ON "resume_builder_documents" USING btree ("owner_key","status");--> statement-breakpoint
CREATE UNIQUE INDEX "resume_builder_exports_version_hash_uq" ON "resume_builder_exports" USING btree ("version_id","input_hash");--> statement-breakpoint
CREATE INDEX "resume_builder_exports_owner_created_idx" ON "resume_builder_exports" USING btree ("owner_key","created_at");--> statement-breakpoint
CREATE INDEX "resume_builder_exports_document_idx" ON "resume_builder_exports" USING btree ("document_id");--> statement-breakpoint
CREATE INDEX "resume_builder_imports_owner_created_idx" ON "resume_builder_imports" USING btree ("owner_key","created_at");--> statement-breakpoint
CREATE INDEX "resume_builder_imports_document_idx" ON "resume_builder_imports" USING btree ("document_id");--> statement-breakpoint
CREATE INDEX "resume_builder_versions_document_created_idx" ON "resume_builder_versions" USING btree ("document_id","created_at");--> statement-breakpoint
CREATE INDEX "resume_builder_versions_owner_document_idx" ON "resume_builder_versions" USING btree ("owner_key","document_id");