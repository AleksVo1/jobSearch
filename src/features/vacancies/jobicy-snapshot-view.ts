import {
  exactProviderHref, externalFilterSource, pilotDate, visiblePilotRows,
  type PilotDescription, type PilotDetailResult, type PilotVacancy, type PilotVisibleRow,
} from "./external-pilot-feed";

export interface JobicyReadScope {
  provider: "jobicy"; country: "UA"; filter: "qa"; version: 1;
}

export interface CachedJobicyProjection {
  source: "jobicy";
  externalId: string;
  title: string;
  company: string;
  sourceUrl: string;
  applicationUrl: string;
  attribution: { label: "Jobicy"; distribution: "first_party_private" };
  geography: { target: "UA"; providerSignal: "ukraine" | "worldwide" | "other_locations" | "ukraine_excluded" | "unknown";
    independentlyConfirmed: false; needsReview: boolean };
  publishedAt: string | null;
  updatedAt: string | null;
  expiresAt: string | null;
  checkedAt: string | null;
  availability: "active" | "unknown";
  salary: PilotVacancy["salary"];
}

/** Only an approved server-side cache binding can supply this view. No fetch/deps here. */
export type JobicySnapshotView =
  | { kind: "off" | "denied" | "unavailable" }
  | {
      kind: "ready"; scope: JobicyReadScope; freshness: "fresh" | "stale"; fence: string;
      snapshotAt: string; coverage: "complete" | "bounded" | "unknown";
      rows: readonly { job: CachedJobicyProjection; state: "active" | "unknown" | "stale" }[];
      details?: readonly JobicyCachedDetails[];
    };

export interface JobicyCachedDetails {
  scope: JobicyReadScope;
  fence: string;
  source: "jobicy";
  externalId: string;
  detailsId: string;
  sourceUrl: string;
  applicationUrl: string;
  description: PilotDescription;
}

type Filters = Parameters<typeof visiblePilotRows>[1];
export type JobicySliceState = "ready" | "stale" | "empty" | "filtered_empty" | "incomplete" | "unavailable";
export type JobicySelection = {
  state: JobicySliceState; rows: readonly PilotVisibleRow[]; fullDetails: ReadonlyMap<string, PilotDescription>;
};
export const jobicyWindowSize = 6;
const oneHour = 60 * 60 * 1_000;
const signals = {
  ukraine: "provider_reported_ukraine",
  worldwide: "provider_reported_worldwide",
  other_locations: "provider_reported_other_locations",
  ukraine_excluded: "provider_reports_ukraine_excluded",
  unknown: "unknown",
} as const;

function correctScope(input: JobicyReadScope | null | undefined) {
  return input?.provider === "jobicy" && input.country === "UA" && input.filter === "qa" && input.version === 1;
}
function empty(state: JobicySliceState): JobicySelection { return { state, rows: [], fullDetails: new Map() }; }
function positiveId(value: unknown): value is string {
  return typeof value === "string" && /^[1-9]\d{0,15}$/u.test(value) && Number.isSafeInteger(Number(value));
}

export function hasJobicySnapshotSlot(snapshot: JobicySnapshotView | null) {
  return snapshot?.kind === "ready" || snapshot?.kind === "unavailable";
}

function mapOne(input: Extract<JobicySnapshotView, { kind: "ready" }>["rows"][number], stale: boolean, now: number): PilotVacancy | null {
  const job = input.job;
  if (job?.source !== "jobicy" || !positiveId(job.externalId) || job.attribution?.label !== "Jobicy" ||
      job.attribution.distribution !== "first_party_private" || typeof job.title !== "string" || !job.title.trim() ||
      typeof job.company !== "string" || !job.company.trim() ||
      job.geography?.target !== "UA" || !Object.hasOwn(signals, job.geography.providerSignal) ||
      job.geography.independentlyConfirmed !== false || typeof job.geography.needsReview !== "boolean" ||
      job.sourceUrl !== job.applicationUrl || !exactProviderHref("jobicy", job.sourceUrl, "action") ||
      !job.salary || typeof job.salary !== "object") return null;
  const checked = pilotDate(job.checkedAt);
  const published = pilotDate(job.publishedAt);
  const confirmedActive = !stale && input.state === "active" && job.availability === "active" && checked !== null &&
    checked <= now && now - checked < oneHour && (published === null || checked >= published);
  return {
    source: "jobicy", externalId: job.externalId, detailsId: job.externalId, title: job.title, company: job.company,
    employmentTypes: [], attribution: { label: "Jobicy", url: job.sourceUrl, distribution: "credit_required" },
    applicationLink: job.applicationUrl, workFormat: "remote",
    eligibility: {
      country: "UA", independentlyConfirmed: false, providerSignal: signals[job.geography.providerSignal],
      locationText: null, locations: null, timezones: null,
      reviewReasons: job.geography.needsReview || stale || input.state === "stale"
        ? ["manual_location_review"] : ["not_independently_verified"],
    },
    publishedAt: job.publishedAt, updatedAt: null, scheduledExpiryAt: job.expiresAt,
    availability: confirmedActive ? "active" : "unknown",
    salary: job.salary,
  };
}

function fullDetails(snapshot: Extract<JobicySnapshotView, { kind: "ready" }>, row: PilotVisibleRow) {
  const job = row.job;
  const supplied = snapshot.details;
  if (!Array.isArray(supplied)) return null;
  const entries: readonly JobicyCachedDetails[] = supplied;
  const entry = entries.find((detail) =>
    detail && correctScope(detail.scope) && detail.fence === snapshot.fence && detail.source === job.source &&
    detail.externalId === job.externalId && detail.detailsId === job.detailsId &&
    detail.sourceUrl === job.attribution.url && detail.applicationUrl === job.applicationLink);
  const value = entry?.description;
  if (value?.state !== "complete" || !Array.isArray(value.blocks) || value.blocks.length < 1 || value.blocks.length > 240 ||
      value.blocks.some((block) => !["heading", "paragraph", "list_item"].includes(block?.kind) ||
        typeof block.text !== "string" || !block.text.trim() || block.text.length > 96 * 1024)) return null;
  const encoder = new TextEncoder();
  let bytes = 0;
  for (const block of value.blocks) {
    bytes += encoder.encode(block.text).byteLength;
    if (bytes > 96 * 1024) return null;
  }
  return value;
}

/** Never infer a specialty from a skill mentioned somewhere in the description. */
function titleDirection(title: string) {
  const manual = /(?:^|[^\p{L}])(?:manual|мануальн\p{L}*|ручн\p{L}*)(?!\p{L})/iu.test(title);
  const automation = /(?:^|[^\p{L}])(?:automation|automated|aqa|sdet|автоматизац\p{L}*|автоматизован\p{L}*)(?!\p{L})/iu.test(title);
  if (manual && automation) return "mixed";
  if (manual) return "manual";
  if (automation) return "automation";
  return "unknown";
}

export function projectJobicySelection(snapshot: JobicySnapshotView | null, filters: Filters, now: number): JobicySelection | null {
  if (!hasJobicySnapshotSlot(snapshot) || !snapshot) return null;
  if (snapshot.kind !== "ready") return empty("unavailable");
  const receivedAt = pilotDate(snapshot.snapshotAt);
  if (!Number.isFinite(now) || !correctScope(snapshot.scope) || typeof snapshot.fence !== "string" ||
      !snapshot.fence || receivedAt === null || receivedAt > now ||
      !["fresh", "stale"].includes(snapshot.freshness) ||
      !["complete", "bounded", "unknown"].includes(snapshot.coverage) || !Array.isArray(snapshot.rows) || snapshot.rows.length > 50) {
    return empty("unavailable");
  }
  const stale = snapshot.freshness === "stale";
  const jobs: PilotVacancy[] = [];
  for (const row of snapshot.rows) {
    if (!row || !["active", "unknown", "stale"].includes(row.state)) return empty("unavailable");
    const mapped = mapOne(row, stale, now);
    if (!mapped) return empty("unavailable");
    jobs.push(mapped);
  }
  const coverage = snapshot.coverage === "complete" ? "complete" : "bounded";
  const preview = {
    version: 1, scope: { source: "jobicy", country: "UA", filter: "qa" },
    state: stale ? "stale" : "ready", coverage, fetchedAt: snapshot.snapshotAt, issue: null, retryAt: null, jobs,
  } as const;
  // Filter the whole bounded snapshot first. Apply the UI window only after
  // merging by date, otherwise oldest-first can hide the oldest matches.
  const direction = filters.qaType;
  const rows = visiblePilotRows([preview], { ...filters, qaType: "all" }, now)
    .filter(({ job }) => !direction || direction === "all" || direction === titleDirection(job.title));
  if (!rows.length) {
    if (stale) return empty("stale");
    if (snapshot.coverage !== "complete") return empty("incomplete");
    const canonical = visiblePilotRows([preview], { source: "external-jobicy", onlyRelevant: false }, now);
    return empty(canonical.length ? "filtered_empty" : "empty");
  }
  const details = new Map<string, PilotDescription>();
  for (const row of rows) {
    const description = fullDetails(snapshot, row);
    if (description) details.set(row.job.externalId, description);
  }
  return { state: stale ? "stale" : "ready", rows, fullDetails: details };
}

/** Existing modal gets projected cached text only. Missing text is not a failed request. */
export function cachedJobicyModal(
  row: PilotVisibleRow,
  description: PilotDescription | null,
  source: string,
  detailsId: string,
): PilotDetailResult {
  if (source !== "jobicy" || row.job.source !== "jobicy" || detailsId !== row.job.detailsId) return { kind: "unavailable" };
  return { kind: "detail", detail: {
    version: 1, source: "jobicy", detailsId, job: row.job,
    description: description ?? { state: "unavailable", blocks: [], reason: "not_full" },
  } };
}

export function jobicyFilterSource(requested: string | undefined) {
  return externalFilterSource(requested) === "himalayas" ? undefined : requested;
}
