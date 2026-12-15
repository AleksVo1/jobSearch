import type { VacancySort } from "./types";

// Fixture-facing mirror of PilotPreview v1. No registry, DB or network dependency.
export type PilotSource = "jobicy" | "himalayas";
export type PilotFilter = "qa" | "manual-qa" | "automation-qa";
export type PilotFeedState = "ready" | "empty" | "partial" | "stale" | "outage" | "backoff";
export type PilotLocationSignal = "provider_reported_ukraine" | "provider_reported_worldwide" | "provider_reported_other_locations" | "provider_reports_ukraine_excluded" | "unknown";

export interface PilotVacancy {
  source: PilotSource;
  externalId: string;
  detailsId: string | null;
  title: string;
  company: string;
  employmentTypes: readonly string[];
  attribution: { label: "Jobicy" | "Himalayas"; url: string; distribution: "credit_required" | "first_party_only" };
  applicationLink: string;
  workFormat: "remote";
  eligibility: {
    country: "UA";
    independentlyConfirmed: false;
    providerSignal: PilotLocationSignal;
    locationText: string | null;
    locations: readonly string[] | null;
    timezones: readonly number[] | null;
    reviewReasons: readonly string[];
  };
  publishedAt: string | null;
  updatedAt: string | null;
  scheduledExpiryAt: string | null;
  availability: "active" | "unknown";
  salary: {
    min: number | null;
    max: number | null;
    currency: string | null;
    period: "hour" | "day" | "week" | "fortnight" | "month" | "year" | null;
  };
}

export interface PilotPreview {
  version: 1;
  scope: { source: PilotSource; country: "UA"; filter: PilotFilter };
  state: PilotFeedState;
  coverage: "complete" | "bounded" | null;
  fetchedAt: string | null;
  retryAt: string | null;
  issue: "outage" | "backoff" | "reader_not_configured" | "timeout" | null;
  jobs: readonly PilotVacancy[];
}

export interface PilotDescriptionBlock {
  kind: "heading" | "paragraph" | "list_item";
  text: string;
}

export type PilotDescription =
  | { state: "complete"; blocks: readonly PilotDescriptionBlock[]; reason: null }
  | { state: "unavailable"; blocks: readonly []; reason: "not_full" | "empty" | "unsupported_markup" | "too_large" };

export interface PilotDetail {
  version: 1;
  source: PilotSource;
  detailsId: string;
  job: PilotVacancy;
  description: PilotDescription;
}

export type PilotDetailResult =
  | { kind: "detail"; detail: PilotDetail }
  | { kind: "closed" | "expired" | "missing" | "unavailable" | "backoff"; retryAt?: string | null };

export type LoadPilotDetail = (source: PilotSource, detailsId: string) => Promise<PilotDetailResult>;

export const externalSourceOptions = ["external-jobicy", "external-himalayas"] as const;

export function pilotProvider(source: PilotSource) {
  return source === "jobicy" ? "Jobicy" : "Himalayas";
}

export function externalFilterSource(value: string | undefined): PilotSource | null {
  return value === "external-jobicy" ? "jobicy" : value === "external-himalayas" ? "himalayas" : null;
}

export function isExternalFixtureEnabled(env: { NODE_ENV?: string; JOB_SEARCH_EXTERNAL_FEED_FIXTURE?: string }) {
  return env.NODE_ENV === "development" && env.JOB_SEARCH_EXTERNAL_FEED_FIXTURE === "synthetic";
}

export function externalIdentity(job: Pick<PilotVacancy, "source" | "externalId">) {
  return `external:${job.source}:${job.externalId}`;
}

export function pilotDate(input: string | Date | null | undefined) {
  if (!input) return null;
  const millis = input instanceof Date ? input.getTime() : Date.parse(input);
  return Number.isFinite(millis) ? millis : null;
}

export function exactProviderHref(source: PilotSource, value: unknown, purpose: "attribution" | "action") {
  if (typeof value !== "string" || value.length > 2048 || !/^https:\/\//i.test(value) || /[\s\\\u0000-\u001f\u007f]/u.test(value)) return null;
  try {
    const url = new URL(value);
    const host = source === "jobicy" ? "jobicy.com" : "himalayas.app";
    if (url.protocol !== "https:" || url.hostname !== host || url.username || url.password || url.port) return null;
    if (source === "jobicy") return /^\/jobs\/[a-z0-9][a-z0-9-]*\/?$/i.test(url.pathname) ? value : null;
    return purpose === "attribution" || url.pathname !== "/" ? value : null;
  } catch {
    return null;
  }
}

export function externalLocationKnown(job: PilotVacancy) {
  // The contract does not imply independent eligibility. Err on the side of
  // review when constraints or contradictory provider signals are present.
  return job.eligibility.providerSignal === "provider_reported_ukraine" &&
    job.eligibility.reviewReasons.every((reason) => reason === "not_independently_verified") && !job.eligibility.timezones?.length;
}

export function validatePilotDetails(card: PilotVacancy, result: PilotDetailResult): PilotDetailResult {
  if (result.kind !== "detail") {
    return ["closed", "expired", "missing", "unavailable", "backoff"].includes(result.kind) ? result : { kind: "unavailable" };
  }
  const { detail } = result;
  if (detail?.version !== 1 || detail.source !== card.source || detail.detailsId !== card.detailsId ||
    detail.job?.source !== card.source || detail.job.externalId !== card.externalId) return { kind: "unavailable" };
  if (detail.description?.state === "unavailable") {
    return detail.description.blocks?.length === 0 ? result : { kind: "unavailable" };
  }
  if (detail.description?.state !== "complete" || !Array.isArray(detail.description.blocks) ||
    !detail.description.blocks.length ||
    detail.description.blocks.some((block) => !["heading", "paragraph", "list_item"].includes(block?.kind) ||
      typeof block.text !== "string" || !block.text.trim())) return { kind: "unavailable" };
  return result;
}

export type PilotVisibleRow = {
  job: PilotVacancy;
  freshness: "current" | "stale";
  fetchedAt: string | null;
};
type NativeVacancyDate = {
  id: string;
  publishedAt: Date | string | null;
  discoveredAt: Date | string | null;
};
export type MixedFeedRow<T> =
  | { kind: "native"; value: T }
  | { kind: "external"; value: PilotVisibleRow };

type ExistingFilters = {
  source?: string;
  search?: string;
  qaType?: string;
  experienceLevel?: string;
  workFormat?: string;
  onlyRelevant?: boolean;
};

export function visiblePilotRows(previews: readonly PilotPreview[], filters: ExistingFilters, asOf: number): PilotVisibleRow[] {
  const selectedSource = externalFilterSource(filters.source);
  if (filters.source && filters.source !== "all" && !selectedSource) return [];
  if (filters.onlyRelevant || (filters.workFormat && !["remote", "all"].includes(filters.workFormat)) ||
    (filters.experienceLevel && !["unknown", "all"].includes(filters.experienceLevel))) return [];
  const query = filters.search?.trim().toLocaleLowerCase();
  const acceptedScope = filters.qaType === "manual" ? "manual-qa" : filters.qaType === "automation" ? "automation-qa" : null;
  if (!acceptedScope && filters.qaType && !["all", "unknown"].includes(filters.qaType)) return [];
  const rows: PilotVisibleRow[] = [];
  const seen = new Set<string>();
  for (const preview of previews) {
    if (preview.version !== 1 || preview.scope.country !== "UA" || !["ready", "partial", "stale"].includes(preview.state) ||
      (selectedSource && preview.scope.source !== selectedSource) ||
      (acceptedScope && preview.scope.filter !== acceptedScope)) continue;
    for (const job of preview.jobs.slice(0, 50)) {
      if (job.source !== preview.scope.source || !job.externalId || !["active", "unknown"].includes(job.availability) ||
        job.eligibility.providerSignal === "provider_reports_ukraine_excluded") continue;
      const expiry = pilotDate(job.scheduledExpiryAt);
      if (expiry !== null && expiry <= asOf) continue;
      const id = externalIdentity(job);
      if (seen.has(id)) continue;
      if (query && !`${job.title} ${job.company}`.toLocaleLowerCase().includes(query)) continue;
      seen.add(id);
      rows.push({ job, freshness: preview.state === "stale" ? "stale" : "current", fetchedAt: preview.fetchedAt });
    }
  }
  return rows;
}

/** Deliberately merges the current visible slice, never changes native page membership/counts. */
export function mixVisibleVacancies<T extends NativeVacancyDate>(
  owned: readonly T[],
  external: readonly PilotVisibleRow[],
  sort: VacancySort,
): MixedFeedRow<T>[] {
  const nativeRows: MixedFeedRow<T>[] = owned.map((value) => ({ kind: "native", value }));
  if (!external.length) return nativeRows;
  // Snapshots have no first-discovery timestamp. Keep them after the entire
  // native page in provider order; a cache refresh must not promote them.
  if (sort === "discovered") {
    for (const value of external) nativeRows.push({ kind: "external", value });
    return nativeRows;
  }
  const order = sort === "oldest" ? 1 : -1;
  const timestamp = ({ job }: PilotVisibleRow) => job.source === "jobicy" ? pilotDate(job.publishedAt) : null;
  const extras = [...external].sort((a, b) => {
    const first = timestamp(a);
    const second = timestamp(b);
    if (first === null && second !== null) return 1;
    if (first !== null && second === null) return -1;
    return first !== null && second !== null && first !== second ? (first - second) * order
      : externalIdentity(a.job).localeCompare(externalIdentity(b.job), "en");
  });
  const mixed: MixedFeedRow<T>[] = [];
  let next = 0;
  for (const row of nativeRows) {
    if (row.kind !== "native") continue;
    const nativeDate = pilotDate(row.value.publishedAt ?? row.value.discoveredAt);
    while (next < extras.length) {
      const externalDate = timestamp(extras[next]);
      if (externalDate === null || (nativeDate !== null && (externalDate - nativeDate) * order >= 0)) break;
      mixed.push({ kind: "external", value: extras[next++] });
    }
    mixed.push(row);
  }
  for (; next < extras.length; next++) mixed.push({ kind: "external", value: extras[next] });
  return mixed;
}
