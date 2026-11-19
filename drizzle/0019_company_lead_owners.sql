ALTER TABLE "companies" ADD COLUMN "owner_key" text DEFAULT 'default' NOT NULL;--> statement-breakpoint
DROP INDEX "companies_website_uq";--> statement-breakpoint
DROP INDEX "companies_status_updated_idx";--> statement-breakpoint
CREATE UNIQUE INDEX "companies_owner_website_uq" ON "companies" USING btree ("owner_key", "website");--> statement-breakpoint
CREATE INDEX "companies_owner_status_updated_idx" ON "companies" USING btree ("owner_key", "status", "updated_at");
