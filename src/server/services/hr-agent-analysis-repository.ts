import { sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { HR_RECRUITING_VERSION, type HrJobXray } from "@/features/hr-agent/recruiting";
import { resolveOwnerKey } from "@/lib/auth/identity";

let schemaReady: Promise<void> | undefined;
async function ensureSchema() {
  if (!schemaReady) schemaReady = (async () => {
    await getDb().execute(sql`CREATE TABLE IF NOT EXISTS "hr_job_analyses" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "owner_key" text DEFAULT 'default' NOT NULL,
      "vacancy_id" uuid NOT NULL REFERENCES "vacancies"("id") ON DELETE cascade,
      "input_hash" text NOT NULL,
      "prompt_version" text NOT NULL,
      "analysis" jsonb NOT NULL,
      "created_at" timestamp with time zone DEFAULT now() NOT NULL
    )`);
    await getDb().execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS "hr_job_analyses_owner_hash_uq" ON "hr_job_analyses" ("owner_key", "input_hash")`);
  })().catch(error => { schemaReady = undefined; throw error; });
  await schemaReady;
}

export async function getStoredHrJobAnalysis(inputHash: string): Promise<HrJobXray | null> {
  const ownerKey = await resolveOwnerKey();
  await ensureSchema();
  const rows = await getDb().execute(sql`SELECT "analysis" FROM "hr_job_analyses" WHERE "owner_key" = ${ownerKey} AND "input_hash" = ${inputHash} AND "prompt_version" = ${HR_RECRUITING_VERSION} ORDER BY "created_at" DESC LIMIT 1`);
  const analysis = (rows[0] as { analysis?: HrJobXray } | undefined)?.analysis;
  if (!analysis || analysis.inputHash !== inputHash || analysis.promptVersion !== HR_RECRUITING_VERSION || !Array.isArray(analysis.criteria)) return null;
  return analysis;
}

export async function storeHrJobAnalysis(analysis: HrJobXray) {
  const ownerKey = await resolveOwnerKey();
  if (!analysis.vacancy.id) return;
  await ensureSchema();
  await getDb().execute(sql`INSERT INTO "hr_job_analyses" ("id", "owner_key", "vacancy_id", "input_hash", "prompt_version", "analysis") VALUES (${analysis.id}, ${ownerKey}, ${analysis.vacancy.id}, ${analysis.inputHash}, ${HR_RECRUITING_VERSION}, ${JSON.stringify(analysis)}::jsonb) ON CONFLICT ("owner_key", "input_hash") DO UPDATE SET "analysis" = EXCLUDED."analysis"`);
}
