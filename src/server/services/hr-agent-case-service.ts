import { and, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";

import { caseInputSchema, caseUpdateInputSchema, type HrCaseInput, type HrCaseUpdateInput, type HrUserCase } from "@/features/hr-agent/cases";
import { getDb } from "@/lib/db";
import { hrUserCases } from "@/lib/db/schema";
import { resolveOwnerKey } from "@/lib/auth/identity";

let schemaReady: Promise<void> | undefined;

async function ensureCaseSchema() {
  if (!schemaReady) {
    schemaReady = (async () => {
      const db = getDb();
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS "hr_user_cases" (
          "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
          "owner_key" text DEFAULT 'default' NOT NULL,
          "title" text NOT NULL,
          "category" text NOT NULL,
          "situation" text NOT NULL,
          "action" text NOT NULL,
          "result" text NOT NULL,
          "keywords" text[] DEFAULT '{}'::text[] NOT NULL,
          "created_at" timestamp with time zone DEFAULT now() NOT NULL,
          "updated_at" timestamp with time zone DEFAULT now() NOT NULL
        )
      `);
      await db.execute(sql`
        DO $$
        BEGIN
          IF EXISTS (
            SELECT 1 FROM pg_constraint WHERE conname = 'hr_user_cases_category_check'
          ) THEN
            ALTER TABLE "hr_user_cases" DROP CONSTRAINT "hr_user_cases_category_check";
          END IF;
        EXCEPTION
          WHEN undefined_table THEN NULL;
        END
        $$;
      `);
      await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS "hr_user_cases_owner_id_uq" ON "hr_user_cases" ("owner_key", "id")`);
      await db.execute(sql`CREATE INDEX IF NOT EXISTS "hr_user_cases_owner_updated_idx" ON "hr_user_cases" ("owner_key", "updated_at")`);
    })().catch(error => { schemaReady = undefined; throw error; });
  }
  await schemaReady;
}

function mapCase(row: typeof hrUserCases.$inferSelect): HrUserCase {
  return { ...caseInputSchema.parse(rowFields(row)), id: row.id, createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString() };
}

function rowFields(row: typeof hrUserCases.$inferSelect) {
  return { title: row.title, category: row.category, situation: row.situation, action: row.action, result: row.result, keywords: row.keywords };
}

export async function listHrUserCases(): Promise<HrUserCase[]> {
  const ownerKey = await resolveOwnerKey();
  await ensureCaseSchema();
  const rows = await getDb().select().from(hrUserCases).where(eq(hrUserCases.ownerKey, ownerKey)).orderBy(desc(hrUserCases.updatedAt), desc(hrUserCases.id)).limit(200);
  return rows.map(mapCase);
}

export async function getHrUserCase(id: string): Promise<HrUserCase | null> {
  const ownerKey = await resolveOwnerKey();
  const validId = z.string().uuid().parse(id);
  await ensureCaseSchema();
  const [row] = await getDb().select().from(hrUserCases).where(and(eq(hrUserCases.ownerKey, ownerKey), eq(hrUserCases.id, validId))).limit(1);
  return row ? mapCase(row) : null;
}

export async function createHrUserCase(input: HrCaseInput): Promise<HrUserCase> {
  const ownerKey = await resolveOwnerKey();
  const valid = caseInputSchema.parse(input);
  await ensureCaseSchema();
  const [row] = await getDb().insert(hrUserCases).values({ ...valid, ownerKey }).returning();
  if (!row) throw new Error("HR_CASE_SAVE_FAILED");
  return mapCase(row);
}

export async function updateHrUserCase(id: string, input: HrCaseUpdateInput): Promise<HrUserCase | null> {
  const ownerKey = await resolveOwnerKey();
  const validId = z.string().uuid().parse(id);
  const valid = caseUpdateInputSchema.parse(input);
  await ensureCaseSchema();
  const [row] = await getDb().update(hrUserCases).set({ ...valid, updatedAt: new Date() }).where(and(eq(hrUserCases.ownerKey, ownerKey), eq(hrUserCases.id, validId))).returning();
  return row ? mapCase(row) : null;
}

export async function deleteHrUserCase(id: string): Promise<boolean> {
  const ownerKey = await resolveOwnerKey();
  const validId = z.string().uuid().parse(id);
  await ensureCaseSchema();
  const rows = await getDb().delete(hrUserCases).where(and(eq(hrUserCases.ownerKey, ownerKey), eq(hrUserCases.id, validId))).returning({ id: hrUserCases.id });
  return rows.length > 0;
}
