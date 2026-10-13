import { sql } from "drizzle-orm";
import { getDb } from "@/lib/db";

// Saved entries are legacy applications, so protect them as well.
// Use first-seen time only when the publisher did not supply a date.
export const expiredVacanciesCondition = sql`
  coalesce(v.published_at, v.created_at) < now() - interval '1 month'
  and not exists (select 1 from applications a where a.vacancy_id = v.id)
  and not exists (select 1 from saved_vacancies s where s.vacancy_id = v.id)
`;

export async function deleteExpiredVacancies() {
  return getDb().transaction(async (tx) => {
    // Prevent a concurrent application from being inserted between the age check
    // and deletion (application foreign keys otherwise cascade on delete).
    await tx.execute(sql`lock table applications, saved_vacancies in share row exclusive mode`);
    const deleted = await tx.execute(sql`
      delete from vacancies v where ${expiredVacanciesCondition} returning v.id
    `);
    return deleted.length;
  });
}
