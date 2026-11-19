import {
  DouApiError,
  searchDouVacancies,
} from "@/server/connectors/dou/client";
import { mapDouVacancy } from "@/server/connectors/dou/mapper";
import {
  completeParserRun,
  createParserRun,
  logParserError,
} from "@/server/services/parser-run-service";
import { persistVacancy } from "@/server/services/vacancy-persistence";

export interface DouSyncOptions {
  triggerType?: string;
}

const DOU_SYNC_TIME_BUDGET_MS = 120_000;

export async function runDouSync(options: DouSyncOptions = {}) {
  const run = await createParserRun("dou", options.triggerType ?? "manual");
  const deadline = Date.now() + DOU_SYNC_TIME_BUDGET_MS;

  const stats = {
    fetchedCount: 0,
    acceptedCount: 0,
    createdCount: 0,
    updatedCount: 0,
    duplicateCount: 0,
    errorCount: 0,
  };

  try {
    const response = await searchDouVacancies();
    stats.fetchedCount += response.jobs.length;
    let timeBudgetExceeded = false;

    for (const job of response.jobs) {
      if (Date.now() >= deadline) {
        timeBudgetExceeded = true;
        break;
      }
      const vacancy = mapDouVacancy(job);
      stats.acceptedCount += 1;

      const result = await persistVacancy(vacancy, { precomputeMatch: false });
      if (result.action === "created") {
        stats.createdCount += 1;
      } else if (result.action === "updated") {
        stats.updatedCount += 1;
      } else {
        stats.duplicateCount += 1;
      }
    }

    stats.errorCount += response.errors.length + Number(timeBudgetExceeded);
    if (response.errors.length || timeBudgetExceeded) await logParserError(run.id, {
      source: "dou",
      code: timeBudgetExceeded ? "dou_time_budget" : "dou_detail_error",
      message: timeBudgetExceeded
        ? "DOU sync stopped after the 120-second time budget"
        : `Could not load ${response.errors.length} vacancy descriptions`,
      details: { urls: response.errors, timeBudgetExceeded }, retryable: true,
    });
    const status = response.hasMore || response.errors.length || timeBudgetExceeded ? "partial" as const : "success" as const;
    await completeParserRun(run.id, {
      status,
      ...stats,
      details: {
        source: "dou_listings_qa",
        pages: response.pages, hasMore: response.hasMore, timeBudgetExceeded,
      },
    });

    return {
      runId: run.id,
      status,
      ...stats,
    };
  } catch (error) {
    const normalizedError =
      error instanceof DouApiError
        ? error
        : new DouApiError(
            error instanceof Error ? error.message : "Unknown parser error",
            "dou_unexpected_error"
          );

    stats.errorCount += 1;

    await logParserError(run.id, {
      source: "dou",
      code: normalizedError.code,
      message: normalizedError.message,
      details:
        normalizedError.details && typeof normalizedError.details === "object"
          ? (normalizedError.details as Record<string, unknown>)
          : normalizedError.details
            ? { details: String(normalizedError.details) }
            : undefined,
      retryable:
        normalizedError.code === "dou_timeout" ||
        normalizedError.code === "dou_network_error",
    });

    await completeParserRun(run.id, {
      status: "failed",
      ...stats,
      details: {
        source: "dou_rss_qa",
        errorCode: normalizedError.code,
      },
    });

    throw normalizedError;
  }
}
