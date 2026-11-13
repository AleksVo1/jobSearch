CREATE TYPE "public"."english_cefr_level" AS ENUM(
  'a2',
  'b1',
  'b1_plus',
  'b2',
  'c1'
);--> statement-breakpoint
CREATE TYPE "public"."english_progress_status" AS ENUM(
  'not_started',
  'in_progress',
  'completed'
);--> statement-breakpoint
CREATE TYPE "public"."english_mistake_source" AS ENUM(
  'grammar_exercise',
  'speaking_session'
);--> statement-breakpoint
CREATE TYPE "public"."english_mistake_status" AS ENUM(
  'active',
  'mastered'
);--> statement-breakpoint

CREATE TABLE "english_grammar_topics" (
  "id" text PRIMARY KEY NOT NULL,
  "level" "english_cefr_level" NOT NULL,
  "title" jsonb NOT NULL,
  "summary" jsonb NOT NULL,
  "rule" jsonb NOT NULL,
  "typical_errors" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "exercise_types" text[] DEFAULT '{}' NOT NULL,
  "sort_order" integer DEFAULT 0 NOT NULL,
  "is_active" boolean DEFAULT true NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint

CREATE TABLE "english_user_progress" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "owner_key" text DEFAULT 'default' NOT NULL,
  "topic_id" text NOT NULL,
  "status" "english_progress_status" DEFAULT 'not_started' NOT NULL,
  "completed_exercise_ids" text[] DEFAULT '{}' NOT NULL,
  "completed_count" integer DEFAULT 0 NOT NULL,
  "total_exercise_count" integer DEFAULT 0 NOT NULL,
  "correct_first_attempt_count" integer DEFAULT 0 NOT NULL,
  "attempt_count" integer DEFAULT 0 NOT NULL,
  "last_score" integer,
  "started_at" timestamp with time zone,
  "completed_at" timestamp with time zone,
  "last_practiced_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "english_user_progress_topic_id_english_grammar_topics_id_fk"
    FOREIGN KEY ("topic_id") REFERENCES "public"."english_grammar_topics"("id")
    ON DELETE cascade ON UPDATE no action,
  CONSTRAINT "english_user_progress_completed_count_check" CHECK ("completed_count" >= 0),
  CONSTRAINT "english_user_progress_total_count_check" CHECK ("total_exercise_count" >= 0),
  CONSTRAINT "english_user_progress_first_attempt_count_check" CHECK ("correct_first_attempt_count" >= 0),
  CONSTRAINT "english_user_progress_attempt_count_check" CHECK ("attempt_count" >= 0),
  CONSTRAINT "english_user_progress_completed_total_check" CHECK ("completed_count" <= "total_exercise_count"),
  CONSTRAINT "english_user_progress_first_attempt_completed_check" CHECK ("correct_first_attempt_count" <= "completed_count"),
  CONSTRAINT "english_user_progress_attempt_completed_check" CHECK ("attempt_count" >= "completed_count"),
  CONSTRAINT "english_user_progress_exercise_ids_count_check" CHECK (cardinality("completed_exercise_ids") = "completed_count"),
  CONSTRAINT "english_user_progress_score_check" CHECK ("last_score" IS NULL OR ("last_score" >= 0 AND "last_score" <= 100)),
  CONSTRAINT "english_user_progress_completed_at_check" CHECK (("status" = 'completed' AND "completed_at" IS NOT NULL) OR ("status" <> 'completed' AND "completed_at" IS NULL))
);--> statement-breakpoint

CREATE TABLE "english_mistake_bank" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "owner_key" text DEFAULT 'default' NOT NULL,
  "topic_id" text,
  "source" "english_mistake_source" NOT NULL,
  "context_key" text NOT NULL,
  "exercise_id" text,
  "mistake_hash" text NOT NULL,
  "error_category" text NOT NULL,
  "original_text" text NOT NULL,
  "corrected_text" text NOT NULL,
  "explanation_uk" text,
  "status" "english_mistake_status" DEFAULT 'active' NOT NULL,
  "occurrence_count" integer DEFAULT 1 NOT NULL,
  "first_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
  "last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
  "mastered_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "english_mistake_bank_topic_id_english_grammar_topics_id_fk"
    FOREIGN KEY ("topic_id") REFERENCES "public"."english_grammar_topics"("id")
    ON DELETE set null ON UPDATE no action,
  CONSTRAINT "english_mistake_bank_occurrence_count_check" CHECK ("occurrence_count" > 0),
  CONSTRAINT "english_mistake_bank_mastered_at_check" CHECK (("status" = 'mastered' AND "mastered_at" IS NOT NULL) OR ("status" <> 'mastered' AND "mastered_at" IS NULL))
);--> statement-breakpoint

INSERT INTO "english_grammar_topics" (
  "id",
  "level",
  "title",
  "summary",
  "rule",
  "typical_errors",
  "exercise_types",
  "sort_order"
) VALUES (
  'b1_present_perfect_experience',
  'b1',
  '{"en":"Present Perfect for professional experience","uk":"Present Perfect для професійного досвіду"}'::jsonb,
  '{"en":"Describe experience or results that remain relevant now without naming a finished time.","uk":"Описуйте досвід або результати, які актуальні зараз, не називаючи завершений час у минулому."}'::jsonb,
  '{"formula":"have / has + past participle (V3)","markers":["already","yet","ever","never","since","for","recently"]}'::jsonb,
  '[{"incorrect":"I have tested it yesterday.","correct":"I tested it yesterday."}]'::jsonb,
  ARRAY['gap_fill', 'sentence_combining', 'proofreader'],
  10
) ON CONFLICT ("id") DO NOTHING;--> statement-breakpoint

CREATE INDEX "english_grammar_topics_level_active_idx"
ON "english_grammar_topics" USING btree ("level", "is_active", "sort_order");--> statement-breakpoint
CREATE UNIQUE INDEX "english_user_progress_owner_topic_uq"
ON "english_user_progress" USING btree ("owner_key", "topic_id");--> statement-breakpoint
CREATE INDEX "english_user_progress_owner_status_idx"
ON "english_user_progress" USING btree ("owner_key", "status");--> statement-breakpoint
CREATE INDEX "english_user_progress_owner_practiced_idx"
ON "english_user_progress" USING btree ("owner_key", "last_practiced_at");--> statement-breakpoint
CREATE UNIQUE INDEX "english_mistake_bank_owner_context_hash_uq"
ON "english_mistake_bank" USING btree ("owner_key", "source", "context_key", "mistake_hash");--> statement-breakpoint
CREATE INDEX "english_mistake_bank_owner_status_seen_idx"
ON "english_mistake_bank" USING btree ("owner_key", "status", "last_seen_at");--> statement-breakpoint
CREATE INDEX "english_mistake_bank_topic_status_idx"
ON "english_mistake_bank" USING btree ("topic_id", "status");
