ALTER TABLE "public"."vacancies"
  ADD COLUMN IF NOT EXISTS "it_domain" text NOT NULL DEFAULT 'non_tech_it';
--> statement-breakpoint
ALTER TABLE "public"."vacancies"
  ADD COLUMN IF NOT EXISTS "sub_specialization" text;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "vacancies_domain_filters_idx"
  ON "public"."vacancies" USING btree ("it_domain", "experience_level", "work_format");
--> statement-breakpoint
UPDATE "public"."vacancies"
SET
  "it_domain" = 'qa',
  "sub_specialization" = CASE
    WHEN "title" ~* '(qa\s*manager|test\s*manager|quality\s*assurance\s*manager|qa\s*director|head\s+of\s+qa|head\s+of\s+quality|qa\s+(?:practice\s+)?lead|quality\s*governance)' THEN 'qa_management'
    WHEN "qa_type" = 'automation' THEN 'automation_qa'
    WHEN "qa_type" = 'mixed' THEN 'mixed_qa'
    WHEN "qa_type" = 'manual' THEN 'manual_qa'
    ELSE "sub_specialization"
  END
WHERE "qa_type" <> 'unknown'
   OR "is_relevant" = true
   OR "title" ~* '\m(?:qa|aqa|sdet|quality assurance|quality control|test(?:ing)?\s+(?:engineer|manager|lead|analyst)|tester)\M';
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "public"."user_search_preferences" (
  "owner_key" text PRIMARY KEY NOT NULL,
  "selected_domains" text[] DEFAULT ARRAY['qa']::text[] NOT NULL,
  "selected_stacks" text[] DEFAULT ARRAY[]::text[] NOT NULL,
  "custom_keywords" text[] DEFAULT ARRAY[]::text[] NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
