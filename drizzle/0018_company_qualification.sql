ALTER TABLE "companies" ADD COLUMN "qualification" text DEFAULT 'review' NOT NULL;--> statement-breakpoint
ALTER TABLE "companies" ADD COLUMN "match_evidence" text;--> statement-breakpoint
ALTER TABLE "companies" ADD COLUMN "region_evidence" text;--> statement-breakpoint
ALTER TABLE "companies" ADD CONSTRAINT "companies_qualification_check" CHECK ("qualification" IN ('matched', 'review'));
