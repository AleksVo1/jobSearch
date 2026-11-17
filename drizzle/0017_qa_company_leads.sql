CREATE TYPE "public"."company_lead_status" AS ENUM('new', 'contacted', 'replied', 'not_interested');--> statement-breakpoint
CREATE TABLE "companies" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "name" text NOT NULL,
  "website" text NOT NULL,
  "email" text,
  "linkedin_url" text,
  "telegram_url" text,
  "description" text,
  "status" "company_lead_status" DEFAULT 'new' NOT NULL,
  "source_query" text,
  "source_url" text,
  "extracted_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX "companies_website_uq" ON "companies" USING btree ("website");--> statement-breakpoint
CREATE INDEX "companies_status_updated_idx" ON "companies" USING btree ("status","updated_at");
