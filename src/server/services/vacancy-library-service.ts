import { and, desc, eq, inArray, sql } from "drizzle-orm";

import { vacancySources } from "@/features/vacancies/types";
import { getDb } from "@/lib/db";
import { hiddenVacancies, savedVacancies, vacancies } from "@/lib/db/schema";
import { resolveOwnerKey } from "@/lib/auth/identity";
import { vacancyOwnedBy } from "@/server/services/vacancy-access";
import type { VacancySummary } from "@/server/services/vacancy-query-service";

function isMissingTableError(error: unknown) {
  if (!(error instanceof Error)) {
    return false;
  }

  return error.message.includes('relation "saved_vacancies" does not exist') || error.message.includes('relation "hidden_vacancies" does not exist') || error.message.includes("DATABASE_URL is not configured");
}

export async function saveVacancy(vacancyId: string, ownerKey?: string) {
  ownerKey = await resolveOwnerKey(ownerKey);
  const db = getDb();
  try {
    await db.insert(savedVacancies).values({ ownerKey, vacancyId }).onConflictDoNothing();
  } catch (error) {
    if (isMissingTableError(error)) return;
    throw error;
  }
}

export async function unsaveVacancy(vacancyId: string, ownerKey?: string) {
  ownerKey = await resolveOwnerKey(ownerKey);
  const db = getDb();
  try {
    await db.delete(savedVacancies).where(and(eq(savedVacancies.ownerKey, ownerKey), eq(savedVacancies.vacancyId, vacancyId)));
  } catch (error) {
    if (isMissingTableError(error)) return;
    throw error;
  }
}

export async function hideVacancy(vacancyId: string, ownerKey?: string) {
  ownerKey = await resolveOwnerKey(ownerKey);
  const db = getDb();
  try {
    await db.insert(hiddenVacancies).values({ ownerKey, vacancyId }).onConflictDoNothing();
  } catch (error) {
    if (isMissingTableError(error)) return;
    throw error;
  }
}

export async function unhideVacancy(vacancyId: string, ownerKey?: string) {
  ownerKey = await resolveOwnerKey(ownerKey);
  const db = getDb();
  try {
    await db.delete(hiddenVacancies).where(and(eq(hiddenVacancies.ownerKey, ownerKey), eq(hiddenVacancies.vacancyId, vacancyId)));
  } catch (error) {
    if (isMissingTableError(error)) return;
    throw error;
  }
}

export async function listSavedVacancyIds(ownerKey?: string) {
  ownerKey = await resolveOwnerKey(ownerKey);
  const db = getDb();
  try {
    const items = await db.select({ vacancyId: savedVacancies.vacancyId }).from(savedVacancies).where(eq(savedVacancies.ownerKey, ownerKey));
    return items.map((item) => item.vacancyId);
  } catch (error) {
    if (isMissingTableError(error)) return [];
    throw error;
  }
}

export async function listHiddenVacancyIds(ownerKey?: string) {
  ownerKey = await resolveOwnerKey(ownerKey);
  const db = getDb();
  try {
    const items = await db.select({ vacancyId: hiddenVacancies.vacancyId }).from(hiddenVacancies).where(eq(hiddenVacancies.ownerKey, ownerKey));
    return items.map((item) => item.vacancyId);
  } catch (error) {
    if (isMissingTableError(error)) return [];
    throw error;
  }
}

export async function isVacancyHidden(vacancyId: string, ownerKey?: string) {
  ownerKey = await resolveOwnerKey(ownerKey);
  const db = getDb();
  try {
    const [record] = await db
      .select({ vacancyId: hiddenVacancies.vacancyId })
      .from(hiddenVacancies)
      .where(and(eq(hiddenVacancies.ownerKey, ownerKey), eq(hiddenVacancies.vacancyId, vacancyId)))
      .limit(1);
    return Boolean(record);
  } catch (error) {
    if (isMissingTableError(error)) return false;
    throw error;
  }
}

export async function listSavedVacancies(ownerKey?: string) {
  ownerKey = await resolveOwnerKey(ownerKey);
  const db = getDb();
  try {
    const saved = await db.select({ vacancyId: savedVacancies.vacancyId }).from(savedVacancies).where(eq(savedVacancies.ownerKey, ownerKey)).orderBy(desc(savedVacancies.createdAt));
    if (saved.length === 0) return [];

    return await db.select().from(vacancies).where(and(vacancyOwnedBy(ownerKey), inArray(vacancies.id, saved.map((item) => item.vacancyId)), inArray(vacancies.source, [...vacancySources]))).orderBy(desc(vacancies.createdAt));
  } catch (error) {
    if (isMissingTableError(error)) return [];
    throw error;
  }
}

export async function listHiddenVacancies(ownerKey?: string) {
  ownerKey = await resolveOwnerKey(ownerKey);
  const db = getDb();
  try {
    const hidden = await db.select({ vacancyId: hiddenVacancies.vacancyId }).from(hiddenVacancies).where(eq(hiddenVacancies.ownerKey, ownerKey)).orderBy(desc(hiddenVacancies.createdAt));
    if (hidden.length === 0) return [];

    return await db.select().from(vacancies).where(and(vacancyOwnedBy(ownerKey), inArray(vacancies.id, hidden.map((item) => item.vacancyId)), inArray(vacancies.source, [...vacancySources]))).orderBy(desc(vacancies.createdAt));
  } catch (error) {
    if (isMissingTableError(error)) return [];
    throw error;
  }
}

export async function listHiddenVacancySummaries(ownerKey?: string): Promise<VacancySummary[]> {
  ownerKey = await resolveOwnerKey(ownerKey);
  const db = getDb();
  try {
    const hidden = await db
      .select({ vacancyId: hiddenVacancies.vacancyId })
      .from(hiddenVacancies)
      .where(eq(hiddenVacancies.ownerKey, ownerKey))
      .orderBy(desc(hiddenVacancies.createdAt));
    if (hidden.length === 0) return [];

    return await db
      .select({
        id: vacancies.id,
        source: vacancies.source,
        externalId: vacancies.externalId,
        title: vacancies.title,
        companyName: vacancies.companyName,
        description: sql<string>`left(${vacancies.description}, 1200)`,
        matchDescription: vacancies.description,
        vacancyUrl: vacancies.vacancyUrl,
        locationNormalized: vacancies.locationNormalized,
        salaryMin: vacancies.salaryMin,
        salaryMax: vacancies.salaryMax,
        salaryCurrency: vacancies.salaryCurrency,
        itDomain: vacancies.itDomain,
        subSpecialization: vacancies.subSpecialization,
        qaType: vacancies.qaType,
        experienceLevel: vacancies.experienceLevel,
        workFormat: vacancies.workFormat,
        isRelevant: vacancies.isRelevant,
        publishedAt: vacancies.publishedAt,
        discoveredAt: vacancies.discoveredAt,
        updatedAt: vacancies.updatedAt,
        rawSalary: sql<string | null>`${vacancies.sourcePayload}->>'salary'`,
        isNew: sql<boolean>`${vacancies.discoveredAt} >= now() - interval '24 hours'`,
      })
      .from(vacancies)
      .where(
        and(
          vacancyOwnedBy(ownerKey),
          inArray(
            vacancies.id,
            hidden.map((item) => item.vacancyId)
          ),
          inArray(vacancies.source, [...vacancySources])
        )
      )
      .orderBy(desc(vacancies.createdAt));
  } catch (error) {
    if (isMissingTableError(error)) return [];
    throw error;
  }
}
