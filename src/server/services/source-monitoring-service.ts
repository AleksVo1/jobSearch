import { and, desc, inArray, notLike, sql } from "drizzle-orm";

import { vacancySources, type VacancySource } from "@/features/vacancies/types";
import { getDb } from "@/lib/db";
import { resolveOwnerKey } from "@/lib/auth/identity";
import { parserErrors, parserRuns, vacancies } from "@/lib/db/schema";
import { vacancyOwnedBy } from "@/server/services/vacancy-access";
import { displayedRunStatus } from "./displayed-run-status";

type SourceMode = "api" | "direct" | "planned";
type SourceState = "healthy" | "warning" | "error" | "idle" | "planned" | "running";

interface SourceDefinition {
  source: VacancySource;
  name: string;
  description: string;
  mode: SourceMode;
  priority: number;
  enabledByDefault: boolean;
  cronPath: string | null;
}

export interface SourceStatusItem extends SourceDefinition {
  state: SourceState;
  lastRunAt: Date | null;
  lastSuccessAt: Date | null;
  lastFullSuccessAt: Date | null;
  lastErrorAt: Date | null;
  latestRunStatus: string | null;
  latestErrorMessage: string | null;
  vacancyCount: number;
  configured: boolean;
  latestRunStats: {
    fetchedCount: number;
    deferredCount: number | null;
    duplicateCount: number;
    createdCount: number;
    updatedCount: number;
    errorCount: number;
    durationMs: number | null;
  } | null;
}

export interface ParserRunListItem {
  id: string;
  source: VacancySource;
  status: string;
  triggerType: string;
  startedAt: Date;
  finishedAt: Date | null;
  fetchedCount: number;
  acceptedCount: number;
  createdCount: number;
  updatedCount: number;
  duplicateCount: number;
  errorCount: number;
  durationMs: number | null;
  details: unknown;
}

export interface ParserErrorListItem {
  id: string;
  source: VacancySource;
  parserRunId: string | null;
  code: string | null;
  message: string;
  retryable: boolean;
  occurredAt: Date;
}

const sourceDefinitions: SourceDefinition[] = [
  {
    source: "dou",
    name: "DOU",
    description: "Ukrainian tech vacancies collected from direct job pages.",
    mode: "direct",
    priority: 1,
    enabledByDefault: true,
    cronPath: "/api/cron/dou",
  },
  {
    source: "djinni",
    name: "Djinni",
    description: "Vacancies from Djinni with direct listings and structured matching.",
    mode: "direct",
    priority: 2,
    enabledByDefault: true,
    cronPath: "/api/cron/djinni",
  },
  {
    source: "robota",
    name: "robota.ua",
    description: "QA vacancies from robota.ua with full job descriptions.",
    mode: "api",
    priority: 3,
    enabledByDefault: true,
    cronPath: "/api/cron/robota",
  },
];

function isMissingOperationalTablesError(error: unknown) {
  if (!(error instanceof Error)) {
    return false;
  }

  return (
    error.message.includes('relation "parser_runs" does not exist') ||
    error.message.includes('relation "parser_errors" does not exist') ||
    error.message.includes('relation "vacancies" does not exist') ||
    error.message.includes("DATABASE_URL is not configured")
  );
}

function isSupportedSource(source: string): source is VacancySource {
  return vacancySources.includes(source as VacancySource);
}

function isSourceConfigured(source: VacancySource) {
  switch (source) {
    case "robota":
    case "dou":
    case "djinni":
      return true;
    default:
      return false;
  }
}

// Some providers report a partial run without counting deferred listings.
// A missing or invalid count must never be presented as a measured zero.
function deferredCount(details: unknown): number | null {
  if (!details || typeof details !== "object" || Array.isArray(details) || !("deferred" in details)) return null;
  const count = details.deferred;
  return typeof count === "number" && Number.isSafeInteger(count) && count >= 0 ? count : null;
}

// New rows start with database-default zeros. Only a completed parser writes
// measured totals; expiring a run on read or via the stale sweep does not.
export function hasRecordedStats(run: Pick<ParserRunListItem,
  "status" | "finishedAt" | "details" | "durationMs" | "errorCount" | "fetchedCount" | "acceptedCount"
>) {
  if (run.status === "running" || !run.finishedAt) return false;
  const details = run.details;
  if (details && typeof details === "object" && "errorCode" in details && details.errorCode === "sync_stale_timeout") {
    return false;
  }
  if (run.status === "success" || run.status === "partial") return true;
  return run.durationMs != null || run.errorCount > 0 || run.fetchedCount > 0 || run.acceptedCount > 0;
}

function deriveSourceState(input: {
  mode: SourceMode;
  configured: boolean;
  latestRunStatus: string | null;
  lastErrorAt: Date | null;
  lastSuccessAt: Date | null;
}) {
  if (input.mode === "planned") {
    return "planned" satisfies SourceState;
  }
  if (!input.configured) {
    return "warning" satisfies SourceState;
  }
  if (input.latestRunStatus === "running") {
    return "running" satisfies SourceState;
  }
  if (input.latestRunStatus === "failed") {
    return "error" satisfies SourceState;
  }
  if (input.latestRunStatus === "partial") {
    return "warning" satisfies SourceState;
  }
  if (input.latestRunStatus === "success" || input.lastSuccessAt) {
    return "healthy" satisfies SourceState;
  }
  if (input.lastErrorAt) {
    return "error" satisfies SourceState;
  }
  return "idle" satisfies SourceState;
}

export async function listSourceStatuses(snapshot?: { runs: (typeof parserRuns.$inferSelect)[]; errors: (typeof parserErrors.$inferSelect)[]; now?: number }): Promise<SourceStatusItem[]> {
  const db = getDb();

  try {
    const ownerKey = await resolveOwnerKey();
    const [runs, errors, counts] = await Promise.all([
      snapshot ? Promise.resolve(snapshot.runs) : db.select().from(parserRuns).orderBy(desc(parserRuns.startedAt)).limit(100),
      snapshot ? Promise.resolve(snapshot.errors) : db.select().from(parserErrors).orderBy(desc(parserErrors.occurredAt)).limit(100),
      db
        .select({
          source: vacancies.source,
          count: sql<number>`count(*)::int`,
        })
        .from(vacancies)
        .where(and(vacancyOwnedBy(ownerKey), notLike(vacancies.externalId, "manual-%")))
        .groupBy(vacancies.source),
    ]);

    const now = snapshot?.now ?? Date.now();
    return sourceDefinitions.map((definition) => {
      const latestRun = runs.find((item) => item.source === definition.source) ?? null;
      const latestRunStatus = latestRun ? displayedRunStatus(latestRun, now) : null;
      const latestRunIsStale = latestRun?.status === "running" && latestRunStatus === "failed";
      const latestError = errors.find((item) => item.source === definition.source) ?? null;
      const lastSuccessRun = runs.find((item) => item.source === definition.source && (item.status === "success" || (item.status === "partial" && (item.createdCount > 0 || item.updatedCount > 0 || item.acceptedCount > 0)))) ?? null;
      // Keep the legacy partial-with-data timestamp for consumers that need it.
      const lastFullRun = runs.find((item) => item.source === definition.source && item.status === "success");
      const countEntry = counts.find((item) => item.source === definition.source) ?? null;
      const configured = isSourceConfigured(definition.source);

      return {
        ...definition,
        configured,
        vacancyCount: countEntry?.count ?? 0,
        latestRunStatus,
        lastRunAt: latestRun?.startedAt ?? null,
        lastSuccessAt: lastSuccessRun?.finishedAt ?? lastSuccessRun?.startedAt ?? null,
        lastFullSuccessAt: lastFullRun?.finishedAt ?? lastFullRun?.startedAt ?? null,
        lastErrorAt: latestError?.occurredAt ?? null,
        latestErrorMessage: latestError?.parserRunId === latestRun?.id
          ? latestError?.message ?? null
          : latestRunIsStale ? "The previous sync did not finish and was marked as stale. You can start a new sync." : null,
        latestRunStats: latestRun && hasRecordedStats(latestRun)
          ? {
              fetchedCount: latestRun.fetchedCount,
              deferredCount: deferredCount(latestRun.details),
              duplicateCount: latestRun.duplicateCount,
              createdCount: latestRun.createdCount,
              updatedCount: latestRun.updatedCount,
              errorCount: latestRun.errorCount,
              durationMs: latestRun.durationMs,
            }
          : null,
        state: deriveSourceState({
          mode: definition.mode,
          configured,
          latestRunStatus,
          lastErrorAt: latestError?.occurredAt ?? null,
          lastSuccessAt: lastSuccessRun?.finishedAt ?? lastSuccessRun?.startedAt ?? null,
        }),
      };
    });
  } catch (error) {
    if (isMissingOperationalTablesError(error)) {
      return sourceDefinitions.map((definition) => ({
        ...definition,
        configured: isSourceConfigured(definition.source),
        state: definition.mode === "planned" ? "planned" : "idle",
        lastRunAt: null,
        lastSuccessAt: null,
        lastFullSuccessAt: null,
        lastErrorAt: null,
        latestRunStatus: null,
        latestErrorMessage: null,
        vacancyCount: 0,
        latestRunStats: null,
      }));
    }

    throw error;
  }
}

function visibleParserRuns(runs: (typeof parserRuns.$inferSelect)[], limit: number, now: number) {
  return runs
    .filter((run) => isSupportedSource(String(run.source)))
    .slice(0, limit)
    .map((run) => ({ ...run, status: displayedRunStatus(run, now) })) as ParserRunListItem[];
}

// The history page handles the two reads independently. A failed read must
// not look like an empty log. Filter before limiting so legacy sources cannot
// displace newer supported runs or hide the "show more" action.
export async function listRecentParserRuns(limit = 20): Promise<ParserRunListItem[]> {
  const runs = await getDb().select().from(parserRuns)
    .where(inArray(parserRuns.source, [...vacancySources]))
    .orderBy(desc(parserRuns.startedAt), desc(parserRuns.id))
    .limit(limit);
  return visibleParserRuns(runs, limit, Date.now());
}

export async function listRecentParserErrors(limit = 20) {
  return getDb().select({
    id: parserErrors.id,
    source: parserErrors.source,
    code: parserErrors.code,
    retryable: parserErrors.retryable,
    occurredAt: parserErrors.occurredAt,
  }).from(parserErrors)
    .where(inArray(parserErrors.source, [...vacancySources]))
    .orderBy(desc(parserErrors.occurredAt), desc(parserErrors.id))
    .limit(limit);
}

export async function getParserOverview(runLimit = 8) {
  const db = getDb();
  let allRuns: (typeof parserRuns.$inferSelect)[] = [];
  let allErrors: (typeof parserErrors.$inferSelect)[] = [];
  try {
    [allRuns, allErrors] = await Promise.all([
      db.select().from(parserRuns).orderBy(desc(parserRuns.startedAt)).limit(100),
      db.select().from(parserErrors).orderBy(desc(parserErrors.occurredAt)).limit(100),
    ]);
  } catch (error) {
    if (!isMissingOperationalTablesError(error)) throw error;
  }
  const now = Date.now();
  const recentErrors = allErrors.filter((item) => isSupportedSource(String(item.source))) as ParserErrorListItem[];
  const statuses = await listSourceStatuses({ runs: allRuns, errors: allErrors, now });
  const runs = visibleParserRuns(allRuns, runLimit, now);
  const errors = recentErrors.slice(0, 8);

  return {
    statuses,
    runs,
    errors,
    totalSources: vacancySources.length,
    healthySources: statuses.filter((item) => item.state === "healthy").length,
  };
}
