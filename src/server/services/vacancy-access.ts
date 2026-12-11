import { and, eq, exists, notLike, sql } from "drizzle-orm";

import type { VacancySource } from "@/features/vacancies/types";
import { getDb } from "@/lib/db";
import { userVacancies, userVacancySources, vacancies } from "@/lib/db/schema";

export function vacancyOwnedBy(ownerKey: string) {
  if (ownerKey === "default") return sql`false`;
  return exists(getDb().select({ id: userVacancies.vacancyId }).from(userVacancies)
    .where(and(eq(userVacancies.ownerKey, ownerKey), eq(userVacancies.vacancyId, vacancies.id))));
}

export async function addSourceToPersonalFeed(ownerKey: string, source: VacancySource) {
  if (ownerKey === "default") throw new Error("A personal workspace is required.");
  const db = getDb();
  await db.transaction(async (tx) => {
    await tx.insert(userVacancySources).values({ ownerKey, source }).onConflictDoNothing();
    await tx.insert(userVacancies).select(
      tx.select({ ownerKey: sql<string>`${ownerKey}::text`.as("owner_key"), vacancyId: vacancies.id })
        .from(vacancies).where(and(eq(vacancies.source, source), notLike(vacancies.externalId, "manual-%")))
    ).onConflictDoNothing();
  });
}

export async function refreshSubscribedVacancies(source: VacancySource) {
  const db = getDb();
  await db.insert(userVacancies).select(
    db.select({ ownerKey: userVacancySources.ownerKey, vacancyId: vacancies.id })
      .from(userVacancySources).innerJoin(vacancies, eq(vacancies.source, userVacancySources.source))
      .where(and(eq(userVacancySources.source, source), notLike(vacancies.externalId, "manual-%")))
  ).onConflictDoNothing();
}
