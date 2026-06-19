CREATE TYPE "public"."ats_check_status" AS ENUM('excellent', 'good', 'medium', 'high_risk');--> statement-breakpoint
ALTER TYPE "public"."ai_output_type" ADD VALUE 'resume_ats_improvements';--> statement-breakpoint
CREATE TABLE "ats_checks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_key" text DEFAULT 'default' NOT NULL,
	"resume_id" uuid NOT NULL,
	"score" integer NOT NULL,
	"status" "ats_check_status" NOT NULL,
	"summary" text NOT NULL,
	"good_points" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"issues" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"improvements" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"detected_skills" text[] DEFAULT '{}' NOT NULL,
	"missing_recommended_skills" text[] DEFAULT '{}' NOT NULL,
	"extracted_text_preview" text,
	"parsed_data_preview" jsonb NOT NULL,
	"input_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ats_checks" ADD CONSTRAINT "ats_checks_resume_id_resumes_id_fk" FOREIGN KEY ("resume_id") REFERENCES "public"."resumes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "ats_checks_resume_hash_uq" ON "ats_checks" USING btree ("resume_id","input_hash");--> statement-breakpoint
CREATE INDEX "ats_checks_owner_resume_idx" ON "ats_checks" USING btree ("owner_key","resume_id");