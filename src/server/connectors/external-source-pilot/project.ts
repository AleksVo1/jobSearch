import type {
  PilotIssue, PilotJob, PilotLocationSignal, PilotPeriod, PilotPreview, PilotScope,
} from "./types";

const JOBICY = "https://jobicy.com";
const HIMALAYAS = "https://himalayas.app";
const MAX_ROWS = 300;
const MAX_CARDS = 50;
const MAX_AGE = 24 * 60 * 60 * 1000;
const PERIODS = new Map<string, PilotPeriod>([
  ["hourly", "hour"], ["daily", "day"], ["weekly", "week"], ["fortnightly", "fortnight"],
  ["monthly", "month"], ["annual", "year"], ["yearly", "year"],
]);
const CURRENCIES = new Set(Intl.supportedValuesOf("currency"));
const UNSAFE_LABEL = /[<>\u0000-\u001f\u007f]/u;
const UKRAINE = new Set(["ukraine", "україна", "remote from ukraine", "віддалено з україни"]);
const WORLDWIDE = new Set(["anywhere", "worldwide", "global", "worldwide remote", "remote worldwide"]);
const UKRAINE_EXCLUDED = new Set(["ukraine excluded", "excluding ukraine", "not available in ukraine", "без україни"]);
const HIMALAYAS_SIGNALS = new Set<string>([
  "provider_reported_ukraine", "provider_reported_worldwide", "provider_reported_other_locations",
]);
const HIMALAYAS_REASONS = new Set<string>([
  "not_independently_verified", "location_missing_or_unrecognized", "worldwide_is_not_independent_ua_confirmation",
  "timezone_overlap_needs_review", "timezone_unknown", "listing_text_eligibility_constraint_needs_review",
]);
type JsonObject = Record<string, unknown>;
type Availability = "active" | "closed" | "unknown";
type StatusMap = ReadonlyMap<string, Availability>;
type SourceFailure = "outage" | "backoff";

function object(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function label(value: unknown, max: number): string | null {
  return typeof value === "string" && value.length <= max && !UNSAFE_LABEL.test(value) ? value.trim() || null : null;
}
function labels(value: unknown, maxItems: number, maxChars: number): string[] | null {
  if (!Array.isArray(value) || value.length > maxItems) return null;
  const values = value.map((item) => label(item, maxChars));
  return values.every((item): item is string => item !== null) ? [...new Set(values)] : null;
}
function timestamp(value: unknown): string | null {
  if (typeof value !== "string" ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/u.test(value)) return null;
  const milliseconds = Date.parse(value);
  if (!Number.isFinite(milliseconds)) return null;
  const [year, month, date] = value.slice(0, 10).split("-").map(Number);
  const calendar = new Date(0);
  calendar.setUTCFullYear(year, month - 1, date);
  return calendar.getUTCFullYear() === year && calendar.getUTCMonth() + 1 === month &&
    calendar.getUTCDate() === date && Number(value.slice(11, 13)) < 24 ? new Date(milliseconds).toISOString() : null;
}
function receivedAt(value: unknown, now: number, stale: boolean) {
  const iso = timestamp(value);
  if (!iso) return null;
  const age = now - Date.parse(iso);
  return age >= 0 && (!stale || age <= MAX_AGE) ? iso : null;
}
function retryAt(value: unknown, now: number) {
  const iso = timestamp(value);
  return iso && Date.parse(iso) > now ? iso : null;
}
function retryFromDelay(value: unknown, now: number) {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0 &&
    now + value <= 8_640_000_000_000_000 ? new Date(now + value).toISOString() : null;
}
function sourceUrl(value: unknown, origin: string): string | null {
  if (typeof value !== "string" || value.length > 2048 || /[\s\\\u0000-\u001f\u007f]/u.test(value)) return null;
  try {
    const parsed = new URL(value);
    if (parsed.origin !== origin || parsed.username || parsed.password) return null;
    if (origin === JOBICY && !/^\/jobs\/[a-z0-9][a-z0-9-]*\/?$/iu.test(parsed.pathname)) return null;
    return value; // Use the original Apply value, including its query; never fetch it.
  } catch { return null; }
}
function himalayasApply(value: unknown) {
  const url = sourceUrl(value, HIMALAYAS);
  return url && new URL(url).pathname !== "/" ? url : null;
}
export function jobicyId(value: unknown): value is string {
  return typeof value === "string" && /^[1-9]\d{0,15}$/u.test(value) && Number.isSafeInteger(Number(value));
}
function himalayasId(value: unknown): value is string {
  return typeof value === "string" && value.length <= 1024 &&
    (himalayasApply(value) !== null || /^[a-z0-9_-][a-z0-9_.:-]{0,127}$/iu.test(value));
}
export function himalayasDetailsId(externalId: string): string | null {
  if (/^[a-z0-9_-][a-z0-9_.:-]{0,127}$/iu.test(externalId)) return "id~" + externalId;
  const href = himalayasApply(externalId);
  const match = href ? /^\/companies\/([a-z0-9-]{1,90})\/jobs\/([a-z0-9-]{1,140})\/?$/iu.exec(new URL(href).pathname) : null;
  return match ? "slug~" + match[1] + "~" + match[2] : null;
}
function salary(value: unknown): PilotJob["salary"] {
  const amount = (v: unknown) => typeof v === "number" && Number.isFinite(v) && v > 0 && v <= Number.MAX_SAFE_INTEGER ? v : null;
  const raw = object(value) ? value : {};
  const min = amount(raw.min);
  const max = amount(raw.max);
  if ((min === null && max === null) || (min !== null && max !== null && min > max)) {
    return { min: null, max: null, currency: null, period: null };
  }
  return {
    min, max,
    currency: typeof raw.currency === "string" && CURRENCIES.has(raw.currency) ? raw.currency : null,
    period: typeof raw.period === "string" ? PERIODS.get(raw.period) ?? null : null,
  };
}

function jobicyStatuses(value: unknown): StatusMap {
  const statuses = new Map<string, Availability>();
  if (!object(value) || value.outcome !== "complete" || value.failure !== null ||
      !Array.isArray(value.records) || value.records.length > 100) return statuses;
  for (const row of value.records) {
    if (!object(row) || !jobicyId(row.externalId) || row.observed !== true || statuses.has(row.externalId) ||
        (row.status !== "active" && row.status !== "closed" && row.status !== "unknown")) return new Map();
    statuses.set(row.externalId, row.status);
  }
  return statuses;
}
function jobicyJob(row: JsonObject, externalId: string, availability: "active" | "unknown"): PilotJob | null {
  const title = label(row.title, 300);
  const company = label(row.companyName, 300);
  const url = sourceUrl(row.originalSourceUrl, JOBICY);
  if (row.source !== "jobicy" || !title || !company || !url || row.vacancyUrl !== url) return null;
  const where = object(row.ukraineEligibility) ? row.ukraineEligibility : {};
  const locationText = label(row.locationRaw, 300);
  const evidence = locationText?.toLowerCase().replace(/\s+/gu, " ") ?? "";
  let providerSignal: PilotLocationSignal = "unknown";
  if (where.evidence === locationText) {
    if (where.status === "not_eligible" && UKRAINE_EXCLUDED.has(evidence)) providerSignal = "provider_reports_ukraine_excluded";
    if (where.status === "eligible" && UKRAINE.has(evidence)) providerSignal = "provider_reported_ukraine";
    if (where.status === "eligible" && WORLDWIDE.has(evidence)) providerSignal = "provider_reported_worldwide";
  }
  return {
    source: "jobicy", externalId, detailsId: externalId, title, company,
    attribution: { label: "Jobicy", url, distribution: "credit_required" },
    applicationLink: url, workFormat: "remote",
    eligibility: {
      country: "UA", independentlyConfirmed: false, providerSignal, locationText, locations: null, timezones: null,
      reviewReasons: ["not_independently_verified"],
    },
    employmentTypes: labels(row.employmentTypes, 20, 100) ?? [],
    publishedAt: timestamp(row.publishedAt), updatedAt: null, scheduledExpiryAt: timestamp(row.scheduledExpiryAt),
    availability, salary: salary(row.salary),
  };
}
function himalayasJob(row: JsonObject, externalId: string): PilotJob | null {
  const title = label(row.title, 200);
  const company = label(row.company, 200);
  const appLink = himalayasApply(row.applicationLink);
  if (!title || !company || !appLink || !object(row.source) ||
      row.source.id !== "himalayas" || row.source.distribution !== "first_party_only") return null;
  const sourceHref = sourceUrl(row.source.href, HIMALAYAS);
  const sourcePath = sourceHref ? new URL(sourceHref).pathname : "";
  const attributionUrl = sourceHref && /^\/companies\/[^/]+\/jobs\/[^/]+\/?$/u.test(sourcePath) ? sourceHref : HIMALAYAS + "/";
  const raw = object(row.uaEligibility) ? row.uaEligibility : {};
  const locations = labels(row.locationRestrictions, 128, 96);
  const timezones = Array.isArray(row.timezoneRestrictions) && row.timezoneRestrictions.length <= 128 &&
    row.timezoneRestrictions.every((v: unknown) => typeof v === "number" && Number.isFinite(v) && v >= -12 && v <= 14)
    ? [...new Set<number>(row.timezoneRestrictions)] : null;
  const providerMentionsUkraine = locations?.some((value) => ["ua", "ukraine"].includes(value.toLowerCase()));
  const claim = raw.providerSignal;
  const consistent = claim === "provider_reported_ukraine" ? providerMentionsUkraine
    : claim === "provider_reported_worldwide" ? locations?.length === 0
    : claim === "provider_reported_other_locations" && Boolean(locations?.length) && !providerMentionsUkraine;
  const providerSignal = consistent && typeof claim === "string" && HIMALAYAS_SIGNALS.has(claim)
    ? claim as PilotLocationSignal : "unknown";
  const providerReasons = (labels(raw.reviewReasons, 12, 100) ?? []).filter((value) => HIMALAYAS_REASONS.has(value));
  const reviewReasons = [...new Set(["not_independently_verified", ...providerReasons])];
  const employment = label(row.employmentType, 100);
  return {
    source: "himalayas", externalId, detailsId: himalayasDetailsId(externalId), title, company,
    attribution: { label: "Himalayas", url: attributionUrl, distribution: "first_party_only" },
    applicationLink: appLink, workFormat: "remote",
    eligibility: { country: "UA", independentlyConfirmed: false, providerSignal, locationText: null, locations, timezones, reviewReasons },
    employmentTypes: employment ? [employment] : [],
    publishedAt: null, updatedAt: timestamp(row.updatedAt), scheduledExpiryAt: timestamp(row.expiresAt),
    availability: "unknown", salary: salary(row.salary),
  };
}

function collect(scope: PilotScope, rows: unknown[], now: number, status?: StatusMap) {
  const byId = new Map<string, PilotJob>();
  const hidden = new Set<string>();
  let invalid = false;
  for (const row of rows) {
    if (!object(row)) { invalid = true; continue; }
    let job: PilotJob | null;
    if (scope.source === "jobicy") {
      if (!jobicyId(row.externalId)) { invalid = true; continue; }
      const evidence = status?.get(row.externalId);
      if (evidence === "closed") continue;
      job = jobicyJob(row, row.externalId, evidence === "active" ? "active" : "unknown");
    } else {
      if (!himalayasId(row.providerId)) { invalid = true; continue; }
      const expiry = timestamp(row.expiresAt);
      if (expiry && Date.parse(expiry) <= now) {
        hidden.add(row.providerId);
        byId.delete(row.providerId);
      }
      if (hidden.has(row.providerId)) continue;
      job = himalayasJob(row, row.providerId);
    }
    if (!job) { invalid = true; continue; }
    if (!byId.has(job.externalId)) byId.set(job.externalId, job);
  }
  return { jobs: [...byId.values()].slice(0, MAX_CARDS), invalid, capped: byId.size > MAX_CARDS };
}

export function unavailablePilot(scope: PilotScope, issue: PilotIssue = "outage", retry: string | null = null): PilotPreview {
  return {
    version: 1, scope, state: issue === "backoff" ? "backoff" : "outage", fetchedAt: null, retryAt: retry,
    coverage: null, jobs: [], issue,
  };
}

function sameScope(value: unknown, scope: PilotScope) {
  return object(value) && value.source === scope.source && value.country === scope.country && value.filter === scope.filter;
}
function freshness(
  scope: PilotScope, jobs: PilotJob[], fetchedAt: string, bounded: boolean, state?: "stale",
  issue: SourceFailure | null = null, retry: string | null = null,
): PilotPreview {
  return {
    version: 1, scope, coverage: bounded ? "bounded" : "complete", fetchedAt, retryAt: retry, jobs, issue,
    state: state ?? (bounded ? "partial" : jobs.length ? "ready" : "empty"),
  };
}

function projectJobicy(scope: PilotScope, result: JsonObject, now: number, currentStatuses?: StatusMap): PilotPreview {
  if (!object(result.feed)) return unavailablePilot(scope);
  const feed = result.feed;
  const rawFailure = object(feed.failure) ? feed.failure : {};
  const issue: SourceFailure = rawFailure.code === "rate_limited" ? "backoff" : "outage";
  const retry = issue === "backoff" ? retryFromDelay(rawFailure.retryAfterMs, now) : null;
  if ((feed.outcome !== "complete" && feed.outcome !== "partial") ||
      (feed.outcome === "complete" && feed.failure !== null) ||
      !Array.isArray(feed.records) || feed.records.length > MAX_ROWS) return unavailablePilot(scope, issue, retry);
  const at = receivedAt(result.fetchedAt, now, false);
  if (!at) return unavailablePilot(scope);
  const statuses = new Map(jobicyStatuses(result.statuses));
  if (currentStatuses) {
    // A known latest closure suppresses stale cards. An unknown result is not a closure.
    for (const [id, state] of currentStatuses) if (state === "closed") statuses.set(id, state);
  }
  const { jobs, invalid, capped } = collect(scope, feed.records, now, statuses);
  if (invalid && !jobs.length) return unavailablePilot(scope, issue, retry);
  const partial = feed.outcome === "partial";
  return freshness(scope, jobs, at, partial || invalid || capped, undefined, partial ? issue : null, retry);
}

function projectHimalayas(scope: PilotScope, result: JsonObject, now: number): PilotPreview {
  const issue: SourceFailure = result.reason === "rate_limited" || result.httpStatus === 429 ? "backoff" : "outage";
  const retry = issue === "backoff" ? retryAt(result.retryAt, now) : null;
  const stale = result.status === "stale";
  if ((!stale && result.status !== "fresh") ||
      (stale && result.freshness !== "cache") ||
      (!stale && (result.reason !== null || result.httpStatus !== null || (result.freshness !== "network" && result.freshness !== "cache"))) ||
      (result.coverage !== "empty_page" && result.coverage !== "page_limit") ||
      !Array.isArray(result.jobs) || result.jobs.length > MAX_ROWS) return unavailablePilot(scope, issue, retry);
  const at = receivedAt(result.fetchedAt, now, stale);
  if (!at || !object(result.discarded) || typeof result.discarded.invalid !== "number" ||
      !Number.isSafeInteger(result.discarded.invalid) || result.discarded.invalid < 0) return unavailablePilot(scope, issue, retry);
  const { jobs, invalid, capped } = collect(scope, result.jobs, now);
  const bounded = result.coverage === "page_limit" || result.discarded.invalid > 0 || invalid || capped;
  if ((stale || bounded) && !jobs.length) return unavailablePilot(scope, issue, retry);
  return freshness(scope, jobs, at, bounded, stale ? "stale" : undefined, stale ? issue : null, retry);
}

// Envelope from a controlled reader: {scope, result}. Jobicy v2 result wraps
// {fetchedAt, feed, statuses?} and may include previous:{scope,result} at the
// envelope level. Himalayas projects the R2 result directly (with its stale state).
export function projectPilotResult(scope: PilotScope, data: unknown, now: number): PilotPreview {
  if (!object(data) || !sameScope(data.scope, scope) || !object(data.result)) return unavailablePilot(scope);
  if (scope.source === "himalayas") return projectHimalayas(scope, data.result, now);

  const current = projectJobicy(scope, data.result, now);
  if (current.state !== "outage" && current.state !== "backoff") return current;
  const prior = data.previous;
  if (!object(prior) || !sameScope(prior.scope, scope) || !object(prior.result) ||
      !receivedAt(prior.result.fetchedAt, now, true)) return current;
  const snapshot = projectJobicy(scope, prior.result, now, jobicyStatuses(data.result.statuses));
  if (snapshot.state !== "ready" || !snapshot.jobs.length ||
      !object(prior.result.feed) || prior.result.feed.outcome !== "complete") return current;
  // Never cache part of a source read or turn a stale/failed refresh into empty.
  return { ...snapshot, state: "stale", issue: current.state, retryAt: current.retryAt };
}
