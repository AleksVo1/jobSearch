import { sql } from "drizzle-orm";
import type { createSourceRefreshStore, SourceRefreshBlocked, SourceRefreshScope } from "../../services/external-source-refresh-store";
import { externalId, fullDescription, record, sameScope } from "../external-source-stage2/shape";
import { canReadJobicy, type JobicyCacheDetailKey, type JobicyReadAudience } from "./jobicy-cache-read";
import type { JobicyCatalogPermit } from "./jobicy-refresh";

const SCOPE = Object.freeze({ provider: "jobicy", country: "UA", filter: "qa", version: 1 } as const satisfies SourceRefreshScope);
const OWNER_ID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/u;
const FENCE = /^[1-9]\d{0,18}$/u;
const MAX_FENCE = BigInt("9223372036854775807");
const PG_STAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?\+00:00$/u;
const ATTEMPT_OUTCOMES = new Set(["complete", "running", "partial", "outage", "backoff", "aborted", "interrupted"]);
type Snapshot = Extract<Awaited<ReturnType<ReturnType<typeof createSourceRefreshStore>["read"]>>, { kind: "snapshot" }>;
const JOB_PATH = /^\/jobs\/[a-z0-9][a-z0-9-]{0,300}\/?$/iu;
type VerifiedIdentity = { authenticated: boolean; ownerKey: string; user: { id: string } | null };
type Dependencies = {
  enabled?: () => boolean;
  configuredOwner: () => string | null;
  audience?: JobicyReadAudience;
  // Trusted, already-verified request context only; never parse HTTP identity here.
  verifiedIdentity: () => VerifiedIdentity | null;
  database: Parameters<typeof createSourceRefreshStore>[0]["database"];
};

function blocked(reason: SourceRefreshBlocked["reason"]): SourceRefreshBlocked {
  return { kind: "blocked", reason, retryAt: null };
}

function isFence(value: unknown): value is string {
  return typeof value === "string" && FENCE.test(value) && BigInt(value) <= MAX_FENCE;
}

function isUtcStamp(value: unknown): value is string {
  return typeof value === "string" && PG_STAMP.test(value) && Number.isFinite(Date.parse(value));
}

function ownedSnapshot(value: unknown): Snapshot | SourceRefreshBlocked {
  if (!record(value) || value.kind !== "snapshot" ||
      (value.freshness !== "fresh" && value.freshness !== "stale" && value.freshness !== "unavailable") ||
      typeof value.cooldownActive !== "boolean" ||
      (value.retryAt !== null && !isUtcStamp(value.retryAt))) return blocked("unavailable");
  const { freshness, fence, fetchedAt, jobs, latestAttempt, cooldownActive, retryAt } = value;
  let attempt: Snapshot["latestAttempt"] = null;
  if (latestAttempt !== null) {
    if (!record(latestAttempt) || !isFence(latestAttempt.fence) || !isUtcStamp(latestAttempt.at) ||
        typeof latestAttempt.outcome !== "string" || !ATTEMPT_OUTCOMES.has(latestAttempt.outcome)) return blocked("unavailable");
    attempt = { fence: latestAttempt.fence, at: latestAttempt.at, outcome: latestAttempt.outcome };
  }
  if (freshness === "unavailable") {
    if (fence !== null || fetchedAt !== null || jobs !== null) return blocked("unavailable");
    return { kind: "snapshot", freshness, fence, fetchedAt, jobs, latestAttempt: attempt, cooldownActive, retryAt };
  }
  if (!isFence(fence) || !isUtcStamp(fetchedAt) || !Array.isArray(jobs) || jobs.length > 50 || !jobs.every(record)) {
    return blocked("unavailable");
  }
  // Retain the exact canonical PostgreSQL string, including six fractional digits.
  return { kind: "snapshot", freshness, fence, fetchedAt, jobs, latestAttempt: attempt, cooldownActive, retryAt };
}

// Catalog activation preflight reads only the already verified shared publication.
// It has no viewer identity, details port, or fallback to the owner's private reader.
export async function readSharedJobicyPreflight(permit: JobicyCatalogPermit, database: ReturnType<Dependencies["database"]>) {
  const key = permit.catalogKey;
  try {
    if (!OWNER_ID.test(key) || permit.allowed() !== true) return blocked("disabled");
    const rows = await database.execute<{ value: unknown }>(
      sql`SELECT jobsearch_source_stage1.read_shared_jobicy_scope(${key}::uuid) AS value`);
    if (permit.allowed() !== true) return blocked("disabled");
    return rows.length === 1 ? ownedSnapshot(rows[0]?.value) : blocked("unavailable");
  } catch { return blocked("unavailable"); }
}

function nativeLink(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 1500 || !/^https:\/\/[\x21-\x7e]+$/u.test(value) || value.includes("\\")) return false;
  try {
    const url = new URL(value);
    return url.origin === "https://jobicy.com" && !url.username && !url.password && !url.port && JOB_PATH.test(url.pathname);
  } catch { return false; }
}

function exactKey(value: JobicyCacheDetailKey, owner: string): JobicyCacheDetailKey | null {
  if (!record(value) || !sameScope(value.scope, SCOPE) || value.source !== "jobicy" || value.ownerKey !== owner ||
    !externalId(value.externalId, "jobicy") || !isFence(value.fence) || !isUtcStamp(value.snapshotAt) ||
    !nativeLink(value.sourceUrl) || value.applicationUrl !== value.sourceUrl) return null;
  // Pin the exact values across the async query. Do not reconstruct PG timestamp from Date.
  return Object.freeze({
    ownerKey: owner, scope: SCOPE, source: "jobicy", externalId: value.externalId, fence: value.fence,
    snapshotAt: value.snapshotAt, sourceUrl: value.sourceUrl, applicationUrl: value.applicationUrl,
  });
}

/** Dormant request-local capability. Its only SQL operations are two fixed cache reads. */
export function createJobicyPostgresReadPorts(deps: Dependencies) {
  const trustedOwner = (): string | null => {
    try {
      if (deps.enabled?.() !== true) return null;
      const owner = deps.configuredOwner();
      if (typeof owner !== "string" || !OWNER_ID.test(owner)) return null;
      const identity = deps.verifiedIdentity();
      return canReadJobicy(identity, owner, deps.audience) ? owner : null;
    } catch { return null; }
  };
  // Fixed, separately granted RPCs only; the operator is the catalog key, never
  // a viewer credential or client-supplied selector. All results are reprojected.
  const shared = deps.audience === "signed-in";
  const snapshot = Object.freeze({
    async read(scope: SourceRefreshScope) {
      const owner = trustedOwner();
      if (!owner) return blocked("disabled");
      if (!sameScope(scope, SCOPE)) return blocked("invalid_scope");
      try {
        if (trustedOwner() !== owner) return blocked("disabled");
        const rows = await deps.database().execute<{ value: unknown }>(shared
          ? sql`SELECT jobsearch_source_stage1.read_shared_jobicy_scope(${owner}::uuid) AS value`
          : sql`SELECT jobsearch_source_stage1.read_owned_jobicy_scope(${owner}::uuid) AS value`);
        if (trustedOwner() !== owner) return blocked("disabled");
        return rows.length === 1 ? ownedSnapshot(rows[0]?.value) : blocked("unavailable");
      } catch { return blocked("unavailable"); }
    },
  });
  const details = Object.freeze({
    async find(input: JobicyCacheDetailKey) {
      const owner = trustedOwner();
      if (!owner) return null;
      const key = exactKey(input, owner);
      if (!key || trustedOwner() !== owner) return null;
      try {
        // Function owns the one-statement current pointer/TTL/link check. The
        // raw stamp must match both the RPC lookup and the returned receipt.
        const rows = await deps.database().execute<{ value: unknown }>(shared
          ? sql`SELECT jobsearch_source_stage1.read_shared_jobicy_detail(
            ${key.ownerKey}::uuid, ${key.fence}::bigint, ${key.externalId}::text, ${key.sourceUrl}::text, ${key.applicationUrl}::text, ${key.snapshotAt}::text
          ) AS value`
          : sql`SELECT jobsearch_source_stage1.read_owned_jobicy_detail(
          ${key.ownerKey}::uuid, ${key.fence}::bigint, ${key.externalId}::text, ${key.sourceUrl}::text, ${key.applicationUrl}::text, ${key.snapshotAt}::text
        ) AS value`);
        if (trustedOwner() !== owner || rows.length !== 1) return null;
        const value = rows[0]?.value;
        if (!record(value) || value.kind !== "detail" ||
          (shared ? Object.hasOwn(value, "ownerId") : value.ownerId !== owner) ||
          value.provider !== SCOPE.provider || value.country !== SCOPE.country || value.filter !== SCOPE.filter || value.version !== SCOPE.version ||
          value.fence !== key.fence || value.externalId !== key.externalId || value.snapshotAt !== key.snapshotAt ||
          value.sourceUrl !== key.sourceUrl || value.applicationUrl !== key.applicationUrl ||
          value.capped === true || value.truncated === true || !record(value.description) ||
          value.description.capped === true || value.description.truncated === true) return null;
        const blocks = fullDescription(value.description);
        if (!blocks) return null;
        return {
          ...key, version: 1, surface: "first_party_private", completeness: "full", capped: false,
          description: { state: "complete", reason: null, blocks },
        } as const;
      } catch { return null; }
    },
  });
  return Object.freeze({ snapshot, details });
}
