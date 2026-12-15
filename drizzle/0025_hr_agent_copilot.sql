DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'hr_user_cases_category_check'
  ) THEN
    ALTER TABLE "public"."hr_user_cases" DROP CONSTRAINT "hr_user_cases_category_check";
  END IF;
EXCEPTION
  WHEN undefined_table THEN NULL;
END
$$;
--> statement-breakpoint
ALTER TABLE "public"."applications"
  ADD COLUMN IF NOT EXISTS "channel" text DEFAULT 'job_board' NOT NULL;
--> statement-breakpoint
ALTER TABLE "public"."applications"
  ADD COLUMN IF NOT EXISTS "next_follow_up_at" timestamp with time zone;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "public"."hr_career_profiles" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "owner_key" text DEFAULT 'default' NOT NULL,
  "target_role" text DEFAULT '' NOT NULL,
  "role_family" text DEFAULT 'engineering' NOT NULL,
  "target_seniority" text DEFAULT 'middle' NOT NULL,
  "target_salary_min" integer,
  "target_salary_max" integer,
  "salary_currency" text DEFAULT 'USD' NOT NULL,
  "english_level" text DEFAULT 'B2' NOT NULL,
  "work_format" text DEFAULT 'remote' NOT NULL,
  "value_proposition" text DEFAULT '' NOT NULL,
  "skills_gap_snapshot" jsonb,
  "linkedin_checklist_state" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "hr_career_profiles_owner_uq"
  ON "public"."hr_career_profiles" USING btree ("owner_key");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "public"."hr_mock_interviews" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "owner_key" text DEFAULT 'default' NOT NULL,
  "vacancy_id" uuid REFERENCES "public"."vacancies"("id") ON DELETE set null,
  "role_title" text NOT NULL,
  "vacancy_snapshot" text NOT NULL,
  "interview_type" text DEFAULT 'behavioral_star' NOT NULL,
  "language" text DEFAULT 'uk' NOT NULL,
  "status" text DEFAULT 'in_progress' NOT NULL,
  "turns" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "overall_score" integer,
  "summary_feedback" jsonb,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "hr_mock_interviews_owner_updated_idx"
  ON "public"."hr_mock_interviews" USING btree ("owner_key", "updated_at");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "public"."hr_job_offers" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "owner_key" text DEFAULT 'default' NOT NULL,
  "application_id" uuid REFERENCES "public"."applications"("id") ON DELETE set null,
  "company_name" text NOT NULL,
  "role_title" text NOT NULL,
  "base_salary" integer NOT NULL,
  "currency" text DEFAULT 'USD' NOT NULL,
  "period" text DEFAULT 'monthly' NOT NULL,
  "employment_model" text DEFAULT 'fop_3' NOT NULL,
  "bonus_annual" integer DEFAULT 0 NOT NULL,
  "equity_annual" integer DEFAULT 0 NOT NULL,
  "pto_days" integer DEFAULT 20 NOT NULL,
  "work_format" text DEFAULT 'remote' NOT NULL,
  "benefits_notes" text DEFAULT '' NOT NULL,
  "priority_scores" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "hr_job_offers_owner_updated_idx"
  ON "public"."hr_job_offers" USING btree ("owner_key", "updated_at");
