import { getTableColumns, getTableName, sql } from "drizzle-orm";

import { getDb } from "@/lib/db";
import {
  applicationPipelineEvents, applicationSubmissionSnapshots, companies, coverLetters,
  englishMistakeBank, englishUserProgress, hiddenVacancies, hrJobAnalyses,
  notifications, savedVacancies,
} from "@/lib/db/schema";

// These records have owner-scoped unique keys and no inbound foreign keys.
// Existing account records win on conflict; other guest records are copied intact.
const MERGE_TABLES = [
  applicationPipelineEvents, applicationSubmissionSnapshots, companies, coverLetters,
  englishMistakeBank, englishUserProgress, hiddenVacancies, hrJobAnalyses,
  notifications, savedVacancies,
];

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
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${sourceOwnerKey}))`);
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

    const availableTables = new Set<string>();
    for (const table of OWNER_TABLES) {
      const available = await tx.execute(sql`select to_regclass(${`public.${table}`}) as "table"`);
      if (!(available[0] as { table: string | null } | undefined)?.table) continue;
      availableTables.add(table);
    }

    // Keep copy/delete atomic against concurrent writes, including newly inserted guest rows.
    if (availableTables.size) {
      await tx.execute(sql`lock table ${sql.join([...availableTables].map(name => sql.identifier(name)), sql`, `)} in share row exclusive mode`);
    }
    if (availableTables.has("applications")) {
      for (const table of ["application_pipeline_events", "application_submission_snapshots"]) {
        if (!availableTables.has(table)) continue;
        await tx.execute(sql`
          update ${sql.identifier(table)} as child set "application_id" = target.id
          from applications as source, applications as target
          where source.owner_key = ${sourceOwnerKey}
            and target.owner_key = ${targetOwnerKey}
            and source.vacancy_id = target.vacancy_id
            and child.application_id = source.id
        `);
      }
      await tx.execute(sql`
        delete from applications as source using applications as target
        where source.owner_key = ${sourceOwnerKey}
          and target.owner_key = ${targetOwnerKey}
          and source.vacancy_id = target.vacancy_id
      `);
    }

    for (const table of MERGE_TABLES) {
      const name = getTableName(table);
      if (!availableTables.has(name)) continue;
      const columns = Object.values(getTableColumns(table));
      await tx.execute(sql`
        insert into ${sql.identifier(name)} (${sql.join(columns.map(column => sql.identifier(column.name)), sql`, `)})
        select ${sql.join(columns.map(column =>
          column.name === "owner_key" ? sql`${targetOwnerKey}`
            : column.name === "id" ? sql`gen_random_uuid()` : sql.identifier(column.name)
        ), sql`, `)}
        from ${sql.identifier(name)} where owner_key = ${sourceOwnerKey}
        on conflict do nothing
      `);
      await tx.execute(sql`delete from ${sql.identifier(name)} where owner_key = ${sourceOwnerKey}`);
      availableTables.delete(name);
    }

    for (const table of availableTables) {
      await tx.execute(sql`update ${sql.identifier(table)} set "owner_key" = ${targetOwnerKey} where "owner_key" = ${sourceOwnerKey}`);
    }

    await tx.execute(sql`lock table "user_vacancies", "user_vacancy_sources" in share row exclusive mode`);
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
