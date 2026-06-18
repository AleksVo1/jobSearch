import { and, desc, eq, inArray } from "drizzle-orm";

import { getDb } from "@/lib/db";
import {
  hiddenVacancies,
  savedVacancies,
  vacancies,
} from "@/lib/db/schema";

const DEFAULT_OWNER_KEY = "default";

function isMissingTableError(error: unknown) {
  if (!(error instanceof Error)) {
    return false;
  }

  return (
    error.message.includes('relation "saved_vacancies" does not exist') ||
    error.message.includes('relation "hidden_vacancies" does not exist') ||
    error.message.includes("DATABASE_URL is not configured")
  );
}

export async function saveVacancy(vacancyId: string, ownerKey = DEFAULT_OWNER_KEY) {
  const db = getDb();

  try {
    await db
      .insert(savedVacancies)
      .values({
        ownerKey,
        vacancyId,
      })
      .onConflictDoNothing();
  } catch (error) {
    if (isMissingTableError(error)) {
      return;
    }

    throw error;
  }
}

export async function unsaveVacancy(
  vacancyId: string,
  ownerKey = DEFAULT_OWNER_KEY
) {
  const db = getDb();

  try {
    await db
      .delete(savedVacancies)
      .where(
        and(
          eq(savedVacancies.ownerKey, ownerKey),
          eq(savedVacancies.vacancyId, vacancyId)
        )
      );
  } catch (error) {
    if (isMissingTableError(error)) {
      return;
    }

    throw error;
  }
}

export async function hideVacancy(vacancyId: string, ownerKey = DEFAULT_OWNER_KEY) {
  const db = getDb();

  try {
    await db
      .insert(hiddenVacancies)
      .values({
        ownerKey,
        vacancyId,
      })
      .onConflictDoNothing();
  } catch (error) {
    if (isMissingTableError(error)) {
      return;
    }

    throw error;
  }
}

export async function unhideVacancy(
  vacancyId: string,
  ownerKey = DEFAULT_OWNER_KEY
) {
  const db = getDb();

  try {
    await db
      .delete(hiddenVacancies)
      .where(
        and(
          eq(hiddenVacancies.ownerKey, ownerKey),
          eq(hiddenVacancies.vacancyId, vacancyId)
        )
      );
  } catch (error) {
    if (isMissingTableError(error)) {
      return;
    }

    throw error;
  }
}

export async function listSavedVacancyIds(ownerKey = DEFAULT_OWNER_KEY) {
  const db = getDb();

  try {
    const items = await db
      .select({ vacancyId: savedVacancies.vacancyId })
      .from(savedVacancies)
      .where(eq(savedVacancies.ownerKey, ownerKey));

    return items.map((item) => item.vacancyId);
  } catch (error) {
    if (isMissingTableError(error)) {
      return [];
    }

    throw error;
  }
}

export async function listHiddenVacancyIds(ownerKey = DEFAULT_OWNER_KEY) {
  const db = getDb();

  try {
    const items = await db
      .select({ vacancyId: hiddenVacancies.vacancyId })
      .from(hiddenVacancies)
      .where(eq(hiddenVacancies.ownerKey, ownerKey));

    return items.map((item) => item.vacancyId);
  } catch (error) {
    if (isMissingTableError(error)) {
      return [];
    }

    throw error;
  }
}

export async function getVacancyLibraryState(
  vacancyId: string,
  ownerKey = DEFAULT_OWNER_KEY
) {
  const [savedIds, hiddenIds] = await Promise.all([
    listSavedVacancyIds(ownerKey),
    listHiddenVacancyIds(ownerKey),
  ]);

  return {
    isSaved: savedIds.includes(vacancyId),
    isHidden: hiddenIds.includes(vacancyId),
  };
}

export async function listSavedVacancies(ownerKey = DEFAULT_OWNER_KEY) {
  const db = getDb();

  try {
    const saved = await db
      .select({ vacancyId: savedVacancies.vacancyId })
      .from(savedVacancies)
      .where(eq(savedVacancies.ownerKey, ownerKey))
      .orderBy(desc(savedVacancies.createdAt));

    if (saved.length === 0) {
      return [];
    }

    return await db
      .select()
      .from(vacancies)
      .where(
        inArray(
          vacancies.id,
          saved.map((item) => item.vacancyId)
        )
      )
      .orderBy(desc(vacancies.createdAt));
  } catch (error) {
    if (isMissingTableError(error)) {
      return [];
    }

    throw error;
  }
}

export async function listHiddenVacancies(ownerKey = DEFAULT_OWNER_KEY) {
  const db = getDb();

  try {
    const hidden = await db
      .select({ vacancyId: hiddenVacancies.vacancyId })
      .from(hiddenVacancies)
      .where(eq(hiddenVacancies.ownerKey, ownerKey))
      .orderBy(desc(hiddenVacancies.createdAt));

    if (hidden.length === 0) {
      return [];
    }

    return await db
      .select()
      .from(vacancies)
      .where(
        inArray(
          vacancies.id,
          hidden.map((item) => item.vacancyId)
        )
      )
      .orderBy(desc(vacancies.createdAt));
  } catch (error) {
    if (isMissingTableError(error)) {
      return [];
    }

    throw error;
  }
}
