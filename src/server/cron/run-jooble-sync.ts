import { mapJoobleVacancy } from "@/server/connectors/jooble/mapper";
import {
  JoobleApiError,
  searchJoobleVacancies,
} from "@/server/connectors/jooble/client";
import { searchJoobleVacanciesByBrowser } from "@/server/connectors/jooble/browser-client";
import {
  completeParserRun,
  createParserRun,
  logParserError,
} from "@/server/services/parser-run-service";
import { persistVacancy } from "@/server/services/vacancy-persistence";

export interface JoobleSyncOptions {
  keywords?: string;
  location?: string;
  pages?: number;
  resultOnPage?: number;
  triggerType?: string;
}

export async function runJoobleSync(options: JoobleSyncOptions = {}) {
  const keywords = options.keywords ?? "QA Engineer";
  const location = options.location ?? "Ukraine";
  const pages = Math.max(1, Math.min(options.pages ?? 2, 5));
  const resultOnPage = Math.max(10, Math.min(options.resultOnPage ?? 20, 50));
  const run = await createParserRun("jooble", options.triggerType ?? "manual");

  const stats = {
    fetchedCount: 0,
    acceptedCount: 0,
    createdCount: 0,
    updatedCount: 0,
    duplicateCount: 0,
    errorCount: 0,
  };

  async function loadPage(page: number) {
    try {
      return await searchJoobleVacancies({
        keywords,
        location,
        page,
        resultOnPage,
      });
    } catch (error) {
      if (
        error instanceof JoobleApiError &&
        ((error.code === "jooble_http_error" && error.status === 403) ||
          error.code === "jooble_api_key_missing")
      ) {
        return searchJoobleVacanciesByBrowser({
          keywords,
          location,
          page,
          resultOnPage,
        });
      }

      throw error;
    }
  }

  try {
    for (let page = 1; page <= pages; page += 1) {
      const response = await loadPage(page);

      stats.fetchedCount += response.jobs.length;

      for (const job of response.jobs) {
        const vacancy = mapJoobleVacancy(job);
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

      if (response.jobs.length < resultOnPage) {
        break;
      }
    }

    await completeParserRun(run.id, {
      status: "success",
      ...stats,
      details: {
        keywords,
        location,
        pages,
        resultOnPage,
      },
    });

    return {
      runId: run.id,
      status: "success" as const,
      ...stats,
    };
  } catch (error) {
    const normalizedError =
      error instanceof JoobleApiError
        ? error
        : new JoobleApiError(
            error instanceof Error ? error.message : "Unknown parser error",
            "jooble_unexpected_error"
          );

    stats.errorCount += 1;

    await logParserError(run.id, {
      source: "jooble",
      code: normalizedError.code,
      message: normalizedError.message,
      details:
        normalizedError.details && typeof normalizedError.details === "object"
          ? (normalizedError.details as Record<string, unknown>)
          : normalizedError.details
            ? { details: String(normalizedError.details) }
            : undefined,
      retryable:
        normalizedError.code === "jooble_timeout" ||
        normalizedError.code === "jooble_network_error" ||
        normalizedError.code === "jooble_browser_error",
    });

    await completeParserRun(run.id, {
      status: "failed",
      ...stats,
      details: {
        keywords,
        location,
        pages,
        resultOnPage,
        errorCode: normalizedError.code,
      },
    });

    throw normalizedError;
  }
}
