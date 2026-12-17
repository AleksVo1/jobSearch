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
  keywords?: readonly string[];
  pages?: number;
  triggerType?: string;
}

const RUN_BUDGET_MS = 100_000;
const RETRYABLE_FETCH_ERRORS = new Set(["djinni_timeout", "djinni_network_error", "djinni_rate_limited"]);

function canKeepPartialResult(error: DjinniHtmlError) {
  return error.code === "djinni_html_structure_error" || RETRYABLE_FETCH_ERRORS.has(error.code) ||
    (error.code === "djinni_http_error" && typeof error.status === "number" &&
      Number.isInteger(error.status) && error.status >= 500 && error.status <= 599);
}

export async function runDjinniSync(options: DjinniSyncOptions = {}) {
  const deadline = Date.now() + RUN_BUDGET_MS;
  const keywords = options.keywords?.length
    ? Array.from(new Set(options.keywords.map((item) => item.trim()).filter(Boolean)))
    : options.keyword?.trim()
      ? [options.keyword.trim()]
      : ["QA", "QA Automation"];
  const seenIds = new Set<string>();
  const pages = Math.max(1, Math.min(options.pages ?? 20, 50));
  const run = await createParserRun("djinni", options.triggerType ?? "manual");
  if (!run) return { status: "busy" as const, createdCount: 0, updatedCount: 0, errorCount: 0 };
  const runId = run.id;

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
  let invalidJobCount = 0;
  const active = new Set(keywords);

  let interruption: DjinniHtmlError | undefined;

  async function recordError(error: DjinniHtmlError) {
    stats.errorCount += 1;

    await logParserError(runId, {
      source: "djinni",
      code: error.code,
      message: error.message,
      details:
        error.details && typeof error.details === "object"
          ? (error.details as Record<string, unknown>)
          : error.details
            ? { details: String(error.details) }
            : undefined,
      retryable: RETRYABLE_FETCH_ERRORS.has(error.code),
    });
  }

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
          if (!response.jobs.length) {
            throw new DjinniHtmlError(`No verified jobs on Djinni page ${page}`, "djinni_html_structure_error", 200, { page });
          }
          pagesFetched++;
          invalidJobCount += response.invalidJobCount ?? 0;
          stats.fetchedCount += response.jobs.length;
          batches.push(response.jobs);
          if (!response.hasNextPage) active.delete(keyword);
        }
      } catch (error) {
        if (!(error instanceof DjinniHtmlError) || !canKeepPartialResult(error)) throw error;
        interruption = error;
        hasMore = true;
      } finally {
        // A provider interruption must not discard other batches or mask a write error.
        await persistRound(batches);
      }
      if (interruption) break;
    }
    // Keep walking mixed pages; a malformed sibling must not hide later valid jobs.
    if (invalidJobCount) {
      interruption ??= new DjinniHtmlError(
        "Some Djinni job records had no identifier, URL or title", "djinni_html_structure_error", 200, { invalidJobCount }
      );
    }
    hasMore ||= active.size > 0 || !!interruption;
    if (interruption) {
      if (!stats.acceptedCount) throw interruption;
      // Partial sync follows the existing feed-association path for saved rows.
      await recordError(interruption);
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
        ...(interruption ? { errorCode: interruption.code } : {}),
        ...(invalidJobCount ? { invalidJobCount } : {}),
      },
    }, { skipRetention: !!interruption });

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

    await recordError(normalizedError);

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
