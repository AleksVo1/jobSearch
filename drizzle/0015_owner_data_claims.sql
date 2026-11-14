CREATE TABLE "owner_data_claims" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "source_owner_key" text NOT NULL,
  "target_owner_key" text NOT NULL,
  "claimed_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX "owner_data_claims_source_owner_uq"
ON "owner_data_claims" USING btree ("source_owner_key");--> statement-breakpoint
CREATE INDEX "owner_data_claims_target_owner_idx"
ON "owner_data_claims" USING btree ("target_owner_key");
