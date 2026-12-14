import {
  DjinniHtmlError,
  searchDjinniVacancies,
} from "@/server/connectors/djinni/client";
import { mapDjinniVacancy, type DjinniVacancyPayload } from "@/server/connectors/djinni/mapper";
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
  const deadline = Date.now() + RUN_BUDGET_MS;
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
  const active = new Set(keywords);

  // Alternate rows as well as pages so slow writes cannot monopolize the run.
  async function persistRound(batches: DjinniVacancyPayload[][]) {
    const rowCount = Math.max(0, ...batches.map((batch) => batch.length));
    for (let row = 0; row < rowCount; row++) {
      for (const batch of batches) {
        const job = batch[row];
        if (!job) continue;
        const vacancy = mapDjinniVacancy(job);
        if (seenIds.has(vacancy.externalId)) continue;
        if (Date.now() >= deadline) {
          hasMore = true;
          return;
        }
        const result = await persistVacancy(vacancy, { precomputeMatch: false, skipUnchanged: true });
        seenIds.add(vacancy.externalId);
        stats.acceptedCount++;
        if (result.action === "created") stats.createdCount++;
        else if (result.action === "updated") stats.updatedCount++;
        else stats.duplicateCount++;
      }
    }
  }

  try {
    for (let page = 1; page <= pages && active.size > 0 && Date.now() < deadline; page++) {
      const batches: DjinniVacancyPayload[][] = [];
      try {
        for (const keyword of active) {
          if (Date.now() >= deadline) break;
          const response = await searchDjinniVacancies({ keyword, page, deadline });
          if (!response) break;
          pagesFetched++;
          stats.fetchedCount += response.jobs.length;
          batches.push(response.jobs);
          if (!response.hasNextPage || !response.jobs.length) active.delete(keyword);
        }
      } finally {
        // Keep rows already fetched if the next category fails, but propagate its error.
        await persistRound(batches);
      }
    }
    hasMore ||= active.size > 0;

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
