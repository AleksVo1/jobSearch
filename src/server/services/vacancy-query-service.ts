import { randomUUID, createHash } from "node:crypto";

import { and, asc, desc, eq, ilike, inArray, notInArray, notLike, or, sql, type SQL } from "drizzle-orm";

import {
  vacancySources,
  type ExperienceLevel,
  type ItDomain,
  type ManualVacancySource,
  type QaType,
  type VacancySort,
  type VacancySource,
  type WorkFormat,
} from "@/features/vacancies/types";
import { IT_STACK_MAP } from "@/features/vacancies/domains";
import { getDb } from "@/lib/db";
import { resolveOwnerKey } from "@/lib/auth/identity";
import { userVacancies, vacancies } from "@/lib/db/schema";
import { vacancyOwnedBy } from "@/server/services/vacancy-access";
import { listHiddenVacancyIds } from "@/server/services/vacancy-library-service";

export interface VacancyListFilters {
  search?: string;
  itDomain?: ItDomain | "all";
  allowedDomains?: readonly ItDomain[];
  selectedStacks?: readonly string[];
  subSpecialization?: string | "all";
  qaType?: QaType | "all";
  experienceLevel?: ExperienceLevel | "all";
  workFormat?: WorkFormat | "all";
  source?: VacancySource | "all";
  onlyRelevant?: boolean;
  limit?: number;
  offset?: number;
  hiddenVacancyIds?: string[];
  sort?: VacancySort;
  includeMatchDescription?: boolean;
}

export type VacancySummary = Pick<typeof vacancies.$inferSelect, "id" | "source" | "externalId" | "title" | "companyName" | "vacancyUrl" | "locationNormalized" | "salaryMin" | "salaryMax" | "salaryCurrency" | "itDomain" | "subSpecialization" | "qaType" | "experienceLevel" | "workFormat" | "isRelevant" | "publishedAt" | "discoveredAt" | "updatedAt"> & {
  description: string;
  matchDescription?: string;
  rawSalary: string | null;
  isNew: boolean;
};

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
  itDomain?: ItDomain;
  description?: string | null;
}) {
  const ownerKey = await resolveOwnerKey();
  if (ownerKey === "default") return null;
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

  return db.transaction(async (tx) => {
    const [vacancy] = await tx
      .insert(vacancies)
      .values({
        source, externalId, title, companyName, description, vacancyUrl,
        itDomain: input.itDomain ?? "non_tech_it",
        subSpecialization: null,
        qaType: "unknown",
        experienceLevel: "unknown",
        workFormat: input.workFormat ?? "unknown",
        technologies: [],
        relevanceScore: 0,
        isRelevant: false,
        contentHash,
        publishedAt: now,
        discoveredAt: now,
        sourcePayload: { kind: "manual_application" },
        updatedAt: now,
      })
      .returning();

    if (vacancy) await tx.insert(userVacancies).values({ ownerKey, vacancyId: vacancy.id });
    return vacancy ?? null;
  });
}

async function vacancyFeedScope(): Promise<SQL> {
  return sql`(${vacancyOwnedBy(await resolveOwnerKey())} and ${inArray(vacancies.source, [...vacancySources])} and ${notLike(vacancies.externalId, "manual-%")})`;
}

/** OR between directions, OR between stacks in the same direction. */
function vacancyDirectionScope(domains?: readonly ItDomain[], stacks: readonly string[] = []): SQL | undefined {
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

async function vacancyListConditions(filters: VacancyListFilters) {
  const conditions: SQL<unknown>[] = [await vacancyFeedScope()];
  const hiddenVacancyIds = filters.hiddenVacancyIds ?? await listHiddenVacancyIds();
  if (filters.search?.trim()) {
    const term = `%${filters.search.trim()}%`;
    const searchCondition = or(ilike(vacancies.title, term), ilike(vacancies.companyName, term), ilike(vacancies.description, term), ilike(vacancies.locationNormalized, term));
    if (searchCondition) conditions.push(searchCondition);
  }
  if (filters.itDomain && filters.itDomain !== "all") {
    conditions.push(eq(vacancies.itDomain, filters.itDomain));
  }
  // Saved scope is an intersection, not a fallback for stale/bookmarked query parameters.
  const directionScope = vacancyDirectionScope(filters.allowedDomains, filters.selectedStacks);
  if (directionScope) conditions.push(directionScope);
  if (filters.subSpecialization && filters.subSpecialization !== "all") conditions.push(eq(vacancies.subSpecialization, filters.subSpecialization));
  if (filters.qaType && filters.qaType !== "all") conditions.push(eq(vacancies.qaType, filters.qaType));
  if (filters.experienceLevel && filters.experienceLevel !== "all") conditions.push(eq(vacancies.experienceLevel, filters.experienceLevel));
  if (filters.workFormat && filters.workFormat !== "all") conditions.push(eq(vacancies.workFormat, filters.workFormat));
  if (filters.source && isSupportedSource(filters.source)) conditions.push(eq(vacancies.source, filters.source));
  if (filters.onlyRelevant ?? true) conditions.push(eq(vacancies.isRelevant, true));
  if (hiddenVacancyIds.length) conditions.push(notInArray(vacancies.id, hiddenVacancyIds));
  return conditions;
}

function vacancyOrder(sort: VacancySort = "newest") {
  if (sort === "discovered") return [desc(vacancies.discoveredAt), asc(vacancies.id)];
  const byDate = sort === "oldest" ? asc : desc;
  return [
    byDate(sql`coalesce(${vacancies.publishedAt}, ${vacancies.discoveredAt})`),
    byDate(vacancies.createdAt),
    asc(vacancies.id),
  ];
}

export async function listVacancies(filters: VacancyListFilters = {}) {
  const db = getDb();
  const conditions = await vacancyListConditions(filters);
  const pageLimit = Math.max(1, Math.min(filters.limit ?? 24, 101));

  try {
    return await db.select().from(vacancies).where(and(...conditions))
      .orderBy(...vacancyOrder(filters.sort))
      .limit(pageLimit)
      .offset(Math.max(0, filters.offset ?? 0));
  } catch (error) {
    if (isMissingVacanciesTableError(error)) {
      return [];
    }
    throw error;
  }
}

export async function listVacancySummaries(filters: VacancyListFilters = {}): Promise<VacancySummary[]> {
  const db = getDb();
  const conditions = await vacancyListConditions(filters);
  const pageLimit = Math.max(1, Math.min(filters.limit ?? 24, 101));
  const includeMatchDescription = filters.includeMatchDescription !== false;
  try {
    const baseSelection = {
      id: vacancies.id,
      source: vacancies.source,
      externalId: vacancies.externalId,
      title: vacancies.title,
      companyName: vacancies.companyName,
      description: sql<string>`left(${vacancies.description}, 1200)`,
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
    };
    const selection = includeMatchDescription
      ? { ...baseSelection, matchDescription: vacancies.description }
      : baseSelection;

    return await db
      .select(selection)
      .from(vacancies)
      .where(and(...conditions))
      .orderBy(...vacancyOrder(filters.sort))
      .limit(pageLimit)
      .offset(Math.max(0, filters.offset ?? 0));
  } catch (error) {
    if (isMissingVacanciesTableError(error)) return [];
    throw error;
  }
}

export async function listVacancyOptions(limit = 100) {
  const db = getDb();
  const conditions = await vacancyListConditions({ limit, onlyRelevant: false });
  try {
    return await db.select({ id: vacancies.id, title: vacancies.title, companyName: vacancies.companyName }).from(vacancies).where(and(...conditions)).orderBy(desc(sql`coalesce(${vacancies.publishedAt}, ${vacancies.discoveredAt})`)).limit(Math.max(1, Math.min(limit, 100)));
  } catch (error) {
    if (isMissingVacanciesTableError(error)) return [];
    throw error;
  }
}

export async function getVacancyById(id: string, ownerKey?: string) {
  const db = getDb();
  ownerKey = await resolveOwnerKey(ownerKey);
  try {
    const [vacancy] = await db.select().from(vacancies).where(and(eq(vacancies.id, id), vacancyOwnedBy(ownerKey))).limit(1);
    return vacancy ?? null;
  } catch (error) {
    if (isMissingVacanciesTableError(error)) {
      return null;
    }
    throw error;
  }
}

export async function getVacancyStats(allowedDomains?: readonly ItDomain[], selectedStacks?: readonly string[]) {
  const db = getDb();
  const baseScope = await vacancyFeedScope();
  const scope = and(baseScope, vacancyDirectionScope(allowedDomains, selectedStacks));
  try {
    const [stats] = await db
      .select({
        total: sql<number>`count(*)::int`,
        relevant: sql<number>`count(*) filter (where ${vacancies.isRelevant} = true)::int`,
        remote: sql<number>`count(*) filter (where ${vacancies.workFormat} = 'remote')::int`,
        fresh24h: sql<number>`count(*) filter (where coalesce(${vacancies.publishedAt}, ${vacancies.discoveredAt}) >= now() - interval '24 hours')::int`,
      })
      .from(vacancies)
      .where(scope);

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

export async function getVacancyFacetCounts(allowedDomains?: readonly ItDomain[], selectedStacks?: readonly string[]) {
  const db = getDb();
  const baseScope = await vacancyFeedScope();
  const scope = and(baseScope, vacancyDirectionScope(allowedDomains, selectedStacks));
  try {
    const result = await db.execute(sql`
      SELECT
        CASE
          WHEN GROUPING(source) = 0 THEN 'source'
          WHEN GROUPING(it_domain) = 0 THEN 'itDomain'
          WHEN GROUPING(qa_type) = 0 THEN 'qaType'
          ELSE 'workFormat'
        END AS facet,
        COALESCE(source::text, it_domain::text, qa_type::text, work_format::text) AS value,
        count(*)::int AS count
      FROM vacancies
      WHERE ${scope}
      GROUP BY GROUPING SETS ((source), (it_domain), (qa_type), (work_format))
    `);
    const rows = result as unknown as Array<{ facet: string; value: string; count: number }>;
    const sort = (a: { count: number }, b: { count: number }) => b.count - a.count;
    return {
      sources: rows.filter((row) => row.facet === "source").map(({ value, count }) => ({ value: value as VacancySource, count })).sort(sort),
      domains: rows.filter((row) => row.facet === "itDomain").map(({ value, count }) => ({ value: value as ItDomain, count })).sort(sort),
      qaTypes: rows.filter((row) => row.facet === "qaType").map(({ value, count }) => ({ value: value as QaType, count })).sort(sort),
      workFormats: rows.filter((row) => row.facet === "workFormat").map(({ value, count }) => ({ value: value as WorkFormat, count })).sort(sort),
    };
  } catch (error) {
    if (isMissingVacanciesTableError(error)) {
      return { sources: [], domains: [], qaTypes: [], workFormats: [] };
    }
    throw error;
  }
}
