import { createHash } from "node:crypto";
import { mapJobicyListing } from "./jobicy-mapper.mjs";
import { projectFullDescription, type PilotDescription } from "../external-source-pilot/description";
import { projectStage2Detail, type ProjectedDetail } from "../external-source-stage2/project";
import { occurred, record, sameScope, validNow, type ProjectedJob, type Scope } from "../external-source-stage2/shape";
import type { createJobicyFixtureRefresh } from "./jobicy-refresh";

const SCOPE = Object.freeze({ provider: "jobicy", country: "UA", filter: "qa", version: 1 } as const satisfies Scope);
const MAX_PROJECTED_ROWS = 50;
const MAX_SOURCE_ROWS = 48; // frozen Stage 3: three pages of sixteen
const MAX_DETAIL_PARSES = 8;
const MAX_HTML_BYTES = 128 * 1024;
const MAX_DETAIL_PAYLOAD_BYTES = 512 * 1024;
type CompleteDescription = Extract<PilotDescription, { state: "complete" }>;
type CompleteDetail = Extract<ProjectedDetail, { state: "complete" }>;
type RefreshResult = Awaited<ReturnType<ReturnType<typeof createJobicyFixtureRefresh>>>;
export type JobicyDetailCandidate = {
  scope: typeof SCOPE;
  fence: string;
  snapshotAt: string;
  details: CompleteDetail;
};
type Part = {
  identity: string;
  sourceUrl: string;
  applicationUrl: string;
  postedAt: string | null;
  description: CompleteDescription | null;
};

/** One instance is for one collector pass. No HTTP, file, database or cache writes. */
export function createJobicyPayloadProjection(mode: "local" | "owned-jobicy" = "local") {
  const candidates = new Map<string, Part | null>();
  let rowsSeen = 0;
  let parses = 0;
  // Keep the previous aggregate HTML parse budget (8 × 128 KiB), but do not let
  // eight short, valid bodies prevent a later filtered role from opening.
  const hosted = mode === "owned-jobicy";
  let parseBytesLeft = MAX_DETAIL_PARSES * MAX_HTML_BYTES;
  let closed = false;

  function normalizeRow(raw: unknown) {
    if (closed || ++rowsSeen > MAX_SOURCE_ROWS || !record(raw)) return null;
    const row = mapJobicyListing(raw);
    if (!row) return null;
    const hasDescription = Object.hasOwn(raw, "jobDescription");
    const html = hasDescription && typeof raw.jobDescription === "string" && raw.jobDescription.length <= MAX_HTML_BYTES &&
      Buffer.byteLength(raw.jobDescription, "utf8") <= MAX_HTML_BYTES
      ? raw.jobDescription : null; // no excerpt fallback and no partial truncation
    const digest = html === null ? null : createHash("sha256").update(html, "utf8").digest("hex");
    const identity = JSON.stringify([row.originalSourceUrl, row.vacancyUrl, row.publishedAt, digest]);
    if (candidates.has(row.externalId)) {
      // Exact duplicate metadata may dedupe normally. If detail provenance
      // differs on the same ID, don't apply either text to a published card.
      if (candidates.get(row.externalId)?.identity !== identity) candidates.set(row.externalId, null);
      return row;
    }
    let description: CompleteDescription | null = null;
    const parseCost = html === null ? 0 : Buffer.byteLength(html, "utf8");
    if (html !== null && parses < (hosted ? MAX_SOURCE_ROWS : MAX_DETAIL_PARSES) && parseCost <= parseBytesLeft) {
      parseBytesLeft -= parseCost;
      parses++;
      const detail = projectFullDescription(html, "full");
      if (detail.state === "complete") description = detail;
    }
    candidates.set(row.externalId, { identity, sourceUrl: row.originalSourceUrl, applicationUrl: row.vacancyUrl, postedAt: row.publishedAt, description });
    return row;
  }

  function takeDetails(scope: Scope, fence: string, jobs: readonly ProjectedJob[], now: number): CompleteDetail[] {
    if (closed) return [];
    closed = true;
    const byId = new Map(candidates);
    candidates.clear();
    if (!record(scope) || Object.keys(scope).length !== 4 || !sameScope(scope, SCOPE) ||
        !validNow(now) || !Array.isArray(jobs) || jobs.length > MAX_PROJECTED_ROWS ||
        typeof fence !== "string" || !/^[1-9]\d{0,18}$/u.test(fence) || BigInt(fence) > BigInt("9223372036854775807")) return [];
    const used = new Set<string>();
    const details: CompleteDetail[] = [];
    const projectedJobs: readonly ProjectedJob[] = jobs;
    for (const job of projectedJobs) {
      if (!record(job) || job.source !== SCOPE.provider || used.has(job.externalId)) continue;
      used.add(job.externalId);
      const source = byId.get(job.externalId);
      if (!source?.description) continue;
      const { sourceUrl, applicationUrl, postedAt } = source;
      if (job.sourceUrl !== sourceUrl || job.applicationUrl !== applicationUrl || job.publishedAt !== postedAt) continue;
      const detail = projectStage2Detail(SCOPE, job, {
        version: 1, surface: "first_party_private", scope: SCOPE, source: SCOPE.provider,
        externalId: job.externalId, sourceUrl, applicationUrl, completeness: "full", description: source.description,
      }, now);
      if (detail.state === "complete") details.push(detail);
    }
    return details;
  }

  function bounded<T>(rows: T[], overhead: (row: T) => number = () => 0): T[] {
    const ready: T[] = [];
    let bytes = 2;
    for (const row of rows) {
      const size = Buffer.byteLength(JSON.stringify(row), "utf8") + (ready.length ? 1 : 0) + overhead(row);
      if (bytes + size <= MAX_DETAIL_PAYLOAD_BYTES) { ready.push(row); bytes += size; }
    }
    return ready;
  }

  function projectPublishedDetails(scope: Scope, result: RefreshResult, now: number): JobicyDetailCandidate[] {
    const snapshotAt = validNow(now) ? occurred(result.view.snapshotAt, now) : null;
    const { fence, jobs } = result.view;
    if (result.attempt !== "complete" || result.view.freshness !== "fresh" || !snapshotAt || !fence || !jobs) {
      takeDetails(SCOPE, "0", [], now);
      return [];
    }
    return bounded(takeDetails(scope, fence, jobs, now).map(details => ({ scope: SCOPE, fence, snapshotAt, details })));
  }

  /** A same-fence write candidate, not a published receipt or read response. */
  function prepareFencedDetails(scope: Scope, fence: string, jobs: readonly ProjectedJob[], now: number) {
    return bounded(takeDetails(scope, fence, jobs, now).map(({ externalId, sourceUrl, applicationUrl, blocks }) =>
      ({ externalId, sourceUrl, applicationUrl, blocks })),
    // PostgreSQL jsonb adds spaces after separators; also reserve the per-receipt
    // storage overhead so a full, compact JS payload is never rejected wholesale.
    row => hosted ? 128 + row.blocks.length * 4 : 0);
  }

  return Object.freeze({ normalizeRow, projectPublishedDetails, prepareFencedDetails });
}
