import { sql } from "drizzle-orm";

import { getDb } from "@/lib/db";

const OWNER_TABLES = [
  "application_pipeline_events",
  "application_submission_snapshots",
  "applications",
  "ats_checks",
  "cover_letters",
  "companies",
  "english_mistake_bank",
  "english_speaking_sessions",
  "english_user_progress",
  "hidden_vacancies",
  "hr_job_analyses",
  "hr_resume_tailor_previews",
  "hr_user_cases",
  "notifications",
  "resume_builder_documents",
  "resume_builder_exports",
  "resume_builder_imports",
  "resume_builder_versions",
  "resumes",
  "saved_vacancies",
] as const;

export async function claimOwnerData(sourceOwnerKey: string, targetOwnerKey: string) {
  if (!sourceOwnerKey || !targetOwnerKey || sourceOwnerKey === targetOwnerKey) return;
  const db = getDb();

  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${sourceOwnerKey}), hashtext(${targetOwnerKey}))`);
    await tx.execute(sql`
      create table if not exists "owner_data_claims" (
        "id" uuid primary key default gen_random_uuid() not null,
        "source_owner_key" text not null unique,
        "target_owner_key" text not null,
        "claimed_at" timestamp with time zone default now() not null
      )
    `);

    const existing = await tx.execute(sql`select "target_owner_key" from "owner_data_claims" where "source_owner_key" = ${sourceOwnerKey} limit 1`);
    if (existing.length) {
      if ((existing[0] as { target_owner_key: string }).target_owner_key !== targetOwnerKey) {
        throw new Error("Ці гостьові дані вже перенесено до іншого профілю.");
      }
      return;
    }

    for (const table of OWNER_TABLES) {
      const available = await tx.execute(sql`select to_regclass(${`public.${table}`}) as "table"`);
      if (!(available[0] as { table: string | null } | undefined)?.table) continue;
      await tx.execute(sql`update ${sql.identifier(table)} set "owner_key" = ${targetOwnerKey} where "owner_key" = ${sourceOwnerKey}`);
    }

    await tx.execute(sql`
      insert into "user_vacancies" ("owner_key", "vacancy_id")
      select ${targetOwnerKey}, "vacancy_id" from "user_vacancies" where "owner_key" = ${sourceOwnerKey}
      on conflict do nothing
    `);
    await tx.execute(sql`delete from "user_vacancies" where "owner_key" = ${sourceOwnerKey}`);
    await tx.execute(sql`
      insert into "user_vacancy_sources" ("owner_key", "source")
      select ${targetOwnerKey}, "source" from "user_vacancy_sources" where "owner_key" = ${sourceOwnerKey}
      on conflict do nothing
    `);
    await tx.execute(sql`delete from "user_vacancy_sources" where "owner_key" = ${sourceOwnerKey}`);
    await tx.execute(sql`insert into "owner_data_claims" ("source_owner_key", "target_owner_key") values (${sourceOwnerKey}, ${targetOwnerKey})`);
  });
}
