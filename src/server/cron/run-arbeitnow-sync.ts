import { mapArbeitnowVacancy } from "@/server/connectors/arbeitnow/mapper";
import {
  ArbeitnowApiError,
  searchArbeitnowVacancies,
} from "@/server/connectors/arbeitnow/client";
import {
  completeParserRun,
  createParserRun,
  logParserError,
} from "@/server/services/parser-run-service";
import { persistVacancy } from "@/server/services/vacancy-persistence";

export interface ArbeitnowSyncOptions {
  search?: string;
  pages?: number;
  triggerType?: string;
}

export async function runArbeitnowSync(options: ArbeitnowSyncOptions = {}) {
  const search = options.search ?? "QA";
  const pages = Math.max(1, Math.min(options.pages ?? 2, 5));
  const run = await createParserRun("arbeitnow", options.triggerType ?? "manual");

  const stats = {
    fetchedCount: 0,
    acceptedCount: 0,
    createdCount: 0,
    updatedCount: 0,
    duplicateCount: 0,
    errorCount: 0,
  };

  try {
    for (let page = 1; page <= pages; page += 1) {
      const response = await searchArbeitnowVacancies({
        search,
        page,
      });

      stats.fetchedCount += response.jobs.length;

      for (const job of response.jobs) {
        const vacancy = mapArbeitnowVacancy(job);
        stats.acceptedCount += 1;

        const result = await persistVacancy(vacancy);
        if (result.action === "created") {
          stats.createdCount += 1;
        } else if (result.action === "updated") {
          stats.updatedCount += 1;
        } else {
          stats.duplicateCount += 1;
        }
      }

      if (!response.hasNextPage) {
        break;
      }
    }

    await completeParserRun(run.id, {
      status: "success",
      ...stats,
      details: {
        search,
        pages,
      },
    });

    return {
      runId: run.id,
      status: "success" as const,
      ...stats,
    };
  } catch (error) {
    const normalizedError =
      error instanceof ArbeitnowApiError
        ? error
        : new ArbeitnowApiError(
            error instanceof Error ? error.message : "Unknown parser error",
            "arbeitnow_unexpected_error"
          );

    stats.errorCount += 1;

    await logParserError(run.id, {
      source: "arbeitnow",
      code: normalizedError.code,
      message: normalizedError.message,
      details:
        normalizedError.details && typeof normalizedError.details === "object"
          ? (normalizedError.details as Record<string, unknown>)
          : normalizedError.details
            ? { details: String(normalizedError.details) }
            : undefined,
      retryable:
        normalizedError.code === "arbeitnow_timeout" ||
        normalizedError.code === "arbeitnow_network_error",
    });

    await completeParserRun(run.id, {
      status: "failed",
      ...stats,
      details: {
        search,
        pages,
        errorCode: normalizedError.code,
      },
    });

    throw normalizedError;
  }
}
