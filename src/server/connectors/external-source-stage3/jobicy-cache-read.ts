import { projectStage2Detail, type ProjectedDetail } from "../external-source-stage2/project";
import { externalId, iso, metadata, occurred, record, sameScope, validNow, type ProjectedJob, type Scope } from "../external-source-stage2/shape";
import type { createSourceRefreshStore } from "@/server/services/external-source-refresh-store";

const SCOPE = Object.freeze({ provider: "jobicy", country: "UA", filter: "qa", version: 1 } as const satisfies Scope);
const HOUR = 3_600_000;
const MAX_STALE = 24 * HOUR;
const MAX_FENCE = BigInt("9223372036854775807");
const OWNER = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/u;

type Stage1Read = Pick<ReturnType<typeof createSourceRefreshStore>, "read">;
type ReadResult = Awaited<ReturnType<Stage1Read["read"]>>;
type Identity = { authenticated: boolean; ownerKey: string; user: { id: string } | null };
export type JobicyReadAudience = "owner" | "signed-in";
export function canReadJobicy(identity: Identity | null, owner: string, audience: JobicyReadAudience = "owner") {
  const id = identity?.user?.id;
  return identity?.authenticated === true && typeof id === "string" && identity.ownerKey === id &&
    (audience === "signed-in" ? OWNER.test(id) : id === owner);
}
type GateFailure = { kind: "off" } | { kind: "denied" };
export type JobicyReadTiming = {
  latestAttempt: { at: string; outcome: string } | null;
  cooldownActive: boolean;
  retryAt: string | null;
  fetchedAt: string | null;
};
type SnapshotStamp = { fence: string; snapshotAt: string };

export type JobicyCacheRow = {
  state: "active" | "unknown" | "stale";
  job: ProjectedJob & { source: "jobicy" };
};
type Found = SnapshotStamp & {
  kind: "ready";
  scope: typeof SCOPE;
  coverage: "complete" | "unknown";
  freshness: "fresh" | "stale";
  cooldownActive: boolean;
  retryAt: string | null;
  rows: JobicyCacheRow[];
};
export type JobicyCacheFeed = Found | GateFailure | {
  kind: "unavailable";
  reason: "reader_not_configured" | "snapshot_unavailable" | "invalid_snapshot" | "stale_empty" | "backoff";
  retryAt: string | null;
};
export type JobicyCacheDetailKey = Readonly<SnapshotStamp & {
  ownerKey: string;
  scope: typeof SCOPE;
  source: "jobicy";
  externalId: string;
  sourceUrl: string;
  applicationUrl: string;
}>;
export type JobicyCacheDetail = GateFailure |
  { kind: "unavailable"; reason: "invalid_selection" | "snapshot_unavailable" | "snapshot_changed" | "not_listed" } |
  { kind: "unavailable"; reason: "body_unavailable"; row: JobicyCacheRow } |
  { kind: "detail"; row: JobicyCacheRow; detail: Extract<ProjectedDetail, { state: "complete" }> };

type Dependencies = {
  enabled?: () => boolean;
  configuredOwner: () => string | null;
  audience?: JobicyReadAudience;
  // Must only be backed by verified request identity, never user input.
  identity: () => Promise<Identity>;
  now: () => number;
  snapshot?: Stage1Read;
  // Only approved, read-only storage; no collector, transport or retry callback.
  details?: { find: (key: JobicyCacheDetailKey) => Promise<unknown> };
};

function fence(value: unknown): value is string {
  return typeof value === "string" && /^[1-9]\d{0,18}$/u.test(value) && BigInt(value) <= MAX_FENCE;
}

// PostgreSQL timestamptz JSON can preserve six fractional digits. Compare for
// TTL with ms precision, but keep the exact published stamp for detail binding.
function storeTimestamp(value: unknown) {
  return typeof value === "string" && value.length <= 40
    ? iso(value.replace(/(\.\d{3})\d{1,3}(?=Z$|[+-]\d{2}:\d{2}$)/u, "$1"))
    : null;
}
function unavailable(reason: Extract<JobicyCacheFeed, { kind: "unavailable" }>["reason"], retryAt: string | null = null): JobicyCacheFeed {
  return { kind: "unavailable", reason, retryAt };
}

function projectSnapshot(snap: ReadResult, now: number): JobicyCacheFeed {
  if (!validNow(now) || !record(snap)) return unavailable("snapshot_unavailable");
  const retry = storeTimestamp(snap.retryAt);
  const retryAt = retry && Date.parse(retry) > now && typeof snap.retryAt === "string" ? snap.retryAt : null;
  if (snap.kind === "blocked") {
    return snap.reason === "cooldown" || snap.reason === "hourly_limit" || snap.reason === "request_spacing"
      ? unavailable("backoff", retryAt) : unavailable("snapshot_unavailable");
  }
  if (snap.kind !== "snapshot" || typeof snap.cooldownActive !== "boolean") return unavailable("invalid_snapshot");
  const hold = snap.cooldownActive;
  if (snap.freshness === "unavailable") return unavailable(hold ? "backoff" : "snapshot_unavailable", hold ? retryAt : null);
  if (snap.freshness !== "fresh" && snap.freshness !== "stale") return unavailable("invalid_snapshot");

  const at = storeTimestamp(snap.fetchedAt);
  if (!at || typeof snap.fetchedAt !== "string" || !fence(snap.fence) || !Array.isArray(snap.jobs) || snap.jobs.length > 50) {
    return unavailable("invalid_snapshot");
  }
  const atMs = Date.parse(at);
  const age = now - atMs;
  if (age < 0 || age >= MAX_STALE) return unavailable(hold ? "backoff" : "snapshot_unavailable", hold ? retryAt : null);
  const fresh = !hold && age < HOUR && snap.freshness === "fresh" &&
    snap.latestAttempt?.outcome === "complete" && snap.latestAttempt.fence === snap.fence;

  const rows: JobicyCacheRow[] = [];
  const seen = new Set<string>();
  for (const cached of snap.jobs) {
    const safe = metadata("jobicy", cached, now, true);
    if (!safe || (cached.availability !== "active" && cached.availability !== "unknown") ||
        (cached.expiresAt !== null && safe.expiresAt === null) || seen.has(safe.externalId)) return unavailable("invalid_snapshot");
    seen.add(safe.externalId);
    if ((safe.expiresAt && Date.parse(safe.expiresAt) <= now) || safe.geography.providerSignal === "ukraine_excluded") continue;

    const checkedAt = occurred(cached.checkedAt, atMs);
    const observed = fresh && safe.publishedAt && checkedAt && checkedAt >= safe.publishedAt &&
      now - Date.parse(checkedAt) < HOUR ? checkedAt : null;
    const active = observed !== null && cached.availability === "active";
    rows.push({
      state: fresh ? (active ? "active" : "unknown") : "stale",
      job: { ...safe, source: "jobicy", availability: active ? "active" : "unknown", checkedAt: observed },
    });
  }
  // An old empty snapshot (or one with no displayable rows) isn't a current
  // zero; native rows/counts are never an input or result of this module.
  if (!fresh && rows.length === 0) return unavailable(hold ? "backoff" : "stale_empty", hold ? retryAt : null);
  return {
    kind: "ready", scope: SCOPE, coverage: fresh ? "complete" : "unknown", freshness: fresh ? "fresh" : "stale", fence: snap.fence, snapshotAt: snap.fetchedAt,
    cooldownActive: hold, retryAt: hold ? retryAt : null, rows,
  };
}

function sameDetailKey(input: unknown, expected: JobicyCacheDetailKey): input is Record<string, unknown> {
  return record(input) && input.capped === false && input.truncated !== true &&
    (!record(input.description) || (input.description.capped !== true && input.description.truncated !== true)) &&
    input.ownerKey === expected.ownerKey && sameScope(input.scope, expected.scope) &&
    input.fence === expected.fence && input.snapshotAt === expected.snapshotAt && input.source === expected.source &&
    input.externalId === expected.externalId && input.sourceUrl === expected.sourceUrl && input.applicationUrl === expected.applicationUrl;
}

/** Dormant cache-only seam. No default caller, transport, environment or database. */
export function createJobicyCacheRead(deps: Dependencies) {
  const enabled = () => {
    try { return deps.enabled?.() === true; }
    catch { return false; }
  };
  const owner = () => {
    try {
      const key = deps.configuredOwner();
      return typeof key === "string" && OWNER.test(key) ? key : null;
    } catch { return null; }
  };
  const allow = (expected: string): GateFailure | null => !enabled() ? { kind: "off" }
    : owner() !== expected ? { kind: "denied" } : null;
  async function gate(): Promise<GateFailure | { kind: "authorized"; ownerKey: string }> {
    if (!enabled()) return { kind: "off" };
    const key = owner();
    if (!key) return { kind: "denied" };
    try {
      const who = await deps.identity();
      if (!canReadJobicy(who, key, deps.audience)) return { kind: "denied" };
      return allow(key) ?? { kind: "authorized", ownerKey: key };
    } catch { return { kind: "denied" }; }
  }
  async function readOnce() {
    if (!deps.snapshot) return { raw: null, view: unavailable("reader_not_configured") };
    try {
      const raw = await deps.snapshot.read(SCOPE);
      return { raw, view: projectSnapshot(raw, deps.now()) };
    } catch { return { raw: null, view: unavailable("snapshot_unavailable") }; }
  }
  // Read the attempt and publication from the same authorized snapshot. Only
  // Settings consumes the timing; the feed and detail API shapes stay unchanged.
  async function listWithTiming(): Promise<{ view: JobicyCacheFeed; timing?: JobicyReadTiming }> {
    const access = await gate();
    if (access.kind !== "authorized") return { view: access };
    const stopped = allow(access.ownerKey);
    if (stopped) return { view: stopped };
    const { raw, view } = await readOnce();
    const revoked = allow(access.ownerKey);
    if (revoked) return { view: revoked };
    if (deps.audience !== "signed-in" || raw?.kind !== "snapshot" ||
        (view.kind === "unavailable" && view.reason === "invalid_snapshot")) return { view };
    const attempt = raw.latestAttempt;
    return { view, timing: {
      latestAttempt: attempt ? { at: attempt.at, outcome: attempt.outcome } : null,
      cooldownActive: raw.cooldownActive,
      retryAt: raw.retryAt,
      fetchedAt: raw.fetchedAt,
    } };
  }
  async function list(): Promise<JobicyCacheFeed> {
    return (await listWithTiming()).view;
  }
  async function detail(selection: unknown): Promise<JobicyCacheDetail> {
    const access = await gate();
    if (access.kind !== "authorized") return access;
    const stopped = allow(access.ownerKey);
    if (stopped) return stopped;
    const id = record(selection) && selection.source === "jobicy" ? externalId(selection.externalId, "jobicy") : null;
    const expectedFence = record(selection) && fence(selection.fence) ? selection.fence : null;
    if (!id || !expectedFence) return { kind: "unavailable", reason: "invalid_selection" };

    const { raw, view } = await readOnce();
    const later = allow(access.ownerKey);
    if (later) return later;
    if (!raw || view.kind !== "ready") return { kind: "unavailable", reason: "snapshot_unavailable" };
    if (view.fence !== expectedFence) return { kind: "unavailable", reason: "snapshot_changed" };
    const row = view.rows.find(({ job }) => job.externalId === id);
    if (!row) return { kind: "unavailable", reason: "not_listed" };
    if (deps.audience === "signed-in" && view.freshness !== "fresh") return { kind: "unavailable", reason: "body_unavailable", row };
    const key = Object.freeze({
      ownerKey: access.ownerKey, scope: SCOPE, source: "jobicy", externalId: id, fence: view.fence, snapshotAt: view.snapshotAt,
      sourceUrl: row.job.sourceUrl, applicationUrl: row.job.applicationUrl,
    } as const satisfies JobicyCacheDetailKey);
    let body: unknown;
    try { body = await deps.details?.find(key); }
    catch { body = null; }
    const stoppedAfterBody = allow(access.ownerKey);
    if (stoppedAfterBody) return stoppedAfterBody;
    try {
      const now = deps.now();
      // Re-evaluate TTL/expiry as the read may have taken time. No second DB
      // call. The repository must constrain its own read to the published key.
      const current = projectSnapshot(raw, now);
      if (current.kind !== "ready") return { kind: "unavailable", reason: "snapshot_unavailable" };
      if (current.fence !== key.fence || current.snapshotAt !== key.snapshotAt) return { kind: "unavailable", reason: "snapshot_changed" };
      const currentRow = current.rows.find(({ job }) => job.externalId === id);
      if (!currentRow || currentRow.job.sourceUrl !== key.sourceUrl || currentRow.job.applicationUrl !== key.applicationUrl) {
        return { kind: "unavailable", reason: "not_listed" };
      }
      if (deps.audience === "signed-in" && current.freshness !== "fresh") {
        return { kind: "unavailable", reason: "body_unavailable", row: currentRow };
      }
      const safe = sameDetailKey(body, key) ? projectStage2Detail(SCOPE, currentRow.job, body, now) : null;
      return safe?.state === "complete" ? { kind: "detail", detail: safe, row: currentRow }
        : { kind: "unavailable", reason: "body_unavailable", row: currentRow };
    } catch { return { kind: "unavailable", reason: "snapshot_unavailable" }; }
  }
  return Object.freeze({ list, listWithTiming, detail });
}
