CREATE TYPE "public"."qa_knowledge_base_level" AS ENUM(
  'junior',
  'middle',
  'senior'
);--> statement-breakpoint

ALTER TABLE "qa_questions"
ADD COLUMN "level" "qa_knowledge_base_level" DEFAULT 'middle' NOT NULL;--> statement-breakpoint

CREATE INDEX "qa_questions_owner_level_idx"
ON "qa_questions" USING btree ("owner_key", "level");
