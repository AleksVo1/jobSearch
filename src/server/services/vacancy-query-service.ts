import { randomUUID, createHash } from "node:crypto";

import { and, asc, desc, eq, ilike, inArray, notInArray, or, sql, type SQL } from "drizzle-orm";

import {
  vacancySources,
  type ExperienceLevel,
  type ManualVacancySource,
  type QaType,
  type VacancySource,
  type WorkFormat,
} from "@/features/vacancies/types";
import { getDb } from "@/lib/db";
import { vacancies } from "@/lib/db/schema";
import { listHiddenVacancyIds } from "@/server/services/vacancy-library-service";

export interface VacancyListFilters {
  search?: string;
  qaType?: QaType | "all";
  experienceLevel?: ExperienceLevel | "all";
  workFormat?: WorkFormat | "all";
  source?: VacancySource | "all";
  onlyRelevant?: boolean;
  limit?: number;
  offset?: number;
  hiddenVacancyIds?: string[];
  sort?: "newest" | "oldest";
}

function isMissingVacanciesTableError(error: unknown) {
  if (!(error instanceof Error)) {
    return false;
  }

  return error.message.includes('relation "vacancies" does not exist') || error.message.includes("DATABASE_URL is not configured");
}

function isSupportedSource(source: string): source is VacancySource {
  return vacancySources.includes(source as VacancySource);
}

export async function createManualVacancy(input: {
  title: string;
  companyName: string;
  vacancyUrl?: string | null;
  source?: ManualVacancySource;
  workFormat?: WorkFormat;
  description?: string | null;
}) {
  const db = getDb();
  const now = new Date();
  const source = input.source ?? "manual";
  const title = input.title.trim();
  const companyName = input.companyName.trim();
  const description = input.description?.trim() || "Manually added application.";
  const vacancyUrl = input.vacancyUrl?.trim() || `https://manual.local/vacancies/${randomUUID()}`;
  const externalId = `manual-${randomUUID()}`;
  const contentHash = createHash("sha256")
    .update([source, externalId, title, companyName, vacancyUrl].join("|"))
    .digest("hex");

  const [vacancy] = await db
    .insert(vacancies)
    .values({
      source,
      externalId,
      title,
      companyName,
      description,
      vacancyUrl,
      originalSourceUrl: null,
      locationRaw: null,
      locationNormalized: null,
      salaryMin: null,
      salaryMax: null,
      salaryCurrency: null,
      employmentType: null,
      qaType: "unknown",
      experienceLevel: "unknown",
      workFormat: input.workFormat ?? "unknown",
      technologies: [],
      relevanceScore: 0,
      isRelevant: false,
      contentHash,
      publishedAt: now,
      discoveredAt: now,
      sourcePayload: {
        kind: "manual_application",
      },
      updatedAt: now,
    })
    .returning();

  return vacancy ?? null;
}

export async function listVacancies(filters: VacancyListFilters = {}) {
  const db = getDb();
  const conditions: SQL<unknown>[] = [inArray(vacancies.source, [...vacancySources])];
  const hiddenVacancyIds = filters.hiddenVacancyIds ?? await listHiddenVacancyIds();
  const sortBy = filters.sort ?? "newest";
  const pageLimit = Math.max(1, Math.min(filters.limit ?? 24, 101));
  const vacancyDateExpression = sql`coalesce(${vacancies.publishedAt}, ${vacancies.discoveredAt})`;

  if (filters.search?.trim()) {
    const term = `%${filters.search.trim()}%`;
    const searchCondition = or(
      ilike(vacancies.title, term),
      ilike(vacancies.companyName, term),
      ilike(vacancies.description, term),
      ilike(vacancies.locationNormalized, term)
    );

    if (searchCondition) {
      conditions.push(searchCondition);
    }
  }
  if (filters.qaType && filters.qaType !== "all") {
    conditions.push(eq(vacancies.qaType, filters.qaType));
  }
  if (filters.experienceLevel && filters.experienceLevel !== "all") {
    conditions.push(eq(vacancies.experienceLevel, filters.experienceLevel));
  }
  if (filters.workFormat && filters.workFormat !== "all") {
    conditions.push(eq(vacancies.workFormat, filters.workFormat));
  }
  if (filters.source && isSupportedSource(filters.source)) {
    conditions.push(eq(vacancies.source, filters.source));
  }
  if (filters.onlyRelevant ?? true) {
    conditions.push(eq(vacancies.isRelevant, true));
  }
  if (hiddenVacancyIds.length > 0) {
    conditions.push(notInArray(vacancies.id, hiddenVacancyIds));
  }

  try {
    return await db.select().from(vacancies).where(and(...conditions)).orderBy(sortBy === "oldest" ? asc(vacancyDateExpression) : desc(vacancyDateExpression), sortBy === "oldest" ? asc(vacancies.createdAt) : desc(vacancies.createdAt), asc(vacancies.id)).limit(pageLimit).offset(Math.max(0, filters.offset ?? 0));
  } catch (error) {
    if (isMissingVacanciesTableError(error)) {
      return [];
    }
    throw error;
  }
}

export async function getVacancyById(id: string) {
  const db = getDb();
  try {
    const [vacancy] = await db.select().from(vacancies).where(eq(vacancies.id, id)).limit(1);
    return vacancy ?? null;
  } catch (error) {
    if (isMissingVacanciesTableError(error)) {
      return null;
    }
    throw error;
  }
}

export async function getVacancyStats() {
  const db = getDb();
  try {
    const [stats] = await db
      .select({
        total: sql<number>`count(*)::int`,
        relevant: sql<number>`count(*) filter (where ${vacancies.isRelevant} = true)::int`,
        remote: sql<number>`count(*) filter (where ${vacancies.workFormat} = 'remote')::int`,
        fresh24h: sql<number>`count(*) filter (where coalesce(${vacancies.publishedAt}, ${vacancies.discoveredAt}) >= now() - interval '24 hours')::int`,
      })
      .from(vacancies)
      .where(inArray(vacancies.source, [...vacancySources]));

    return {
      total: stats?.total ?? 0,
      relevant: stats?.relevant ?? 0,
      remote: stats?.remote ?? 0,
      fresh24h: stats?.fresh24h ?? 0,
    };
  } catch (error) {
    if (isMissingVacanciesTableError(error)) {
      return { total: 0, relevant: 0, remote: 0, fresh24h: 0 };
    }
    throw error;
  }
}

export async function getVacancyFacetCounts() {
  const db = getDb();
  try {
    const [sources, qaTypes, workFormats] = await Promise.all([
      db.select({ value: vacancies.source, count: sql<number>`count(*)::int` }).from(vacancies).where(inArray(vacancies.source, [...vacancySources])).groupBy(vacancies.source).orderBy(desc(sql`count(*)`)),
      db.select({ value: vacancies.qaType, count: sql<number>`count(*)::int` }).from(vacancies).where(inArray(vacancies.source, [...vacancySources])).groupBy(vacancies.qaType).orderBy(desc(sql`count(*)`)),
      db.select({ value: vacancies.workFormat, count: sql<number>`count(*)::int` }).from(vacancies).where(inArray(vacancies.source, [...vacancySources])).groupBy(vacancies.workFormat).orderBy(desc(sql`count(*)`)),
    ]);

    return { sources, qaTypes, workFormats };
  } catch (error) {
    if (isMissingVacanciesTableError(error)) {
      return { sources: [], qaTypes: [], workFormats: [] };
    }
    throw error;
  }
}
