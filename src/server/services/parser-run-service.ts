import { and, desc, eq, lt } from "drizzle-orm";

import type { VacancySource } from "@/features/vacancies/types";
import { getDb } from "@/lib/db";
import { deleteExpiredVacancies } from "@/server/services/vacancy-retention-service";
import { parserErrors, parserRuns } from "@/lib/db/schema";

export async function createParserRun(
  source: VacancySource,
  triggerType: string
) {
  await markStaleParserRunsFailed().catch(() => undefined);
  const db = getDb();
  const [run] = await db
    .insert(parserRuns)
    .values({
      source,
      triggerType,
      status: "running",
    })
    .returning();

  return run;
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
    .where(eq(parserRuns.id, runId));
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

export async function markStaleParserRunsFailed(staleAfterMs = 10 * 60 * 1000) {
  const db = getDb();
  const cutoff = new Date(Date.now() - staleAfterMs);
  const now = new Date();
  await db
    .update(parserRuns)
    .set({
      status: "failed",
      finishedAt: now,
      details: { errorCode: "sync_stale_timeout", reason: "Sync exceeded maximum runtime and was marked failed automatically." },
    })
    .where(and(eq(parserRuns.status, "running"), lt(parserRuns.startedAt, cutoff)));
}
