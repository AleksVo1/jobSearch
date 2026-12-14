import { sql, type SQL } from "drizzle-orm";
import type { getDb } from "@/lib/db";

export interface SourceRefreshScope {
  readonly provider: "jobicy" | "himalayas";
  readonly country: "UA";
  readonly filter: "qa" | "manual-qa" | "automation-qa";
  readonly version: 1;
}
export interface SourceRefreshLease {
  readonly scope: SourceRefreshScope;
  readonly fence: string;
  readonly startedAt: string;
  readonly leaseUntil: string;
  readonly nextPassAt: string;
}
type SourceJob = Readonly<Record<string, unknown>>;
export type SourceCompletion =
  | { outcome: "complete"; jobs: readonly SourceJob[] }
  | { outcome: "partial" | "outage" | "aborted" }
  | { outcome: "backoff"; retryAfterMs: number | null };

type BlockReason = "disabled" | "invalid_scope" | "invalid_completion" | "invalid_snapshot" |
  "hourly_limit" | "request_spacing" | "attempt_limit" | "stale_lease" | "busy" | "unavailable" | "cooldown" | "no_attempt";
export type SourceRefreshBlocked = { kind: "blocked"; reason: BlockReason; retryAt: string | null };
type Permit = { kind: "reserved"; attempt: number; reservedAt: string; leaseUntil: string };
type Finished = { kind: "recorded"; outcome: SourceCompletion["outcome"]; published: boolean;
  recordedAt: string; cooldownActive: boolean; retryAt: string | null };
type Snapshot = { kind: "snapshot"; freshness: "fresh" | "stale" | "unavailable"; fence: string | null;
  fetchedAt: string | null; jobs: SourceJob[] | null;
  latestAttempt: { fence: string; at: string; outcome: string } | null; cooldownActive: boolean; retryAt: string | null };
type Database = Pick<ReturnType<typeof getDb>, "execute">;
type JsonObject = Record<string, unknown>;

const REASONS = new Set<string>(["disabled", "invalid_scope", "invalid_completion", "invalid_snapshot", "hourly_limit",
  "request_spacing", "attempt_limit", "stale_lease", "busy", "unavailable", "cooldown", "no_attempt"]);
const OUTCOMES = new Set<string>(["complete", "partial", "outage", "backoff", "aborted"]);
const MAX_BYTES = 262144;
const MAX_FENCE = BigInt("9223372036854775807");

function object(value: unknown): value is JsonObject {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function time(value: unknown): value is string {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}
function fenceOf(value: unknown): value is string {
  return typeof value === "string" && /^[1-9]\d{0,18}$/u.test(value) && BigInt(value) <= MAX_FENCE;
}
function scopeOf(value: unknown): SourceRefreshScope | null {
  if (!object(value) || (value.provider !== "jobicy" && value.provider !== "himalayas") ||
    (value.filter !== "qa" && value.filter !== "manual-qa" && value.filter !== "automation-qa") ||
    value.country !== "UA" || value.version !== 1) return null;
  return Object.freeze({ provider: value.provider, filter: value.filter, country: value.country, version: value.version });
}
function blocked(reason: BlockReason, retryAt: unknown = null): SourceRefreshBlocked {
  return { kind: "blocked", reason, retryAt: time(retryAt) ? retryAt : null };
}
function parameters(scope: SourceRefreshScope) {
  return sql`${scope.provider}::text, ${scope.country}::text, ${scope.filter}::text, ${scope.version}::integer`;
}

export function createSourceRefreshStore(options: { database: () => Database; enabled?: () => boolean }) {
  const enabled = () => {
    try { return options.enabled?.() === true; }
    catch { return false; }
  };
  async function execute<T>(stmt: SQL, parse: (raw: JsonObject) => T | null): Promise<T | SourceRefreshBlocked> {
    if (!enabled()) return blocked("disabled");
    try {
      const rows = await options.database().execute<{ value: unknown }>(stmt);
      const value = rows[0]?.value;
      if (!object(value)) return blocked("unavailable");
      if (value.kind === "blocked" && typeof value.reason === "string" && REASONS.has(value.reason)) {
        return blocked(value.reason as BlockReason, value.retryAt);
      }
      return parse(value) ?? blocked("unavailable");
    } catch {
      // No retries, driver errors, or fallbacks to per-process permissions.
      return blocked("unavailable");
    }
  }

  async function claim(input: SourceRefreshScope) {
    const scope = scopeOf(input);
    if (!scope) return blocked("invalid_scope");
    return execute(sql`SELECT jobsearch_source_stage1.claim(${parameters(scope)}) AS value`, (value) => {
      if (value.kind !== "granted" || !fenceOf(value.fence) || !time(value.startedAt) ||
        !time(value.leaseUntil) || !time(value.nextPassAt)) return null;
      const lease: SourceRefreshLease = Object.freeze({
        scope, fence: value.fence, startedAt: value.startedAt, leaseUntil: value.leaseUntil, nextPassAt: value.nextPassAt,
      });
      return { kind: "granted" as const, lease };
    });
  }

  async function reserve(lease: SourceRefreshLease) {
    const scope = scopeOf(lease.scope);
    if (!scope || !fenceOf(lease.fence)) return blocked("invalid_scope");
    return execute<Permit>(sql`SELECT jobsearch_source_stage1.reserve_request(${parameters(scope)}, ${lease.fence}::bigint) AS value`, (value) => {
      if (value.kind !== "reserved" || typeof value.attempt !== "number" || !Number.isInteger(value.attempt) ||
        value.attempt < 1 || value.attempt > 5 || !time(value.reservedAt) || !time(value.leaseUntil)) return null;
      return { kind: "reserved", attempt: value.attempt, reservedAt: value.reservedAt, leaseUntil: value.leaseUntil };
    });
  }

  async function finish(lease: SourceRefreshLease, completion: SourceCompletion) {
    const scope = scopeOf(lease.scope);
    if (!scope || !fenceOf(lease.fence)) return blocked("invalid_scope");
    if (!completion || !OUTCOMES.has(completion.outcome)) return blocked("invalid_completion");
    if (!enabled()) return blocked("disabled");
    let jobs: string | null = null;
    let retry: string | null = null;
    if (completion.outcome === "complete") {
      if (!Array.isArray(completion.jobs) || completion.jobs.length > 50) return blocked("invalid_snapshot");
      try {
        jobs = JSON.stringify(completion.jobs);
        if (!jobs || Buffer.byteLength(jobs, "utf8") > MAX_BYTES) return blocked("invalid_snapshot");
      } catch { return blocked("invalid_snapshot"); }
    } else if (completion.outcome === "backoff" && completion.retryAfterMs !== null) {
      if (!Number.isSafeInteger(completion.retryAfterMs) || completion.retryAfterMs < 0) return blocked("invalid_completion");
      retry = String(completion.retryAfterMs);
    }
    return execute<Finished>(sql`SELECT jobsearch_source_stage1.finish(
      ${parameters(scope)}, ${lease.fence}::bigint, ${completion.outcome}::text, ${jobs}::jsonb, ${retry}::bigint
    ) AS value`, (value) => {
      if (value.kind !== "recorded" || value.outcome !== completion.outcome || typeof value.published !== "boolean" ||
        !time(value.recordedAt) || typeof value.cooldownActive !== "boolean") return null;
      return { kind: "recorded", outcome: completion.outcome, published: value.published, recordedAt: value.recordedAt,
        cooldownActive: value.cooldownActive, retryAt: time(value.retryAt) ? value.retryAt : null };
    });
  }

  async function read(scopeInput: SourceRefreshScope) {
    const scope = scopeOf(scopeInput);
    if (!scope) return blocked("invalid_scope");
    return execute<Snapshot>(sql`SELECT jobsearch_source_stage1.read_scope(${parameters(scope)}) AS value`, (value) => {
      if (value.kind !== "snapshot" ||
        (value.freshness !== "fresh" && value.freshness !== "stale" && value.freshness !== "unavailable") ||
        typeof value.cooldownActive !== "boolean") return null;
      const attempt = object(value.latestAttempt) && fenceOf(value.latestAttempt.fence) &&
        time(value.latestAttempt.at) && typeof value.latestAttempt.outcome === "string"
        ? { fence: value.latestAttempt.fence, at: value.latestAttempt.at, outcome: value.latestAttempt.outcome } : null;
      const available = value.freshness !== "unavailable";
      if (available && (!Array.isArray(value.jobs) || value.jobs.length > 50 || !value.jobs.every(object) ||
        !fenceOf(value.fence) || !time(value.fetchedAt))) return null;
      return { kind: "snapshot", freshness: value.freshness,
        fence: available && fenceOf(value.fence) ? value.fence : null,
        fetchedAt: available && time(value.fetchedAt) ? value.fetchedAt : null,
        jobs: available && Array.isArray(value.jobs) ? value.jobs as SourceJob[] : null,
        latestAttempt: attempt, cooldownActive: value.cooldownActive, retryAt: time(value.retryAt) ? value.retryAt : null };
    });
  }

  return Object.freeze({ enabled, claim, reserve, finish, read });
}

/** No default I/O. The caller must inject work and separately bound it within the reserved time. */
export async function withReservedExternalSourceRequest<T>(
  store: ReturnType<typeof createSourceRefreshStore>, lease: SourceRefreshLease, work: (permit: Permit) => Promise<T>,
) {
  const permit = await store.reserve(lease);
  if (permit.kind !== "reserved") return permit;
  if (!store.enabled()) return blocked("disabled");
  return { kind: "ran" as const, attempt: permit.attempt, value: await work(permit) };
}
