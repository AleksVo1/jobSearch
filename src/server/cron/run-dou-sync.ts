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

export async function runDouSync(options: { triggerType?: string } = {}) {
  const startedAt = Date.now();
  const run = await createParserRun("dou", options.triggerType ?? "manual");
  const stats = { fetchedCount: 0, acceptedCount: 0, createdCount: 0, updatedCount: 0, duplicateCount: 0, errorCount: 0 };

  try {
    const [feed, knownUrls] = await Promise.all([
      searchDouRssVacancies().then((result) => result.jobs, () => []),
      getKnownDouUrls(),
    ]);

    const response = await searchDouListings(knownUrls, feed, startedAt + FETCH_BUDGET_MS).catch((error: unknown) => {
      if (!feed.length) throw error;
      return {
        jobs: feed, discoveredCount: feed.length, unchangedCount: 0, hasMore: true, deferred: 0, pages: 0, errors: [],
        paginationError: error instanceof Error ? error.message : "DOU listings unavailable",
      };
    });
    stats.fetchedCount = response.discoveredCount;
    stats.duplicateCount = response.unchangedCount;
    stats.acceptedCount = response.unchangedCount;

    let deferredWrites = 0;
    for (const [index, job] of response.jobs.entries()) {
      if (Date.now() >= startedAt + RUN_BUDGET_MS) {
        deferredWrites = response.jobs.length - index;
        break;
      }
      stats.acceptedCount++;
      const result = await persistVacancy(mapDouVacancy(job), { precomputeMatch: false, skipUnchanged: true });
      if (result.action === "created") stats.createdCount++;
      else if (result.action === "updated") stats.updatedCount++;
      else stats.duplicateCount++;
    }

    if (!stats.acceptedCount && response.errors.length) {
      throw new DouApiError("Could not load any DOU vacancy descriptions", "dou_detail_error", undefined, { urls: response.errors });
    }
    stats.errorCount = response.errors.length + Number(Boolean(response.paginationError));
    if (stats.errorCount > 0) {
      await logParserError(run.id, {
        source: "dou",
        code: response.paginationError ? "dou_listing_partial" : "dou_detail_error",
        message: response.paginationError ?? `Could not load ${response.errors.length} vacancy descriptions`,
        details: { urls: response.errors },
        retryable: true,
      });
    }

    const status = response.hasMore || stats.errorCount || deferredWrites ? "partial" : "success";
    if (options.triggerType === "cron") await refreshSubscribedVacancies("dou");
    await completeParserRun(run.id, {
      status, ...stats,
      details: {
        source: response.pages ? "dou_listings_qa" : "dou_rss_qa",
        rssCount: feed.length,
        pages: response.pages,
        hasMore: response.hasMore,
        deferred: response.deferred + deferredWrites,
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
