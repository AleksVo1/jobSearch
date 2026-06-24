import { and, desc, eq, inArray } from "drizzle-orm";

import type { ApplicationResponseStatus } from "@/features/applications/constants";
import { getDb } from "@/lib/db";
import { applications, vacancies } from "@/lib/db/schema";

const DEFAULT_OWNER_KEY = "default";

function getErrorChain(error: unknown) {
  const chain: unknown[] = [];
  let current = error;

  while (current) {
    chain.push(current);

    if (
      typeof current === "object" &&
      current !== null &&
      "cause" in current
    ) {
      current = (current as { cause?: unknown }).cause;
      continue;
    }

    break;
  }

  return chain;
}

function isMissingApplicationsTableError(error: unknown) {
  return getErrorChain(error).some((item) => {
    if (!(item instanceof Error)) {
      return false;
    }

    const errorWithCode = item as Error & { code?: unknown };

    return (
      item.message.includes('relation "applications" does not exist') ||
      item.message.includes("DATABASE_URL is not configured") ||
      errorWithCode.code === "42P01"
    );
  });
}

export type ApplicationRecord = typeof applications.$inferSelect;
export type ApplicationWithVacancy = ApplicationRecord & {
  vacancy: typeof vacancies.$inferSelect;
};

export async function upsertApplication(
  input: {
    vacancyId: string;
    applicationDate: Date;
    responseStatus: ApplicationResponseStatus;
    responseDate?: Date | null;
    notes?: string | null;
  },
  ownerKey = DEFAULT_OWNER_KEY
) {
  const db = getDb();

  try {
    const [record] = await db
      .insert(applications)
      .values({
        ownerKey,
        vacancyId: input.vacancyId,
        applicationDate: input.applicationDate,
        responseStatus: input.responseStatus,
        responseDate: input.responseDate ?? null,
        notes: input.notes?.trim() ? input.notes.trim() : null,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [applications.ownerKey, applications.vacancyId],
        set: {
          applicationDate: input.applicationDate,
          responseStatus: input.responseStatus,
          responseDate: input.responseDate ?? null,
          notes: input.notes?.trim() ? input.notes.trim() : null,
          updatedAt: new Date(),
        },
      })
      .returning();

    return record ?? null;
  } catch (error) {
    if (isMissingApplicationsTableError(error)) {
      return null;
    }

    throw error;
  }
}

export async function removeApplication(vacancyId: string, ownerKey = DEFAULT_OWNER_KEY) {
  const db = getDb();

  try {
    await db
      .delete(applications)
      .where(
        and(
          eq(applications.ownerKey, ownerKey),
          eq(applications.vacancyId, vacancyId)
        )
      );
  } catch (error) {
    if (isMissingApplicationsTableError(error)) {
      return;
    }

    throw error;
  }
}

export async function getApplicationForVacancy(
  vacancyId: string,
  ownerKey = DEFAULT_OWNER_KEY
) {
  const db = getDb();

  try {
    const [record] = await db
      .select()
      .from(applications)
      .where(
        and(
          eq(applications.ownerKey, ownerKey),
          eq(applications.vacancyId, vacancyId)
        )
      )
      .limit(1);

    return record ?? null;
  } catch (error) {
    if (isMissingApplicationsTableError(error)) {
      return null;
    }

    throw error;
  }
}

export async function listAppliedVacancyIds(ownerKey = DEFAULT_OWNER_KEY) {
  const db = getDb();

  try {
    const rows = await db
      .select({ vacancyId: applications.vacancyId })
      .from(applications)
      .where(eq(applications.ownerKey, ownerKey));

    return rows.map((row) => row.vacancyId);
  } catch (error) {
    if (isMissingApplicationsTableError(error)) {
      return [];
    }

    throw error;
  }
}

export async function listApplicationsByVacancyIds(
  vacancyIds: string[],
  ownerKey = DEFAULT_OWNER_KEY
) {
  if (vacancyIds.length === 0) {
    return new Map<string, ApplicationRecord>();
  }

  const db = getDb();

  try {
    const rows = await db
      .select()
      .from(applications)
      .where(
        and(
          eq(applications.ownerKey, ownerKey),
          inArray(applications.vacancyId, vacancyIds)
        )
      );

    return new Map(rows.map((row) => [row.vacancyId, row]));
  } catch (error) {
    if (isMissingApplicationsTableError(error)) {
      return new Map<string, ApplicationRecord>();
    }

    throw error;
  }
}

export async function listApplications(ownerKey = DEFAULT_OWNER_KEY) {
  const db = getDb();

  try {
    const rows = await db
      .select({
        application: applications,
        vacancy: vacancies,
      })
      .from(applications)
      .innerJoin(vacancies, eq(applications.vacancyId, vacancies.id))
      .where(eq(applications.ownerKey, ownerKey))
      .orderBy(desc(applications.applicationDate), desc(applications.createdAt));

    return rows.map((row) => ({
      ...row.application,
      vacancy: row.vacancy,
    })) satisfies ApplicationWithVacancy[];
  } catch (error) {
    if (isMissingApplicationsTableError(error)) {
      return [];
    }

    throw error;
  }
}
