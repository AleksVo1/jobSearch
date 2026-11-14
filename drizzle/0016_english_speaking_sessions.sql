CREATE TABLE "english_speaking_sessions" (
  "id" uuid PRIMARY KEY NOT NULL,
  "owner_key" text NOT NULL,
  "role_id" text NOT NULL,
  "question_index" integer NOT NULL,
  "question" text NOT NULL,
  "grammar_target" text NOT NULL,
  "transcript" text NOT NULL,
  "overall_cefr" text NOT NULL,
  "grammar_score" integer NOT NULL,
  "fluency_score" integer NOT NULL,
  "vocabulary_score" integer NOT NULL,
  "relevance_score" integer NOT NULL,
  "metrics" jsonb NOT NULL,
  "feedback" jsonb NOT NULL,
  "model" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "english_speaking_sessions_question_index_check" CHECK ("english_speaking_sessions"."question_index" >= 0),
  CONSTRAINT "english_speaking_sessions_grammar_score_check" CHECK ("english_speaking_sessions"."grammar_score" >= 0 AND "english_speaking_sessions"."grammar_score" <= 100),
  CONSTRAINT "english_speaking_sessions_fluency_score_check" CHECK ("english_speaking_sessions"."fluency_score" >= 0 AND "english_speaking_sessions"."fluency_score" <= 100),
  CONSTRAINT "english_speaking_sessions_vocabulary_score_check" CHECK ("english_speaking_sessions"."vocabulary_score" >= 0 AND "english_speaking_sessions"."vocabulary_score" <= 100),
  CONSTRAINT "english_speaking_sessions_relevance_score_check" CHECK ("english_speaking_sessions"."relevance_score" >= 0 AND "english_speaking_sessions"."relevance_score" <= 100)
);--> statement-breakpoint
CREATE INDEX "english_speaking_sessions_owner_created_idx" ON "english_speaking_sessions" USING btree ("owner_key", "created_at");--> statement-breakpoint
CREATE INDEX "english_speaking_sessions_owner_role_idx" ON "english_speaking_sessions" USING btree ("owner_key", "role_id", "created_at");
