import { sql, type SQL } from "drizzle-orm";
import type { getDb } from "@/lib/db";
import type { SourceCompletion, SourceRefreshBlocked, SourceRefreshLease, createSourceRefreshStore } from "./external-source-refresh-store";
import type { JobicyCatalogPermit } from "../connectors/external-source-stage3/jobicy-refresh";
import type { createJobicyPayloadProjection } from "../connectors/external-source-stage3/jobicy-payload";
import { metadata, record, sameScope, validNow, type ProjectedJob, type Scope } from "../connectors/external-source-stage2/shape";

const SCOPE = Object.freeze({ provider: "jobicy", country: "UA", filter: "qa", version: 1 } as const satisfies Scope);
const OWNER = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/u;
const MAX_FENCE = BigInt("9223372036854775807");
type Store = ReturnType<typeof createSourceRefreshStore>;
type Database = Pick<ReturnType<typeof getDb>, "execute">;
type Identity = { authenticated: boolean; ownerKey: string; user: { id: string } | null };
type Acknowledged = { kind: "recorded"; outcome: "complete"; published: true; recordedAt: string;
  cooldownActive: boolean; retryAt: string | null; detailsPublished: number };

const blocked = (reason: SourceRefreshBlocked["reason"]): SourceRefreshBlocked => ({ kind: "blocked", reason, retryAt: null });
function validFence(value: string) {
  return /^[1-9]\d{0,18}$/u.test(value) && BigInt(value) <= MAX_FENCE;
}
function projectedRows(values: readonly unknown[], now: number) {
  if (!Array.isArray(values) || values.length > 50) return null;
  const jobs: ProjectedJob[] = [];
  const ids = new Set<string>();
  for (const row of values) {
    const clean = metadata("jobicy", row, now, true);
    if (!clean || !record(row) || ids.has(clean.externalId) || (clean.expiresAt && Date.parse(clean.expiresAt) <= now)) return null;
    ids.add(clean.externalId);
    // Only preserve the Stage 3 first-party UI hint when R2 still agrees with
    // its exact source after revalidation. Never restore cached active status.
    if (record(row.geography) && row.geography.providerSignal === "ukraine" && clean.geography.providerSignal === "ukraine" &&
        row.geography.target === "UA" && row.geography.independentlyConfirmed === false && row.geography.needsReview === false) {
      clean.geography.needsReview = false;
    }
    jobs.push(clean);
  }
  return jobs;
}

/** Publish only reprojected metadata and matching descriptions within one fence. */
export function withJobicyDetailPublication(base: Store, options: {
  enabled?: () => boolean;
  database: () => Database;
  payload: ReturnType<typeof createJobicyPayloadProjection>;
  now: () => number;
} & ({ mode: "synthetic" | "owned-jobicy"; owner: () => string | null; identity: () => Promise<Identity> }
  | { mode: "catalog-jobicy"; permit: JobicyCatalogPermit })) {
  const enabled = () => {
    try {
      return (options.mode === "synthetic" || options.mode === "owned-jobicy" ||
        (options.mode === "catalog-jobicy" && options.permit.allowed() === true)) &&
        options.enabled?.() === true && base.enabled();
    }
    catch { return false; }
  };
  const execute = async (query: SQL) => options.database().execute<{ value: unknown }>(query);
  const catalog = () => options.mode === "catalog-jobicy" ? options.permit.catalogKey : options.owner();
  const hosted = options.mode !== "synthetic";

  async function finish(lease: SourceRefreshLease, completion: SourceCompletion): Promise<Acknowledged | Awaited<ReturnType<Store["finish"]>>> {
    if (!enabled()) return blocked("disabled");
    if (!sameScope(lease.scope, SCOPE) || !validFence(lease.fence)) return blocked("invalid_scope");
    try {
      const owner = catalog();
      if (!owner || !OWNER.test(owner)) return blocked("disabled");
      if (options.mode !== "catalog-jobicy") {
        const identity = await options.identity();
        if (identity.authenticated !== true || identity.ownerKey !== owner || identity.user?.id !== owner) return blocked("disabled");
      }
      if (!enabled() || catalog() !== owner) return blocked("disabled");
      if (completion.outcome !== "complete") return base.finish(lease, completion);

      const now = options.now();
      const jobs = validNow(now) ? projectedRows(completion.jobs, now) : null;
      if (!jobs) return blocked("invalid_snapshot");
      const json = JSON.stringify(jobs);
      if (Buffer.byteLength(json, "utf8") > 240 * 1024) return blocked("invalid_snapshot");
      const body = JSON.stringify(options.payload.prepareFencedDetails(SCOPE, lease.fence, jobs, now));
      if (!enabled() || catalog() !== owner) return blocked("disabled");
      const rows = await execute(hosted
        ? sql`SELECT jobsearch_source_stage1.write_owned_jobicy(
            ${owner}::uuid, 'complete', ${lease.fence}::bigint, ${json}::jsonb, ${body}::jsonb, NULL
          ) AS value`
        : sql`SELECT jobsearch_source_stage1.finish_jobicy_with_details(
            ${owner}::uuid, ${lease.fence}::bigint, ${json}::jsonb, ${body}::jsonb
          ) AS value`);
      const value = rows[0]?.value;
      if (!record(value)) return blocked("unavailable");
      if (value.kind === "blocked" && (value.reason === "stale_lease" || value.reason === "busy" ||
          value.reason === "no_attempt" || value.reason === "invalid_snapshot" || value.reason === "invalid_completion")) {
        return blocked(value.reason);
      }
      if (value.kind !== "recorded" || value.outcome !== "complete" || value.published !== true ||
          typeof value.recordedAt !== "string" || !Number.isFinite(Date.parse(value.recordedAt)) ||
          typeof value.cooldownActive !== "boolean" || typeof value.detailsPublished !== "number" ||
          !Number.isSafeInteger(value.detailsPublished) || value.detailsPublished < 0 || value.detailsPublished > (hosted ? Math.min(jobs.length, 48) : 8)) return blocked("unavailable");
      return { kind: "recorded", outcome: "complete", published: true, recordedAt: value.recordedAt,
        cooldownActive: value.cooldownActive, retryAt: typeof value.retryAt === "string" ? value.retryAt : null,
        detailsPublished: value.detailsPublished };
    } catch { return blocked("unavailable"); }
  }

  return Object.freeze({ ...base, enabled, finish });
}
