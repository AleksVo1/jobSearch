import { and, desc, eq, inArray } from "drizzle-orm";

import { vacancySources } from "@/features/vacancies/types";
import { getDb } from "@/lib/db";
import { hiddenVacancies, savedVacancies, vacancies } from "@/lib/db/schema";
import { resolveOwnerKey } from "@/server/services/owner-key-service";

function isMissingTableError(error: unknown) {
  if (!(error instanceof Error)) {
    return false;
  }

  return error.message.includes('relation "saved_vacancies" does not exist') || error.message.includes('relation "hidden_vacancies" does not exist') || error.message.includes("DATABASE_URL is not configured");
}

export async function saveVacancy(vacancyId: string, ownerKey?: string) {
  const db = getDb();
  const resolvedOwnerKey = await resolveOwnerKey(ownerKey);
  try {
    await db.insert(savedVacancies).values({ ownerKey: resolvedOwnerKey, vacancyId }).onConflictDoNothing();
  } catch (error) {
    if (isMissingTableError(error)) return;
    throw error;
  }
}

export async function unsaveVacancy(vacancyId: string, ownerKey?: string) {
  const db = getDb();
  const resolvedOwnerKey = await resolveOwnerKey(ownerKey);
  try {
    await db.delete(savedVacancies).where(and(eq(savedVacancies.ownerKey, resolvedOwnerKey), eq(savedVacancies.vacancyId, vacancyId)));
  } catch (error) {
    if (isMissingTableError(error)) return;
    throw error;
  }
}

export async function hideVacancy(vacancyId: string, ownerKey?: string) {
  const db = getDb();
  const resolvedOwnerKey = await resolveOwnerKey(ownerKey);
  try {
    await db.insert(hiddenVacancies).values({ ownerKey: resolvedOwnerKey, vacancyId }).onConflictDoNothing();
  } catch (error) {
    if (isMissingTableError(error)) return;
    throw error;
  }
}

export async function unhideVacancy(vacancyId: string, ownerKey?: string) {
  const db = getDb();
  const resolvedOwnerKey = await resolveOwnerKey(ownerKey);
  try {
    await db.delete(hiddenVacancies).where(and(eq(hiddenVacancies.ownerKey, resolvedOwnerKey), eq(hiddenVacancies.vacancyId, vacancyId)));
  } catch (error) {
    if (isMissingTableError(error)) return;
    throw error;
  }
}

export async function listSavedVacancyIds(ownerKey?: string) {
  const db = getDb();
  const resolvedOwnerKey = await resolveOwnerKey(ownerKey);
  try {
    const items = await db.select({ vacancyId: savedVacancies.vacancyId }).from(savedVacancies).where(eq(savedVacancies.ownerKey, resolvedOwnerKey));
    return items.map((item) => item.vacancyId);
  } catch (error) {
    if (isMissingTableError(error)) return [];
    throw error;
  }
}

export async function listHiddenVacancyIds(ownerKey?: string) {
  const db = getDb();
  const resolvedOwnerKey = await resolveOwnerKey(ownerKey);
  try {
    const items = await db.select({ vacancyId: hiddenVacancies.vacancyId }).from(hiddenVacancies).where(eq(hiddenVacancies.ownerKey, resolvedOwnerKey));
    return items.map((item) => item.vacancyId);
  } catch (error) {
    if (isMissingTableError(error)) return [];
    throw error;
  }
}

export async function getVacancyLibraryState(vacancyId: string, ownerKey?: string) {
  const resolvedOwnerKey = await resolveOwnerKey(ownerKey);
  const [savedIds, hiddenIds] = await Promise.all([listSavedVacancyIds(resolvedOwnerKey), listHiddenVacancyIds(resolvedOwnerKey)]);
  return { isSaved: savedIds.includes(vacancyId), isHidden: hiddenIds.includes(vacancyId) };
}

export async function listSavedVacancies(ownerKey?: string) {
  const db = getDb();
  const resolvedOwnerKey = await resolveOwnerKey(ownerKey);
  try {
    const saved = await db.select({ vacancyId: savedVacancies.vacancyId }).from(savedVacancies).where(eq(savedVacancies.ownerKey, resolvedOwnerKey)).orderBy(desc(savedVacancies.createdAt));
    if (saved.length === 0) return [];

    return await db.select().from(vacancies).where(and(inArray(vacancies.id, saved.map((item) => item.vacancyId)), inArray(vacancies.source, [...vacancySources]))).orderBy(desc(vacancies.createdAt));
  } catch (error) {
    if (isMissingTableError(error)) return [];
    throw error;
  }
}

export async function listHiddenVacancies(ownerKey?: string) {
  const db = getDb();
  const resolvedOwnerKey = await resolveOwnerKey(ownerKey);
  try {
    const hidden = await db.select({ vacancyId: hiddenVacancies.vacancyId }).from(hiddenVacancies).where(eq(hiddenVacancies.ownerKey, resolvedOwnerKey)).orderBy(desc(hiddenVacancies.createdAt));
    if (hidden.length === 0) return [];

    return await db.select().from(vacancies).where(and(inArray(vacancies.id, hidden.map((item) => item.vacancyId)), inArray(vacancies.source, [...vacancySources]))).orderBy(desc(vacancies.createdAt));
  } catch (error) {
    if (isMissingTableError(error)) return [];
    throw error;
  }
}
