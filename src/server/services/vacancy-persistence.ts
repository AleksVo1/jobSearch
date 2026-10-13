import { and, eq, or, sql } from "drizzle-orm";

import type { Vacancy } from "@/features/vacancies/types";
import { getDb } from "@/lib/db";
import { vacancies, vacancySourceLinks } from "@/lib/db/schema";
import { createNotificationForVacancy } from "@/server/services/notification-service";
import { getActiveResume } from "@/server/services/resume-service";
import { getResumeMatchForVacancyUsingResume } from "@/server/services/resume-match-service";

export interface VacancyPersistenceResult {
  action: "created" | "updated" | "duplicate";
  vacancyId: string;
}

function mapVacancyToInsert(vacancy: Vacancy) {
  return {
    source: vacancy.source,
    externalId: vacancy.externalId,
    title: vacancy.title,
    companyName: vacancy.companyName,
    description: vacancy.description,
    vacancyUrl: vacancy.vacancyUrl,
    originalSourceUrl: vacancy.originalSourceUrl,
    locationRaw: vacancy.locationRaw,
    locationNormalized: vacancy.locationNormalized,
    salaryMin:
      vacancy.salary.min !== null ? vacancy.salary.min.toFixed(2) : null,
    salaryMax:
      vacancy.salary.max !== null ? vacancy.salary.max.toFixed(2) : null,
    salaryCurrency: vacancy.salary.currency,
    employmentType: vacancy.employmentType,
    qaType: vacancy.qaType,
    experienceLevel: vacancy.experienceLevel,
    workFormat: vacancy.workFormat,
    technologies: vacancy.technologies,
    relevanceScore: vacancy.relevanceScore,
    isRelevant: vacancy.isRelevant,
    contentHash: vacancy.contentHash,
    publishedAt: vacancy.publishedAt,
    sourcePayload: vacancy.payload,
    updatedAt: new Date(),
  } as const;
}

export async function persistVacancy(
  vacancy: Vacancy,
  options: { precomputeMatch?: boolean } = {}
): Promise<VacancyPersistenceResult> {
  const db = getDb();

  const [existingBySource] = await db
    .select()
    .from(vacancies)
    .where(
      and(
      eq(vacancies.source, vacancy.source),
      vacancy.source === "dou"
        ? or(eq(vacancies.externalId, vacancy.externalId), sql`split_part(${vacancies.vacancyUrl}, '?', 1) = ${vacancy.vacancyUrl.split("?")[0]}`)
        : eq(vacancies.externalId, vacancy.externalId)
      )
    )
    .limit(1);

  if (existingBySource) {
    await db
      .update(vacancies)
      .set(mapVacancyToInsert(vacancy))
      .where(eq(vacancies.id, existingBySource.id));

    await db
      .insert(vacancySourceLinks)
      .values({
        vacancyId: existingBySource.id,
        source: vacancy.source,
        externalId: vacancy.externalId,
        sourceUrl: vacancy.vacancyUrl,
        originalSourceUrl: vacancy.originalSourceUrl,
      })
      .onConflictDoNothing();

    return {
      action: "updated",
      vacancyId: existingBySource.id,
    };
  }

  const [existingByHash] = await db
    .select()
    .from(vacancies)
    .where(eq(vacancies.contentHash, vacancy.contentHash))
    .limit(1);

  if (existingByHash) {
    await db
      .insert(vacancySourceLinks)
      .values({
        vacancyId: existingByHash.id,
        source: vacancy.source,
        externalId: vacancy.externalId,
        sourceUrl: vacancy.vacancyUrl,
        originalSourceUrl: vacancy.originalSourceUrl,
      })
      .onConflictDoNothing();

    return {
      action: "duplicate",
      vacancyId: existingByHash.id,
    };
  }

  const [created] = await db
    .insert(vacancies)
    .values(mapVacancyToInsert(vacancy))
    .returning();

  await db.insert(vacancySourceLinks).values({
    vacancyId: created.id,
    source: vacancy.source,
    externalId: vacancy.externalId,
    sourceUrl: vacancy.vacancyUrl,
    originalSourceUrl: vacancy.originalSourceUrl,
  });

  if (vacancy.isRelevant) {
    await createNotificationForVacancy({
      vacancyId: created.id,
      vacancyTitle: vacancy.title,
      companyName: vacancy.companyName,
      vacancyUrl: vacancy.vacancyUrl,
    });

    const activeResume = options.precomputeMatch === false ? null : await getActiveResume();
    if (activeResume) {
      try {
        await getResumeMatchForVacancyUsingResume(created.id, activeResume);
      } catch (error) {
        console.error("Could not precompute resume match for vacancy", {
          vacancyId: created.id,
          error,
        });
      }
    }
  }

  return {
    action: "created",
    vacancyId: created.id,
  };
}
