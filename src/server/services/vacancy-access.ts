import { and, eq, exists, notLike, sql } from "drizzle-orm";

import { userSearchPreferences } from "@/lib/db/schema";
import type { SQL } from "drizzle-orm";
import { inArray, or } from "drizzle-orm";
import { IT_STACK_MAP } from "@/features/vacancies/domains";
import type { ItDomain } from "@/features/vacancies/types";

import type { VacancySource } from "@/features/vacancies/types";
import { getDb } from "@/lib/db";
import { userVacancies, userVacancySources, vacancies } from "@/lib/db/schema";

export function vacancyOwnedBy(ownerKey: string) {
  if (ownerKey === "default") return sql`false`;
  return exists(getDb().select({ id: userVacancies.vacancyId }).from(userVacancies)
    .where(and(eq(userVacancies.ownerKey, ownerKey), eq(userVacancies.vacancyId, vacancies.id))));
}

/** OR between directions, OR between stacks in the same direction. */
export function vacancyDirectionScope(domains?: readonly ItDomain[], stacks: readonly string[] = []): SQL | undefined {
  if (domains === undefined) return undefined;
  if (!domains.length) return sql`false`;
  if (!stacks.length) return inArray(vacancies.itDomain, [...domains]);
  const clauses = domains.map((domain) => {
    const domainStacks = stacks.filter(stack => Object.hasOwn(IT_STACK_MAP, stack) && IT_STACK_MAP[stack].domain === domain);
    const direction = eq(vacancies.itDomain, domain);
    return domainStacks.length
      ? and(direction, inArray(vacancies.subSpecialization, domainStacks))
      : direction;
  });
  return or(...clauses);
}

export async function addSourceToPersonalFeed(
  ownerKey: string,
  source: VacancySource,
  scope?: { domains: readonly ItDomain[]; stacks?: readonly string[] },
) {
  if (ownerKey === "default") throw new Error("A personal workspace is required.");
  const db = getDb();
  await db.transaction(async (tx) => {
    await tx.insert(userVacancySources).values({ ownerKey, source }).onConflictDoNothing();
    await tx.insert(userVacancies).select(
      tx.select({ ownerKey: sql<string>`${ownerKey}::text`.as("owner_key"), vacancyId: vacancies.id })
        .from(vacancies).where(and(
          eq(vacancies.source, source),
          notLike(vacancies.externalId, "manual-%"),
          // Link only what matches this account's saved directions, not the whole shared catalogue.
          scope ? vacancyDirectionScope(scope.domains, scope.stacks) : undefined,
        ))
    ).onConflictDoNothing();
  });
}

export async function refreshSubscribedVacancies(source: VacancySource) {
  const db = getDb();
  await db.insert(userVacancies).select(
    db.select({ ownerKey: userVacancySources.ownerKey, vacancyId: vacancies.id })
      .from(userVacancySources)
      .innerJoin(vacancies, eq(vacancies.source, userVacancySources.source))
      .innerJoin(userSearchPreferences, eq(userSearchPreferences.ownerKey, userVacancySources.ownerKey))
      .where(and(
        eq(userVacancySources.source, source),
        notLike(vacancies.externalId, "manual-%"),
        // Each subscriber only receives vacancies from their own saved directions.
        sql`${vacancies.itDomain} = any(${userSearchPreferences.selectedDomains})`,
      ))
  ).onConflictDoNothing();
}
