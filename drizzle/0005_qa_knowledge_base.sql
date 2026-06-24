CREATE TYPE "public"."qa_knowledge_base_category" AS ENUM(
  'manual_qa',
  'api_testing',
  'web_testing',
  'mobile_testing',
  'documentation',
  'sql',
  'http_rest',
  'security_basics',
  'performance_basics',
  'automation_basics',
  'interview',
  'general'
);--> statement-breakpoint
CREATE TYPE "public"."qa_knowledge_base_language" AS ENUM('uk', 'en', 'auto');--> statement-breakpoint
CREATE TYPE "public"."qa_knowledge_base_question_status" AS ENUM(
  'new',
  'pending',
  'processing',
  'answered',
  'failed',
  'archived'
);--> statement-breakpoint
CREATE TYPE "public"."qa_knowledge_base_ai_run_status" AS ENUM(
  'started',
  'success',
  'failed'
);--> statement-breakpoint

CREATE TABLE "qa_questions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "owner_key" text DEFAULT 'default' NOT NULL,
  "question" text NOT NULL,
  "normalized_question" text NOT NULL,
  "question_hash" text NOT NULL,
  "category" "qa_knowledge_base_category" DEFAULT 'general' NOT NULL,
  "language" "qa_knowledge_base_language" DEFAULT 'auto' NOT NULL,
  "status" "qa_knowledge_base_question_status" DEFAULT 'new' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "processed_at" timestamp with time zone
);--> statement-breakpoint

CREATE TABLE "qa_answers" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "question_id" uuid NOT NULL REFERENCES "qa_questions"("id") ON DELETE cascade,
  "owner_key" text DEFAULT 'default' NOT NULL,
  "short_answer" text NOT NULL,
  "detailed_answer" text NOT NULL,
  "practical_example" text,
  "common_mistakes" text[] DEFAULT '{}' NOT NULL,
  "interview_answer" text,
  "full_answer" text NOT NULL,
  "model" text NOT NULL,
  "prompt_version" text DEFAULT 'v1' NOT NULL,
  "input_hash" text NOT NULL,
  "tokens_used" integer,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint

CREATE TABLE "qa_ai_runs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "question_id" uuid NOT NULL REFERENCES "qa_questions"("id") ON DELETE cascade,
  "owner_key" text DEFAULT 'default' NOT NULL,
  "status" "qa_knowledge_base_ai_run_status" DEFAULT 'started' NOT NULL,
  "model" text NOT NULL,
  "prompt_version" text DEFAULT 'v1' NOT NULL,
  "error_message" text,
  "started_at" timestamp with time zone DEFAULT now() NOT NULL,
  "finished_at" timestamp with time zone
);--> statement-breakpoint

CREATE UNIQUE INDEX "qa_questions_owner_question_hash_uq"
ON "qa_questions" USING btree ("owner_key", "question_hash");--> statement-breakpoint
CREATE INDEX "qa_questions_owner_status_idx"
ON "qa_questions" USING btree ("owner_key", "status");--> statement-breakpoint
CREATE INDEX "qa_questions_owner_category_idx"
ON "qa_questions" USING btree ("owner_key", "category");--> statement-breakpoint
CREATE INDEX "qa_questions_owner_created_idx"
ON "qa_questions" USING btree ("owner_key", "created_at");--> statement-breakpoint

CREATE UNIQUE INDEX "qa_answers_question_uq"
ON "qa_answers" USING btree ("question_id");--> statement-breakpoint
CREATE UNIQUE INDEX "qa_answers_owner_input_hash_uq"
ON "qa_answers" USING btree ("owner_key", "input_hash");--> statement-breakpoint
CREATE INDEX "qa_answers_owner_created_idx"
ON "qa_answers" USING btree ("owner_key", "created_at");--> statement-breakpoint

CREATE INDEX "qa_ai_runs_question_started_idx"
ON "qa_ai_runs" USING btree ("question_id", "started_at");--> statement-breakpoint
CREATE INDEX "qa_ai_runs_owner_started_idx"
ON "qa_ai_runs" USING btree ("owner_key", "started_at");
