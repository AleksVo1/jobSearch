import { desc, sql } from "drizzle-orm";

import { vacancySources, type VacancySource } from "@/features/vacancies/types";
import { getDb } from "@/lib/db";
import { parserErrors, parserRuns, vacancies } from "@/lib/db/schema";
import { countConfiguredGreenhouseBoards } from "@/server/services/greenhouse-company-service";

type SourceMode = "api" | "direct" | "planned";
type SourceState = "healthy" | "warning" | "error" | "idle" | "planned";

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
  lastErrorAt: Date | null;
  latestRunStatus: string | null;
  latestErrorMessage: string | null;
  vacancyCount: number;
  configured: boolean;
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
    source: "greenhouse",
    name: "Greenhouse",
    description: "Direct employer career pages with high-priority QA openings.",
    mode: "direct",
    priority: 1,
    enabledByDefault: true,
    cronPath: "/api/cron/greenhouse",
  },
  {
    source: "dou",
    name: "DOU",
    description: "Ukrainian tech vacancies collected from direct job pages.",
    mode: "direct",
    priority: 2,
    enabledByDefault: true,
    cronPath: "/api/cron/dou",
  },
  {
    source: "djinni",
    name: "Djinni",
    description: "QA vacancies from Djinni with direct listings and structured matching.",
    mode: "direct",
    priority: 3,
    enabledByDefault: true,
    cronPath: "/api/cron/djinni",
  },
  {
    source: "arbeitnow",
    name: "Arbeitnow",
    description: "Remote and international roles collected from a public jobs feed.",
    mode: "api",
    priority: 4,
    enabledByDefault: true,
    cronPath: "/api/cron/arbeitnow",
  },
  {
    source: "jooble",
    name: "Jooble",
    description: "Aggregator source used to discover additional QA opportunities.",
    mode: "api",
    priority: 5,
    enabledByDefault: true,
    cronPath: "/api/cron/jooble",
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

function isSourceConfigured(source: VacancySource) {
  switch (source) {
    case "jooble":
      return Boolean(process.env.JOOBLE_API_KEY?.trim());
    case "dou":
    case "arbeitnow":
    case "djinni":
      return true;
    default:
      return false;
  }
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

export async function listSourceStatuses(): Promise<SourceStatusItem[]> {
  const db = getDb();

  try {
    const [runs, errors, counts, greenhouseBoardCount] = await Promise.all([
      db
        .select()
        .from(parserRuns)
        .orderBy(desc(parserRuns.startedAt)),
      db
        .select()
        .from(parserErrors)
        .orderBy(desc(parserErrors.occurredAt)),
      db
        .select({
          source: vacancies.source,
          count: sql<number>`count(*)::int`,
        })
        .from(vacancies)
        .groupBy(vacancies.source),
      countConfiguredGreenhouseBoards(),
    ]);

    return sourceDefinitions.map((definition) => {
      const latestRun = runs.find((item) => item.source === definition.source) ?? null;
      const latestError =
        errors.find((item) => item.source === definition.source) ?? null;
      const lastSuccessRun =
        runs.find(
          (item) => item.source === definition.source && item.status === "success"
        ) ?? null;
      const countEntry =
        counts.find((item) => item.source === definition.source) ?? null;
      const configured =
        definition.source === "greenhouse"
          ? greenhouseBoardCount > 0
          : isSourceConfigured(definition.source);

      return {
        ...definition,
        configured,
        vacancyCount: countEntry?.count ?? 0,
        latestRunStatus: latestRun?.status ?? null,
        lastRunAt: latestRun?.startedAt ?? null,
        lastSuccessAt: lastSuccessRun?.finishedAt ?? lastSuccessRun?.startedAt ?? null,
        lastErrorAt: latestError?.occurredAt ?? null,
        latestErrorMessage: latestError?.message ?? null,
        state: deriveSourceState({
          mode: definition.mode,
          configured,
          latestRunStatus: latestRun?.status ?? null,
          lastErrorAt: latestError?.occurredAt ?? null,
          lastSuccessAt: lastSuccessRun?.finishedAt ?? lastSuccessRun?.startedAt ?? null,
        }),
      };
    });
  } catch (error) {
    if (isMissingOperationalTablesError(error)) {
      const greenhouseBoardCount = await countConfiguredGreenhouseBoards();
      return sourceDefinitions.map((definition) => ({
        ...definition,
        configured:
          definition.source === "greenhouse"
            ? greenhouseBoardCount > 0
            : isSourceConfigured(definition.source),
        state: definition.mode === "planned" ? "planned" : "idle",
        lastRunAt: null,
        lastSuccessAt: null,
        lastErrorAt: null,
        latestRunStatus: null,
        latestErrorMessage: null,
        vacancyCount: 0,
      }));
    }

    throw error;
  }
}

export async function listRecentParserRuns(limit = 20): Promise<ParserRunListItem[]> {
  const db = getDb();

  try {
    return await db
      .select()
      .from(parserRuns)
      .orderBy(desc(parserRuns.startedAt))
      .limit(limit);
  } catch (error) {
    if (isMissingOperationalTablesError(error)) {
      return [];
    }

    throw error;
  }
}

export async function listRecentParserErrors(
  limit = 20
): Promise<ParserErrorListItem[]> {
  const db = getDb();

  try {
    return await db
      .select()
      .from(parserErrors)
      .orderBy(desc(parserErrors.occurredAt))
      .limit(limit);
  } catch (error) {
    if (isMissingOperationalTablesError(error)) {
      return [];
    }

    throw error;
  }
}

export async function getParserOverview() {
  const statuses = await listSourceStatuses();
  const runs = await listRecentParserRuns(8);
  const errors = await listRecentParserErrors(8);

  return {
    statuses,
    runs,
    errors,
    totalSources: vacancySources.length,
    healthySources: statuses.filter((item) => item.state === "healthy").length,
  };
}
