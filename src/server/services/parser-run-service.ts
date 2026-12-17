import { and, desc, eq, sql } from "drizzle-orm";

import { NATIVE_RUN_TIMEOUT_MS } from "./displayed-run-status";
import type { VacancySource } from "@/features/vacancies/types";
import { getDb } from "@/lib/db";
import { deleteExpiredVacancies } from "@/server/services/vacancy-retention-service";
import { parserErrors, parserRuns } from "@/lib/db/schema";

export async function createParserRun(
  source: VacancySource,
  triggerType: string
) {
  // All native entry points, including cron, reserve before any provider call.
  // Release the transaction/pooled connection immediately after reservation.
  return getDb().transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(1846211897, hashtext(${source}::text))`);
    const running = and(eq(parserRuns.source, source), eq(parserRuns.status, "running"));
    await tx.update(parserRuns).set({
      status: "failed",
      finishedAt: sql`clock_timestamp()`,
      details: { errorCode: "sync_stale_timeout" },
    }).where(and(running, sql`${parserRuns.startedAt} <= clock_timestamp() - ${NATIVE_RUN_TIMEOUT_MS} * interval '1 millisecond'`));
    const [active] = await tx.select({ id: parserRuns.id }).from(parserRuns).where(running).limit(1);
    if (active) return null;
    const [run] = await tx.insert(parserRuns).values({
      source, triggerType, status: "running", startedAt: sql`clock_timestamp()`,
    }).returning();
    return run;
  });
}

export async function completeParserRun(
  runId: string,
  payload: {
    status: "success" | "partial" | "failed";
    fetchedCount: number;
    acceptedCount: number;
    createdCount: number;
    updatedCount: number;
    duplicateCount: number;
    errorCount: number;
    details?: Record<string, unknown>;
  },
  options: { skipRetention?: boolean } = {}
) {
  const db = getDb();
  const shouldCleanUp = !options.skipRetention &&
    (payload.status === "success" || (payload.status === "partial" && payload.acceptedCount > 0));
  const removedExpiredCount = shouldCleanUp ? await deleteExpiredVacancies() : 0;
  const now = new Date();
  const [existingRun] = await db
    .select({ startedAt: parserRuns.startedAt })
    .from(parserRuns)
    .where(eq(parserRuns.id, runId))
    .limit(1);

  const durationMs = existingRun?.startedAt
    ? Math.max(0, now.getTime() - existingRun.startedAt.getTime())
    : null;

  await db
    .update(parserRuns)
    .set({
      status: payload.status,
      finishedAt: now,
      fetchedCount: payload.fetchedCount,
      acceptedCount: payload.acceptedCount,
      createdCount: payload.createdCount,
      updatedCount: payload.updatedCount,
      duplicateCount: payload.duplicateCount,
      errorCount: payload.errorCount,
      durationMs,
      details: { ...payload.details, removedExpiredCount },
    })
    .where(and(eq(parserRuns.id, runId), eq(parserRuns.status, "running")));
}

export async function logParserError(
  runId: string,
  payload: {
    source: VacancySource;
    code: string;
    message: string;
    details?: Record<string, unknown> | string;
    retryable?: boolean;
  }
) {
  const db = getDb();

  await db.insert(parserErrors).values({
    parserRunId: runId,
    source: payload.source,
    code: payload.code,
    message: payload.message,
    details:
      typeof payload.details === "string"
        ? { message: payload.details }
        : payload.details ?? null,
    retryable: payload.retryable ?? false,
  });
}

export async function getLatestParserRun(source: VacancySource) {
  const db = getDb();

  const [run] = await db
    .select()
    .from(parserRuns)
    .where(eq(parserRuns.source, source))
    .orderBy(desc(parserRuns.startedAt))
    .limit(1);

  return run ?? null;
}
