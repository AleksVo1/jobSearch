import {
  DjinniHtmlError,
  searchDjinniVacancies,
} from "@/server/connectors/djinni/client";
import { mapDjinniVacancy } from "@/server/connectors/djinni/mapper";
import {
  completeParserRun,
  createParserRun,
  logParserError,
} from "@/server/services/parser-run-service";
import { persistVacancy } from "@/server/services/vacancy-persistence";
import { refreshSubscribedVacancies } from "@/server/services/vacancy-access";

export interface DjinniSyncOptions {
  keyword?: string;
  pages?: number;
  triggerType?: string;
}

const RUN_BUDGET_MS = 100_000;

export async function runDjinniSync(options: DjinniSyncOptions = {}) {
  const startedAt = Date.now();
  const keywords = options.keyword?.trim() ? [options.keyword.trim()] : ["QA", "QA Automation"];
  const seenIds = new Set<string>();
  const pages = Math.max(1, Math.min(options.pages ?? 20, 50));
  const run = await createParserRun("djinni", options.triggerType ?? "manual");

  const stats = {
    fetchedCount: 0,
    acceptedCount: 0,
    createdCount: 0,
    updatedCount: 0,
    duplicateCount: 0,
    errorCount: 0,
  };

  let hasMore = false;
  let pagesFetched = 0;
  try {
    for (const keyword of keywords) {
    let categoryHasMore = false;
    for (let page = 1; page <= pages; page += 1) {
      if (Date.now() >= startedAt + RUN_BUDGET_MS) { categoryHasMore = true; break; }
      const response = await searchDjinniVacancies({
        keyword,
        page,
      });

      categoryHasMore = response.hasNextPage;
      pagesFetched++;
      stats.fetchedCount += response.jobs.length;

      for (const job of response.jobs) {
        const vacancy = mapDjinniVacancy(job);
        if (seenIds.has(vacancy.externalId)) continue;
        seenIds.add(vacancy.externalId);
        stats.acceptedCount += 1;

        if (Date.now() >= startedAt + RUN_BUDGET_MS) { categoryHasMore = true; break; }
        const result = await persistVacancy(vacancy, { precomputeMatch: false, skipUnchanged: true });
        if (result.action === "created") {
          stats.createdCount += 1;
        } else if (result.action === "updated") {
          stats.updatedCount += 1;
        } else {
          stats.duplicateCount += 1;
        }
      }

      if (!response.hasNextPage || response.jobs.length === 0) {
        break;
      }
    }

    hasMore = hasMore || categoryHasMore;
    }

    if (options.triggerType === "cron") await refreshSubscribedVacancies("djinni");
    await completeParserRun(run.id, {
      status: hasMore ? "partial" : "success",
      ...stats,
      details: {
        keywords,
        pages,
        pagesFetched,
        hasMore,
      },
    });

    return {
      runId: run.id,
      status: hasMore ? "partial" as const : "success" as const,
      ...stats,
    };
  } catch (error) {
    const normalizedError =
      error instanceof DjinniHtmlError
        ? error
        : new DjinniHtmlError(
            error instanceof Error ? error.message : "Unknown parser error",
            "djinni_unexpected_error"
          );

    stats.errorCount += 1;

    await logParserError(run.id, {
      source: "djinni",
      code: normalizedError.code,
      message: normalizedError.message,
      details:
        normalizedError.details && typeof normalizedError.details === "object"
          ? (normalizedError.details as Record<string, unknown>)
          : normalizedError.details
            ? { details: String(normalizedError.details) }
            : undefined,
      retryable:
        normalizedError.code === "djinni_timeout" ||
        normalizedError.code === "djinni_network_error" ||
        normalizedError.code === "djinni_rate_limited",
    });

    await completeParserRun(run.id, {
      status: "failed",
      ...stats,
      details: {
        keywords,
        pages,
        pagesFetched,
        hasMore,
        errorCode: normalizedError.code,
      },
    });

    throw normalizedError;
  }
}
