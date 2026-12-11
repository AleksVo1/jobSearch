import { eq, sql } from "drizzle-orm";

import { getDb } from "@/lib/db";
import { vacancies } from "@/lib/db/schema";
import { RobotaError, searchRobotaVacancies } from "@/server/connectors/robota/client";
import { mapRobotaVacancy } from "@/server/connectors/robota/mapper";
import { completeParserRun, createParserRun, logParserError } from "@/server/services/parser-run-service";
import { persistVacancy } from "@/server/services/vacancy-persistence";
import { refreshSubscribedVacancies } from "@/server/services/vacancy-access";

const RUN_BUDGET_MS = 110_000;

export async function runRobotaSync(options: { triggerType?: string } = {}) {
  const startedAt = Date.now();
  const run = await createParserRun("robota", options.triggerType ?? "manual");
  const stats = { fetchedCount: 0, acceptedCount: 0, createdCount: 0, updatedCount: 0, duplicateCount: 0, errorCount: 0 };

  try {
    const known = await getDb().select({
      externalId: vacancies.externalId,
      date: sql<string | null>`${vacancies.sourcePayload}->>'date'`,
    }).from(vacancies).where(eq(vacancies.source, "robota"));
    const knownDates = new Map(known.flatMap(({ externalId, date }) => date ? [[Number(externalId), date] as const] : []));
    const response = await searchRobotaVacancies(knownDates);
    stats.fetchedCount = response.fetchedCount;
    stats.duplicateCount = response.unchangedCount;
    stats.acceptedCount = response.unchangedCount;

    let deferredWrites = 0;
    for (const [index, job] of response.jobs.entries()) {
      if (Date.now() >= startedAt + RUN_BUDGET_MS) {
        deferredWrites = response.jobs.length - index;
        break;
      }
      stats.acceptedCount++;
      const result = await persistVacancy(mapRobotaVacancy(job), { precomputeMatch: false, skipUnchanged: true });
      if (result.action === "created") stats.createdCount++;
      else if (result.action === "updated") stats.updatedCount++;
      else stats.duplicateCount++;
    }

    stats.errorCount = response.errors.length;
    const firstFailure = response.errors[0]?.error;
    if (firstFailure) {
      await logParserError(run.id, {
        source: "robota",
        code: firstFailure.code,
        message: `${response.errors.length} robota.ua requests or records failed. ${firstFailure.message}`,
        details: { errors: response.errors.map(({ id, error }) => ({ id, code: error.code })) },
        retryable: response.errors.some(({ error }) => error.retryable),
      });
    }
    const deferred = response.deferred + deferredWrites;
    const status = response.hasMore || deferred || firstFailure ? "partial" : "success";
    if (options.triggerType === "cron") await refreshSubscribedVacancies("robota");
    await completeParserRun(run.id, {
      status, ...stats,
      details: { pages: response.pages, hasMore: response.hasMore, deferred },
    });
    return { runId: run.id, status, ...stats };
  } catch (error) {
    const code = error instanceof RobotaError ? error.code : "robota_unexpected_error";
    const message = error instanceof Error ? error.message : "Unknown robota.ua sync error";
    stats.errorCount++;
    await logParserError(run.id, { source: "robota", code, message, retryable: error instanceof RobotaError && error.retryable });
    await completeParserRun(run.id, { status: "failed", ...stats, details: { errorCode: code } });
    throw error;
  }
}
