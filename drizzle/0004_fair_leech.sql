CREATE TYPE "public"."application_response_status" AS ENUM('no_response', 'recruiter_replied', 'screening', 'interview_scheduled', 'test_task', 'offer', 'rejected', 'withdrawn');--> statement-breakpoint
CREATE TABLE "applications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_key" text DEFAULT 'default' NOT NULL,
	"vacancy_id" uuid NOT NULL,
	"application_date" timestamp with time zone DEFAULT now() NOT NULL,
	"response_status" "application_response_status" DEFAULT 'no_response' NOT NULL,
	"response_date" timestamp with time zone,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "applications" ADD CONSTRAINT "applications_vacancy_id_vacancies_id_fk" FOREIGN KEY ("vacancy_id") REFERENCES "public"."vacancies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "applications_owner_vacancy_uq" ON "applications" USING btree ("owner_key","vacancy_id");--> statement-breakpoint
CREATE INDEX "applications_owner_application_date_idx" ON "applications" USING btree ("owner_key","application_date");--> statement-breakpoint
CREATE INDEX "applications_owner_status_idx" ON "applications" USING btree ("owner_key","response_status");--> statement-breakpoint
INSERT INTO "applications" ("owner_key", "vacancy_id", "application_date", "response_status", "created_at", "updated_at")
SELECT "owner_key", "vacancy_id", "created_at", 'no_response', "created_at", "created_at"
FROM "saved_vacancies"
ON CONFLICT ("owner_key", "vacancy_id") DO NOTHING;