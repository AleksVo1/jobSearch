import { and, desc, eq, inArray } from "drizzle-orm";

import type { ApplicationResponseStatus } from "@/features/applications/constants";
import { getDb } from "@/lib/db";
import { applications, savedVacancies, vacancies } from "@/lib/db/schema";
import { resolveOwnerKey } from "@/server/services/owner-key-service";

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
    const message = item.message.toLowerCase();

    return (
      message.includes('relation "applications" does not exist') ||
      message.includes("database_url is not configured") ||
      message.includes('type "application_response_status" does not exist') ||
      message.includes('column "application_date" does not exist') ||
      message.includes('column "response_status" does not exist') ||
      message.includes('column "response_date" does not exist') ||
      message.includes('column "notes" does not exist') ||
      errorWithCode.code === "42P01" ||
      errorWithCode.code === "42703" ||
      errorWithCode.code === "42704"
    );
  });
}

function isMissingSavedVacanciesTableError(error: unknown) {
  return getErrorChain(error).some((item) => {
    if (!(item instanceof Error)) {
      return false;
    }

    const errorWithCode = item as Error & { code?: unknown };

    return (
      item.message.includes('relation "saved_vacancies" does not exist') ||
      item.message.includes("DATABASE_URL is not configured") ||
      errorWithCode.code === "42P01"
    );
  });
}

export type ApplicationRecord = typeof applications.$inferSelect;
export type ApplicationWithVacancy = ApplicationRecord & {
  vacancy: typeof vacancies.$inferSelect;
};

function buildFallbackApplication(
  saved: typeof savedVacancies.$inferSelect
): ApplicationRecord {
  return {
    id: saved.id,
    ownerKey: saved.ownerKey,
    vacancyId: saved.vacancyId,
    applicationDate: saved.createdAt,
    responseStatus: "no_response",
    responseDate: null,
    notes: null,
    createdAt: saved.createdAt,
    updatedAt: saved.createdAt,
  };
}

async function upsertSavedVacancyFallback(
  input: {
    vacancyId: string;
    applicationDate: Date;
  },
  ownerKey: string
) {
  const db = getDb();

  try {
    const [record] = await db
      .insert(savedVacancies)
      .values({
        ownerKey,
        vacancyId: input.vacancyId,
        createdAt: input.applicationDate,
      })
      .onConflictDoNothing()
      .returning();

    if (record) {
      return buildFallbackApplication(record);
    }

    const [existing] = await db
      .select()
      .from(savedVacancies)
      .where(
        and(
          eq(savedVacancies.ownerKey, ownerKey),
          eq(savedVacancies.vacancyId, input.vacancyId)
        )
      )
      .limit(1);

    return existing ? buildFallbackApplication(existing) : null;
  } catch (error) {
    if (isMissingSavedVacanciesTableError(error)) {
      return null;
    }

    throw error;
  }
}

export async function upsertApplication(
  input: {
    vacancyId: string;
    applicationDate: Date;
    responseStatus: ApplicationResponseStatus;
    responseDate?: Date | null;
    notes?: string | null;
  },
  ownerKey?: string
) {
  const db = getDb();
  const resolvedOwnerKey = await resolveOwnerKey(ownerKey);

  try {
    const [record] = await db
      .insert(applications)
      .values({
        ownerKey: resolvedOwnerKey,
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
      return upsertSavedVacancyFallback(input, resolvedOwnerKey);
    }

    throw error;
  }
}

export async function removeApplication(vacancyId: string, ownerKey?: string) {
  const db = getDb();
  const resolvedOwnerKey = await resolveOwnerKey(ownerKey);

  try {
    await db
      .delete(applications)
      .where(
        and(
          eq(applications.ownerKey, resolvedOwnerKey),
          eq(applications.vacancyId, vacancyId)
        )
      );
  } catch (error) {
    if (isMissingApplicationsTableError(error)) {
      try {
        await db
          .delete(savedVacancies)
          .where(
            and(
              eq(savedVacancies.ownerKey, resolvedOwnerKey),
              eq(savedVacancies.vacancyId, vacancyId)
            )
          );
        return;
      } catch (savedError) {
        if (isMissingSavedVacanciesTableError(savedError)) {
          return;
        }

        throw savedError;
      }
    }

    throw error;
  }
}

export async function getApplicationForVacancy(
  vacancyId: string,
  ownerKey?: string
) {
  const db = getDb();
  const resolvedOwnerKey = await resolveOwnerKey(ownerKey);

  try {
    const [record] = await db
      .select()
      .from(applications)
      .where(
        and(
          eq(applications.ownerKey, resolvedOwnerKey),
          eq(applications.vacancyId, vacancyId)
        )
      )
      .limit(1);

    return record ?? null;
  } catch (error) {
    if (isMissingApplicationsTableError(error)) {
      try {
        const [saved] = await db
          .select()
          .from(savedVacancies)
          .where(
            and(
              eq(savedVacancies.ownerKey, resolvedOwnerKey),
              eq(savedVacancies.vacancyId, vacancyId)
            )
          )
          .limit(1);

        return saved ? buildFallbackApplication(saved) : null;
      } catch (savedError) {
        if (isMissingSavedVacanciesTableError(savedError)) {
          return null;
        }

        throw savedError;
      }
    }

    throw error;
  }
}

export async function listAppliedVacancyIds(ownerKey?: string) {
  const db = getDb();
  const resolvedOwnerKey = await resolveOwnerKey(ownerKey);

  try {
    const rows = await db
      .select({ vacancyId: applications.vacancyId })
      .from(applications)
      .where(eq(applications.ownerKey, resolvedOwnerKey));

    return rows.map((row) => row.vacancyId);
  } catch (error) {
    if (isMissingApplicationsTableError(error)) {
      try {
        const rows = await db
          .select({ vacancyId: savedVacancies.vacancyId })
          .from(savedVacancies)
          .where(eq(savedVacancies.ownerKey, resolvedOwnerKey));

        return rows.map((row) => row.vacancyId);
      } catch (savedError) {
        if (isMissingSavedVacanciesTableError(savedError)) {
          return [];
        }

        throw savedError;
      }
    }

    throw error;
  }
}

export async function listApplicationsByVacancyIds(
  vacancyIds: string[],
  ownerKey?: string
) {
  if (vacancyIds.length === 0) {
    return new Map<string, ApplicationRecord>();
  }

  const db = getDb();
  const resolvedOwnerKey = await resolveOwnerKey(ownerKey);

  try {
    const rows = await db
      .select()
      .from(applications)
      .where(
        and(
          eq(applications.ownerKey, resolvedOwnerKey),
          inArray(applications.vacancyId, vacancyIds)
        )
      );

    return new Map(rows.map((row) => [row.vacancyId, row]));
  } catch (error) {
    if (isMissingApplicationsTableError(error)) {
      try {
        const rows = await db
          .select()
          .from(savedVacancies)
          .where(
            and(
              eq(savedVacancies.ownerKey, resolvedOwnerKey),
              inArray(savedVacancies.vacancyId, vacancyIds)
            )
          );

        return new Map(
          rows.map((row) => [row.vacancyId, buildFallbackApplication(row)])
        );
      } catch (savedError) {
        if (isMissingSavedVacanciesTableError(savedError)) {
          return new Map<string, ApplicationRecord>();
        }

        throw savedError;
      }
    }

    throw error;
  }
}

export async function listApplications(ownerKey?: string) {
  const db = getDb();
  const resolvedOwnerKey = await resolveOwnerKey(ownerKey);

  try {
    const rows = await db
      .select({
        application: applications,
        vacancy: vacancies,
      })
      .from(applications)
      .innerJoin(vacancies, eq(applications.vacancyId, vacancies.id))
      .where(eq(applications.ownerKey, resolvedOwnerKey))
      .orderBy(desc(applications.applicationDate), desc(applications.createdAt));

    return rows.map((row) => ({
      ...row.application,
      vacancy: row.vacancy,
    })) satisfies ApplicationWithVacancy[];
  } catch (error) {
    if (isMissingApplicationsTableError(error)) {
      try {
        const rows = await db
          .select({
            saved: savedVacancies,
            vacancy: vacancies,
          })
          .from(savedVacancies)
          .innerJoin(vacancies, eq(savedVacancies.vacancyId, vacancies.id))
          .where(eq(savedVacancies.ownerKey, resolvedOwnerKey))
          .orderBy(desc(savedVacancies.createdAt));

        return rows.map((row) => ({
          ...buildFallbackApplication(row.saved),
          vacancy: row.vacancy,
        })) satisfies ApplicationWithVacancy[];
      } catch (savedError) {
        if (isMissingSavedVacanciesTableError(savedError)) {
          return [];
        }

        throw savedError;
      }
    }

    throw error;
  }
}
