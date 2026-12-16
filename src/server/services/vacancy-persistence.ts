import { isDeepStrictEqual } from "node:util";

import { and, eq, notLike, or, sql } from "drizzle-orm";

import type { Vacancy } from "@/features/vacancies/types";
import { getDb } from "@/lib/db";
import { vacancies, vacancySourceLinks } from "@/lib/db/schema";
import { createNotificationsForSubscribedOwners } from "@/server/services/notification-service";
import { getActiveResume } from "@/server/services/resume-service";
import { getResumeMatchForVacancyUsingResume } from "@/server/services/resume-match-service";
import { hasNewQaEvidence } from "@/server/services/vacancy-normalization";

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
    itDomain: vacancy.itDomain,
    subSpecialization: vacancy.subSpecialization,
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
  options: { precomputeMatch?: boolean; skipUnchanged?: boolean } = {}
): Promise<VacancyPersistenceResult> {
  const db = getDb();

  const notification = (vacancyId: string) => ({
    source: vacancy.source,
    vacancyId,
    vacancyTitle: vacancy.title,
    companyName: vacancy.companyName,
    vacancyUrl: vacancy.vacancyUrl,
  });

  const linkSource = (vacancyId: string, connection: Pick<typeof db, "insert"> = db) => connection.insert(vacancySourceLinks).values({
    vacancyId,
    source: vacancy.source,
    externalId: vacancy.externalId,
    sourceUrl: vacancy.vacancyUrl,
    originalSourceUrl: vacancy.originalSourceUrl,
  }).onConflictDoNothing();

  const [existingBySource] = await db
    .select()
    .from(vacancies)
    .where(
      and(
        eq(vacancies.source, vacancy.source),
        // A manually tracked application can carry the very same DOU link.
        notLike(vacancies.externalId, "manual-%"),
        vacancy.source === "dou" && !vacancy.externalId.startsWith("manual-")
          ? or(eq(vacancies.externalId, vacancy.externalId), sql`split_part(${vacancies.vacancyUrl}, '?', 1) = ${vacancy.vacancyUrl.split("?")[0]}`)
          : eq(vacancies.externalId, vacancy.externalId)
      )
    )
    .limit(1);

  if (existingBySource) {
    const { updatedAt, ...fields } = mapVacancyToInsert(vacancy);
    if (options.skipUnchanged && Object.keys(fields).every((field) => {
      const key = field as keyof typeof fields;
      return isDeepStrictEqual(fields[key], existingBySource[key]);
    })) {
      await linkSource(existingBySource.id);
      return { action: "duplicate", vacancyId: existingBySource.id };
    }
    const update = async (connection: Pick<typeof db, "update" | "insert">) => {
      await connection.update(vacancies)
        .set({ ...fields, updatedAt })
        .where(eq(vacancies.id, existingBySource.id));
      await linkSource(existingBySource.id, connection);
    };

    if (!existingBySource.isRelevant && vacancy.isRelevant) {
      // Re-read under lock: parallel syncs must not replay a transition or
      // leave a saved positive flag behind after a failed notification write.
      await db.transaction(async tx => {
        const [current] = await tx.select().from(vacancies)
          .where(eq(vacancies.id, existingBySource.id)).for("update");
        if (!current) throw new Error("Vacancy removed during update");
        await update(tx);
        if (!current.isRelevant && hasNewQaEvidence(current, vacancy)) {
          await createNotificationsForSubscribedOwners(notification(current.id), tx);
        }
      });
    } else {
      await update(db);
    }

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
    await linkSource(existingByHash.id);

    return {
      action: "duplicate",
      vacancyId: existingByHash.id,
    };
  }

  const [created] = await db
    .insert(vacancies)
    .values(mapVacancyToInsert(vacancy))
    .onConflictDoNothing()
    .returning();

  if (!created) {
    const [concurrent] = await db.select({ id: vacancies.id }).from(vacancies).where(or(
      and(eq(vacancies.source, vacancy.source), eq(vacancies.externalId, vacancy.externalId)),
      eq(vacancies.contentHash, vacancy.contentHash)
    )).limit(1);
    if (!concurrent) throw new Error("Could not resolve a concurrent vacancy insert");
    await linkSource(concurrent.id);
    return { action: "duplicate", vacancyId: concurrent.id };
  }

  await linkSource(created.id);

  if (vacancy.isRelevant && !vacancy.externalId.startsWith("manual-")) {
    await createNotificationsForSubscribedOwners(notification(created.id));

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
