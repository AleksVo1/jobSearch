import { and, eq, ne, notLike } from "drizzle-orm";

import { getDb } from "@/lib/db";
import { vacancies } from "@/lib/db/schema";
import { canonicalDouVacancyUrl, DouApiError, searchDouRssVacancies } from "@/server/connectors/dou/client";
import { searchDouListings } from "@/server/connectors/dou/listings-client";
import { mapDouVacancy } from "@/server/connectors/dou/mapper";
import { completeParserRun, createParserRun, logParserError } from "@/server/services/parser-run-service";
import { persistVacancy } from "@/server/services/vacancy-persistence";
import { refreshSubscribedVacancies } from "@/server/services/vacancy-access";

const FETCH_BUDGET_MS = 42_000;
const RUN_BUDGET_MS = 110_000;

async function getKnownDouUrls() {
  const rows = await getDb()
    .select({ url: vacancies.vacancyUrl })
    .from(vacancies)
    .where(and(eq(vacancies.source, "dou"), ne(vacancies.description, ""), notLike(vacancies.externalId, "manual-%")));
  return new Set(rows.flatMap(({ url }) => {
    const canonical = canonicalDouVacancyUrl(url);
    return canonical ? [canonical] : [];
  }));
}

export async function runDouSync(options: { triggerType?: string; categories?: readonly string[] } = {}) {
  const startedAt = Date.now();
  const categories = options.categories?.length
    ? Array.from(new Set(options.categories.map((c) => c.trim()).filter(Boolean)))
    : ["QA"];
  const run = await createParserRun("dou", options.triggerType ?? "manual");
  if (!run) return { status: "busy" as const, createdCount: 0, updatedCount: 0, errorCount: 0 };
  const stats = { fetchedCount: 0, acceptedCount: 0, createdCount: 0, updatedCount: 0, duplicateCount: 0, errorCount: 0 };

  try {
    const knownUrls = await getKnownDouUrls();
    const fetchDeadline = startedAt + FETCH_BUDGET_MS;
    const allJobsMap = new Map<string, ReturnType<typeof mapDouVacancy> extends never ? never : Parameters<typeof mapDouVacancy>[0]>();
    const allErrors: string[] = [];
    const paginationErrors: string[] = [];
    let totalRssCount = 0;
    let totalPages = 0;
    let totalUnchanged = 0;
    let totalDeferred = 0;
    let anyHasMore = false;

    for (let idx = 0; idx < categories.length; idx++) {
      const category = categories[idx];
      if (Date.now() >= fetchDeadline) {
        anyHasMore = true;
        break;
      }
      const perCatRemaining = Math.max(8_000, Math.floor((fetchDeadline - Date.now()) / (categories.length - idx)));
      const catDeadline = Math.min(fetchDeadline, Date.now() + perCatRemaining);
      const feed = await searchDouRssVacancies(category).then((result) => result.jobs, () => []);
      totalRssCount += feed.length;

      const response = await searchDouListings(knownUrls, feed, catDeadline, category).catch((error: unknown) => {
        if (!feed.length) {
          if (categories.length === 1) throw error;
          paginationErrors.push(`${category}: ${error instanceof Error ? error.message : "DOU listings unavailable"}`);
          return null;
        }
        return {
          jobs: feed, discoveredCount: feed.length, unchangedCount: 0, hasMore: true, deferred: 0, pages: 0, errors: [],
          paginationError: error instanceof Error ? error.message : "DOU listings unavailable",
        };
      });
      if (!response) continue;

      stats.fetchedCount += response.discoveredCount;
      totalUnchanged += response.unchangedCount;
      totalPages += response.pages;
      totalDeferred += response.deferred;
      anyHasMore ||= response.hasMore;
      allErrors.push(...response.errors);
      if (response.paginationError) paginationErrors.push(response.paginationError);
      for (const job of response.jobs) {
        if (job.link && !allJobsMap.has(job.link)) {
          allJobsMap.set(job.link, job);
        }
      }
    }

    stats.duplicateCount = totalUnchanged;
    stats.acceptedCount = totalUnchanged;

    const mergedJobs = [...allJobsMap.values()];
    if (!mergedJobs.length && !totalUnchanged && paginationErrors.length && !allErrors.length) {
      throw new DouApiError(paginationErrors[0], "dou_listing_error");
    }

    let deferredWrites = 0;
    for (const [index, job] of mergedJobs.entries()) {
      if (Date.now() >= startedAt + RUN_BUDGET_MS) {
        deferredWrites = mergedJobs.length - index;
        break;
      }
      stats.acceptedCount++;
      const result = await persistVacancy(mapDouVacancy(job), { precomputeMatch: false, skipUnchanged: true });
      if (result.action === "created") stats.createdCount++;
      else if (result.action === "updated") stats.updatedCount++;
      else stats.duplicateCount++;
    }

    if (!stats.acceptedCount && allErrors.length) {
      throw new DouApiError("Could not load any DOU vacancy descriptions", "dou_detail_error", undefined, { urls: allErrors });
    }
    stats.errorCount = allErrors.length + paginationErrors.length;
    if (stats.errorCount > 0) {
      await logParserError(run.id, {
        source: "dou",
        code: paginationErrors.length ? "dou_listing_partial" : "dou_detail_error",
        message: paginationErrors[0] ?? `Could not load ${allErrors.length} vacancy descriptions`,
        details: { urls: allErrors },
        retryable: true,
      });
    }

    const status = anyHasMore || stats.errorCount || deferredWrites ? "partial" : "success";
    if (options.triggerType === "cron") await refreshSubscribedVacancies("dou");
    await completeParserRun(run.id, {
      status, ...stats,
      details: {
        source: totalPages ? (categories.length === 1 && categories[0] === "QA" ? "dou_listings_qa" : "dou_listings") : "dou_rss",
        categories,
        rssCount: totalRssCount,
        pages: totalPages,
        hasMore: anyHasMore,
        deferred: totalDeferred + deferredWrites,
      },
    });
    return { runId: run.id, status, ...stats };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown DOU sync error";
    const code = error instanceof DouApiError ? error.code : "dou_unexpected_error";
    stats.errorCount++;
    await logParserError(run.id, {
      source: "dou", code, message,
      details: error instanceof DouApiError && error.details ? { providerDetails: error.details } : undefined,
      retryable: ["dou_timeout", "dou_network_error", "dou_detail_error"].includes(code),
    });
    await completeParserRun(run.id, { status: "failed", ...stats, details: { errorCode: code } });
    throw error;
  }
}
