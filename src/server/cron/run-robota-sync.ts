import { and, desc, eq, isNotNull, sql } from "drizzle-orm";

import { getDb } from "@/lib/db";
import { parserRuns, vacancies } from "@/lib/db/schema";
import { RobotaError, type RobotaProgress, searchRobotaVacancies } from "@/server/connectors/robota/client";
import { mapRobotaVacancy } from "@/server/connectors/robota/mapper";
import { completeParserRun, createParserRun, logParserError } from "@/server/services/parser-run-service";
import { persistVacancy } from "@/server/services/vacancy-persistence";
import { refreshSubscribedVacancies } from "@/server/services/vacancy-access";

const RUN_BUDGET_MS = 110_000;

export async function runRobotaSync(options: { triggerType?: string } = {}) {
  const startedAt = Date.now();
  const run = await createParserRun("robota", options.triggerType ?? "manual");
  const stats = { fetchedCount: 0, acceptedCount: 0, createdCount: 0, updatedCount: 0, duplicateCount: 0, errorCount: 0 };

  let progress: RobotaProgress | undefined;
  try {
    const db = getDb();
    const [known, [previous]] = await Promise.all([
      db.select({
        externalId: vacancies.externalId,
        date: sql<string | null>`${vacancies.sourcePayload}->>'date'`,
      }).from(vacancies).where(eq(vacancies.source, "robota")),
      db.select({ details: parserRuns.details }).from(parserRuns).where(and(
        eq(parserRuns.source, "robota"), isNotNull(parserRuns.finishedAt),
        sql`${parserRuns.details}->'robotaQueueV1' is not null`,
      )).orderBy(desc(parserRuns.startedAt), desc(parserRuns.id)).limit(1),
    ]);
    const previousQueue = previous?.details && typeof previous.details === "object" && "robotaQueueV1" in previous.details
      ? previous.details.robotaQueueV1 : undefined;
    const knownDates = new Map(known.map(({ externalId, date }) => [Number(externalId), date] as const));
    const response = await searchRobotaVacancies(knownDates, undefined, previousQueue);
    stats.fetchedCount = response.fetchedCount;
    stats.duplicateCount = response.unchangedCount;
    stats.acceptedCount = response.unchangedCount;

    stats.errorCount = response.errors.length;
    progress = {
      pages: response.pages, hasMore: response.hasMore,
      deferred: response.deferred + response.jobs.length, robotaQueueV1: response.robotaQueueV1,
    };
    for (const job of response.jobs) {
      if (Date.now() >= startedAt + RUN_BUDGET_MS) break;
      // Rotate even a failed attempt behind untried jobs, but count only a
      // committed write. A retry stays eligible on the next run.
      if (progress.robotaQueueV1?.[0] === job.id) {
        progress.robotaQueueV1.shift();
        progress.robotaQueueV1.push(job.id);
      }
      const result = await persistVacancy(mapRobotaVacancy(job), { precomputeMatch: false, skipUnchanged: true });
      progress.deferred--;
      stats.acceptedCount++;
      if (result.action === "created") stats.createdCount++;
      else if (result.action === "updated") stats.updatedCount++;
      else stats.duplicateCount++;
    }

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
    const status = response.hasMore || progress.deferred || firstFailure ? "partial" : "success";
    if (options.triggerType === "cron") await refreshSubscribedVacancies("robota");
    await completeParserRun(run.id, {
      status, ...stats,
      details: { ...progress },
    });
    return { runId: run.id, status, ...stats };
  } catch (error) {
    const code = error instanceof RobotaError ? error.code : "robota_unexpected_error";
    const message = error instanceof Error ? error.message : "Unknown robota.ua sync error";
    if (error instanceof RobotaError && error.progress) {
      const { fetchedCount, errorCount, ...observed } = error.progress;
      stats.fetchedCount = fetchedCount;
      stats.errorCount = errorCount;
      progress = observed;
    } else {
      stats.errorCount++;
    }
    await logParserError(run.id, { source: "robota", code, message, retryable: error instanceof RobotaError && error.retryable });
    await completeParserRun(run.id, { status: "failed", ...stats, details: { ...progress, errorCode: code } });
    throw error;
  }
}
