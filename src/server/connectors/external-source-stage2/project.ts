import {
  externalId, finiteCount, fullDescription, metadata, occurred, record, sameScope, scopeOf, validNow,
  type DetailBlock, type JsonObject, type ProjectedJob, type Provider, type Scope,
} from "./shape";

const HOUR = 60 * 60 * 1000;
const MAX_STALE = 24 * HOUR;
const MAX_INPUT_ROWS = 300;
const MAX_PUBLISHED_ROWS = 50;
const MAX_PROJECTED_BYTES = 240 * 1024; // leave space for JSONB rendering overhead at Stage 1

type Status = { state: "active" | "closed" | "unknown"; checkedAt: string };
type Proof = Map<string, Status>;
type Removed = { source: Provider; externalId: string; reason: "closed" | "expired"; checkedAt: string | null };
// Chronology needed to merge into retained rows stays internal; only the
// existing Removed shape crosses the projector boundary.
type Suppression = { row: Removed; publishedAt: string | null; expiresAt: string | null };
type Snapshot = { scope: Scope; fetchedAt: string; jobs: ProjectedJob[] };
type Retained = Snapshot & { fence: string };
type Decision = {
  version: 1;
  scope: Scope | null;
  outcome: "complete" | "partial" | "failed";
  issue: "invalid_scope" | "restricted_surface" | "invalid_result" | "outage" | "bounded" | "invalid_rows" | null;
  publish: Snapshot | null;
  retained: Retained | null;
  suppressed: Removed[];
};
type View = { rows: unknown[]; fetchedAt: string; bounded: boolean };

const LOCAL_ONLY = "first_party_private";
function localSurface(value: JsonObject) {
  return value.surface === LOCAL_ONLY && ["thirdPartyExport", "jobPostingJsonLd", "syndicate"].every((key) =>
    !Object.hasOwn(value, key) || value[key] === false);
}

function receiptEvidence(input: unknown, scope: Scope, now: number): Proof {
  const proof: Proof = new Map();
  if (!record(input) || input.version !== 1 || !sameScope(input.scope, scope)) return proof;
  if (scope.provider === "jobicy") {
    const checkedAt = occurred(input.checkedAt, now);
    const result = input.result;
    if (input.kind !== "jobicy_v2_statuses" || !checkedAt || !record(result) || result.outcome !== "complete" ||
        result.failure !== null || !Array.isArray(result.records) || result.records.length > 100) return proof;
    for (const row of result.records) {
      if (!record(row) || row.observed !== true || (row.status !== "active" && row.status !== "closed" && row.status !== "unknown")) return new Map();
      const id = externalId(row.externalId, scope.provider);
      if (!id || proof.has(id)) return new Map();
      proof.set(id, { state: row.status, checkedAt });
    }
    return proof;
  }
  if (input.kind !== "himalayas_single_job_statuses" || !Array.isArray(input.records) || input.records.length > 100) return proof;
  for (const row of input.records) {
    if (!record(row) || row.source !== "himalayas" || row.observed !== true) return new Map();
    const state = row.statusCode === 200 && row.status === "active" ? "active"
      : row.statusCode === 410 && row.status === "closed" ? "closed"
      : row.statusCode === 404 && row.status === "unknown" ? "unknown" : null;
    const id = externalId(row.externalId, scope.provider);
    const checkedAt = occurred(row.checkedAt, now);
    if (!state || !id || !checkedAt || proof.has(id)) return new Map();
    proof.set(id, { state, checkedAt });
  }
  return proof;
}

function normalized(scope: Scope, rows: unknown[], proof: Proof, now: number, cached = false) {
  const result = new Map<string, ProjectedJob>();
  const suppressed = new Map<string, Suppression>();
  let invalid = false;
  for (const row of rows) {
    const job = metadata(scope.provider, row, now, cached);
    if (!job) { invalid = true; continue; }
    const observation = proof.get(job.externalId);
    // Matching the same provider ID is necessary but not sufficient after a
    // republication. An earlier observation describes the earlier listing.
    const evidence = observation && (!job.publishedAt || observation.checkedAt >= job.publishedAt) ? observation : undefined;
    const reason = evidence?.state === "closed" ? "closed"
      : job.expiresAt && Date.parse(job.expiresAt) <= now ? "expired" : null;
    if (reason) {
      result.delete(job.externalId);
      suppressed.set(job.externalId, {
        row: { source: scope.provider, externalId: job.externalId, reason, checkedAt: evidence?.checkedAt ?? null },
        publishedAt: job.publishedAt, expiresAt: job.expiresAt,
      });
      continue;
    }
    if (suppressed.has(job.externalId)) continue;
    if (evidence) {
      job.checkedAt = evidence.checkedAt;
      if (evidence.state === "active" && now - Date.parse(evidence.checkedAt) < HOUR) job.availability = "active";
    }
    if (!result.has(job.externalId)) result.set(job.externalId, job);
  }
  const jobs = [...result.values()];
  const excessive = jobs.length > MAX_PUBLISHED_ROWS || Buffer.byteLength(JSON.stringify(jobs), "utf8") > MAX_PROJECTED_BYTES;
  return { jobs, invalid, excessive, suppressed: [...suppressed.values()] };
}

function jobicyView(result: JsonObject, now: number): View | "outage" | null {
  if (!record(result.feed)) return null;
  const feed = result.feed;
  if (feed.outcome === "failed") return "outage";
  if ((feed.outcome !== "complete" && feed.outcome !== "partial") ||
      (feed.outcome === "complete" && feed.failure !== null) ||
      !finiteCount(feed.pages, 1, 3) || !finiteCount(feed.invalid, 0, MAX_INPUT_ROWS) ||
      !Array.isArray(feed.records) || feed.records.length > MAX_INPUT_ROWS) return null;
  const fetchedAt = occurred(result.fetchedAt, now);
  return fetchedAt && now - Date.parse(fetchedAt) < HOUR ? { rows: feed.records, fetchedAt, bounded: feed.outcome === "partial" || feed.invalid > 0 } : null;
}

function himalayasView(result: JsonObject, now: number): View | "outage" | null {
  if (result.status === "unavailable" || result.status === "stale") return "outage";
  if (result.status !== "fresh" || (result.freshness !== "network" && result.freshness !== "cache") ||
      result.reason !== null || result.httpStatus !== null ||
      (result.coverage !== "empty_page" && result.coverage !== "page_limit") ||
      (result.countQuality !== "approximate" && result.countQuality !== "inconsistent") ||
      !finiteCount(result.pagesRead, 1, 3) || !record(result.discarded) ||
      !finiteCount(result.discarded.invalid, 0, MAX_INPUT_ROWS) ||
      !Array.isArray(result.jobs) || result.jobs.length > MAX_INPUT_ROWS) return null;
  const fetchedAt = occurred(result.fetchedAt, now);
  // Count-quality and total estimates are not status, pagination, or coverage evidence.
  return fetchedAt && now - Date.parse(fetchedAt) < HOUR ? { rows: result.jobs, fetchedAt, bounded: result.coverage === "page_limit" || result.discarded.invalid > 0 } : null;
}

function priorView(value: unknown, scope: Scope, proof: Proof, now: number) {
  if (!record(value) || value.version !== 1 || !sameScope(value.scope, scope) || !record(value.snapshot)) return null;
  const snap = value.snapshot;
  if (snap.kind !== "snapshot" || (snap.freshness !== "fresh" && snap.freshness !== "stale") ||
      typeof snap.fence !== "string" || !/^[1-9]\d{0,18}$/u.test(snap.fence) || BigInt(snap.fence) > BigInt("9223372036854775807") ||
      !Array.isArray(snap.jobs) || snap.jobs.length > MAX_PUBLISHED_ROWS) return null;
  const at = occurred(snap.fetchedAt, now);
  if (!at || now - Date.parse(at) >= MAX_STALE) return null;
  const projection = normalized(scope, snap.jobs, proof, now, true);
  if (projection.invalid || projection.excessive) return null;
  return { retained: { scope, fetchedAt: at, fence: snap.fence, jobs: projection.jobs }, suppressed: projection.suppressed };
}

/** Pure projection from frozen normalized adapter outcomes, not the raw HTTP body or a collector. */
export function projectStage2Snapshot(input: unknown, now: number): Decision {
  const no = (issue: Decision["issue"], scope: Scope | null = null): Decision =>
    ({ version: 1, scope, outcome: "failed", issue, publish: null, retained: null, suppressed: [] });
  if (!record(input) || input.version !== 1 || (Object.hasOwn(input, "schemaVersion") && input.schemaVersion !== 1) || !validNow(now)) return no("invalid_result");
  if (!localSurface(input)) return no("restricted_surface");
  const scope = scopeOf(input.scope);
  if (!scope) return no("invalid_scope");
  const proof = receiptEvidence(input.observations, scope, now);
  const previous = priorView(input.lastGood, scope, proof, now);
  const hold = (outcome: "partial" | "failed", issue: Decision["issue"], current: Suppression[] = [], fetchedAt?: string): Decision => {
    const prior = previous?.retained;
    const priorJobs = new Map(prior?.jobs.map(job => [job.externalId, job]));
    const removals = new Map<string, Removed>(previous?.suppressed.map(({ row }) => [row.externalId, row]));
    for (const item of current) {
      const old = priorJobs.get(item.row.externalId);
      if (old && prior && fetchedAt && fetchedAt < prior.fetchedAt) continue;
      if (old?.publishedAt) {
        const knownEvent = item.row.reason === "closed" ? item.row.checkedAt : item.expiresAt;
        if ((item.publishedAt && item.publishedAt < old.publishedAt) || !knownEvent || knownEvent < old.publishedAt) continue;
      }
      removals.set(item.row.externalId, item.row);
    }
    return {
      version: 1, scope, outcome, issue, publish: null,
      retained: prior ? { ...prior, jobs: prior.jobs.filter(job => !removals.has(job.externalId)) } : null,
      suppressed: [...removals.values()],
    };
  };
  if (!record(input.result)) return hold("failed", "invalid_result");
  const view = scope.provider === "jobicy" ? jobicyView(input.result, now) : himalayasView(input.result, now);
  if (view === "outage") return hold("failed", "outage");
  if (!view) return hold("failed", "invalid_result");
  const normalizedRows = normalized(scope, view.rows, proof, now);
  if (normalizedRows.invalid || view.bounded || normalizedRows.excessive) {
    return hold("partial", normalizedRows.invalid ? "invalid_rows" : "bounded", normalizedRows.suppressed, view.fetchedAt);
  }
  return {
    version: 1, scope, outcome: "complete", issue: null,
    publish: { scope, fetchedAt: view.fetchedAt, jobs: normalizedRows.jobs },
    retained: null, suppressed: normalizedRows.suppressed.map(({ row }) => row),
  };
}

export type ProjectedDetail =
  | { state: "complete"; source: Provider; externalId: string; sourceUrl: string; applicationUrl: string; blocks: DetailBlock[] }
  | { state: "unavailable"; blocks: [] };

/** Full prevalidated text blocks only. HTML, excerpts and ambiguous/unbound receipts are not projected. */
export function projectStage2Detail(expectedScope: Scope, expected: ProjectedJob, input: unknown, now: number): ProjectedDetail {
  const unavailable: ProjectedDetail = { state: "unavailable", blocks: [] };
  const scope = scopeOf(expectedScope);
  if (!scope || !record(expected) || !record(input) || input.version !== 1 || !sameScope(input.scope, scope) ||
      (Object.hasOwn(input, "schemaVersion") && input.schemaVersion !== 1) || !localSurface(input) || !validNow(now) ||
      expected.source !== scope.provider || input.source !== expected.source ||
      input.externalId !== expected.externalId || input.completeness !== "full" ||
      input.sourceUrl !== expected.sourceUrl || input.applicationUrl !== expected.applicationUrl) return unavailable;
  const job = metadata(expected.source, expected, now, true);
  if (!job || (job.expiresAt && Date.parse(job.expiresAt) <= now)) return unavailable;
  const blocks = fullDescription(input.description);
  return blocks ? { state: "complete", source: job.source, externalId: job.externalId,
    sourceUrl: job.sourceUrl, applicationUrl: job.applicationUrl, blocks } : unavailable;
}
