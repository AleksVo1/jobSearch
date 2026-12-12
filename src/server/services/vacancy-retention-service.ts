import { sql } from "drizzle-orm";
import { getDb } from "@/lib/db";

// Saved entries are legacy applications, so protect them as well.
// Use first-seen time only when the publisher did not supply a date.
export const expiredVacanciesCondition = sql`
  coalesce(v.published_at, v.created_at) < now() - interval '1 month'
  and not exists (select 1 from applications a where a.vacancy_id = v.id)
  and not exists (select 1 from saved_vacancies s where s.vacancy_id = v.id)
`;

const RETENTION_ADVISORY_LOCK_KEY = 748291042;

export async function deleteExpiredVacancies() {
  const db = getDb();

  // Fast read-only pre-check avoids taking any write lock when nothing has expired.
  const candidates = await db.execute(sql`
    select 1 from vacancies v where ${expiredVacanciesCondition} limit 1
  `);
  if (candidates.length === 0) {
    return 0;
  }

  return db.transaction(async (tx) => {
    const lockRows = (await tx.execute(
      sql`select pg_try_advisory_xact_lock(${RETENTION_ADVISORY_LOCK_KEY}) as acquired`
    )) as unknown as Array<{ acquired: boolean }>;
    if (!lockRows[0]?.acquired) {
      return 0;
    }

    await tx.execute(sql`set local lock_timeout = '3s'`);
    // Prevent a concurrent application from being inserted between the age check
    // and deletion (application foreign keys otherwise cascade on delete).
    try {
      await tx.execute(sql`lock table applications, saved_vacancies in share row exclusive mode`);
    } catch {
      // Skip cleanup if user writes currently hold locks; next sync will retry.
      return 0;
    }

    const deleted = await tx.execute(sql`
      delete from vacancies v where ${expiredVacanciesCondition} returning v.id
    `);
    return deleted.length;
  });
}
