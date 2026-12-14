import type { SourceRefreshScope } from "@/server/services/external-source-refresh-store";

export type Scope = SourceRefreshScope;
export type Provider = Scope["provider"];
export type JsonObject = Record<string, unknown>;
export type ProviderSignal = "ukraine" | "worldwide" | "other_locations" | "ukraine_excluded" | "unknown";
export type Period = "hour" | "day" | "week" | "fortnight" | "month" | "year";
export type DetailBlock = { kind: "heading" | "paragraph" | "list_item"; text: string };

export type ProjectedJob = {
  source: Provider;
  externalId: string;
  title: string;
  company: string;
  sourceUrl: string;
  applicationUrl: string;
  attribution: { label: "Jobicy" | "Himalayas"; distribution: "first_party_private" };
  geography: {
    target: "UA";
    providerSignal: ProviderSignal;
    independentlyConfirmed: false;
    needsReview: boolean;
  };
  publishedAt: string | null;
  updatedAt: string | null;
  expiresAt: string | null;
  checkedAt: string | null;
  availability: "active" | "unknown";
  salary: { min: number | null; max: number | null; currency: string | null; period: Period | null };
};

const SAFE_ASCII_URL = /^https:\/\/[\x21-\x7e]+$/u;
const JOBICY = "https://jobicy.com";
const HIMALAYAS = "https://himalayas.app";
const HIM_DATE_PATH = /^\/companies\/[a-z0-9][a-z0-9-]{0,90}\/jobs\/[a-z0-9][a-z0-9-]{0,140}\/?$/iu;
const JOB_PATH = /^\/jobs\/[a-z0-9][a-z0-9-]{0,300}\/?$/iu;
const OPAQUE_HIMALAYAS_ID = /^[A-Za-z0-9_-][A-Za-z0-9_.:-]{0,127}$/u;
const TRACKING = new Set(["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "src", "source", "ref"]);
const SAFE_FRAGMENTS = new Set(["", "#apply", "#!apply", "#details", "#info"]);
const TEXT_BAD = /[<>\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u;
const CONTACT_URL_OR_TOKEN = /(?:(?:mailto|tel|https?):|\bbearer\s+[a-z0-9_.-]{8,})/iu;
const CONTACT_PHONE = /(?:^|[^\d])\+?\d(?:[ ().-]*\d){7,}(?:$|[^\d])/u;
const EMAIL_DOMAIN = /^[\p{L}\d-]{1,63}(?:\.[\p{L}\d-]{1,63})+/u;
const COUNTERPARTS = new Set(["qa", "manual-qa", "automation-qa"]);
const GEO_UA = new Set(["ukraine", "україна", "remote from ukraine", "віддалено з україни"]);
const GEO_WORLD = new Set(["anywhere", "worldwide", "global", "worldwide remote", "remote worldwide"]);
const GEO_EXCLUSION = new Set(["ukraine excluded", "excluding ukraine", "not available in ukraine", "без україни"]);
const CURRENCIES = new Set(Intl.supportedValuesOf("currency"));
const JOB_PERIODS = new Map<string, Period>([["hourly", "hour"], ["daily", "day"], ["weekly", "week"], ["monthly", "month"], ["yearly", "year"]]);
const HIM_PERIODS = new Map<string, Period>([["hourly", "hour"], ["weekly", "week"], ["fortnightly", "fortnight"], ["monthly", "month"], ["annual", "year"]]);
const CANONICAL_PERIODS = {
  jobicy: new Set<string>(JOB_PERIODS.values()), himalayas: new Set<string>(HIM_PERIODS.values()),
};
const GEO_SIGNALS = new Set<string>(["ukraine", "worldwide", "other_locations", "ukraine_excluded", "unknown"]);
const TITLE_RESTRICTION = /\b(?:US|USA|UK|EU|United States|Canada)\s*[-–]?\s*(?:only|residents only)\b/iu;

const TITLE_UKRAINE_EXCLUSION = /(?<!\p{L})(?:ukraine\s+(?:is\s+)?excluded|(?:excluding|except(?:\s+for)?|not\s+(?:available|open)\s+in)\s+ukraine|україна\s+виключена|(?:без|крім|за\s+винятком)\s+україни)(?!\p{L})/iu;

export function record(value: unknown): value is JsonObject {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
export function scopeOf(value: unknown): Scope | null {
  if (!record(value) || (value.provider !== "jobicy" && value.provider !== "himalayas") ||
    value.country !== "UA" || typeof value.filter !== "string" || !COUNTERPARTS.has(value.filter) || value.version !== 1) return null;
  return { provider: value.provider, country: "UA", filter: value.filter as Scope["filter"], version: 1 };
}
export function sameScope(value: unknown, expected: Scope) {
  const scope = scopeOf(value);
  return scope !== null && scope.provider === expected.provider && scope.country === expected.country &&
    scope.filter === expected.filter && scope.version === expected.version;
}
export function finiteCount(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
}
export function validNow(value: unknown): value is number {
  return finiteCount(value, 0, Date.UTC(2100, 0, 1));
}

export function iso(value: unknown) {
  if (typeof value !== "string" ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/u.test(value)) return null;
  const milliseconds = Date.parse(value);
  if (!validNow(milliseconds)) return null;
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return date.getUTCFullYear() === year && date.getUTCMonth() + 1 === month &&
    date.getUTCDate() === day && Number(value.slice(11, 13)) < 24 ? new Date(milliseconds).toISOString() : null;
}
export function occurred(value: unknown, now: number) {
  const result = iso(value);
  return result && Date.parse(result) <= now ? result : null;
}

function safeUrl(value: unknown, provider: Provider, purpose: "source" | "apply") {
  if (typeof value !== "string" || value.length > 1500 || !SAFE_ASCII_URL.test(value) || value.includes("\\")) return null;
  try {
    const url = new URL(value);
    if (url.origin !== (provider === "jobicy" ? JOBICY : HIMALAYAS) || url.username || url.password || url.port ||
        !SAFE_FRAGMENTS.has(url.hash)) return null;
    const path = url.pathname;
    if (provider === "jobicy" ? !JOB_PATH.test(path) :
      !HIM_DATE_PATH.test(path) && !(purpose === "source" && path === "/" && !url.search && !url.hash)) return null;
    // Approve only recognized attribution tracking. Never rewrite or salvage a URL.
    let count = 0;
    const used = new Set<string>();
    for (const [key, raw] of url.searchParams) {
      count++;
      if (count > 5 || !TRACKING.has(key) || used.has(key) || !/^[a-z0-9._ -]{1,48}$/iu.test(raw) ||
          /^[a-z0-9_-]{32,}$/iu.test(raw) || hasContact(raw)) return null;
      used.add(key);
    }
    return value;
  } catch { return null; }
}
export function externalId(value: unknown, provider: Provider): string | null {
  if (typeof value !== "string") return null;
  if (provider === "jobicy") {
    return /^[1-9]\d{0,15}$/u.test(value) && Number.isSafeInteger(Number(value)) ? value : null;
  }
  // Match the frozen adapter's bounded opaque ID syntax. The ID is
  // comparison-only data; link fields always go through safeUrl separately.
  const opaque = OPAQUE_HIMALAYAS_ID.test(value) && !/^(?:mailto|tel):/iu.test(value);
  return opaque || (value.length <= 1024 && safeUrl(value, provider, "apply")) ? value : null;
}

function hasContact(value: string) {
  if (CONTACT_URL_OR_TOKEN.test(value) || CONTACT_PHONE.test(value)) return true;
  // Check bounded windows at actual '@' marks, never scan each suffix of an
  // ordinary long word for an absent '@'.
  for (let at = value.indexOf("@"); at >= 0; at = value.indexOf("@", at + 1)) {
    if (at > 0 && /[^\s@<>]/u.test(value[at - 1]) && EMAIL_DOMAIN.test(value.slice(at + 1, at + 253))) return true;
  }
  return false;
}

export function safeText(value: unknown, max: number, multiline = false): string | null {
  if (typeof value !== "string" || value.length > max || TEXT_BAD.test(value) || hasContact(value) ||
      (!multiline && /[\t\r\n]/u.test(value))) return null;
  return value.trim() || null;
}
function geoText(value: unknown) {
  return typeof value === "string" && value.length <= 100 ? value.trim().toLowerCase().replace(/\s+/gu, " ") : "";
}
function geoJobicy(row: JsonObject): ProviderSignal {
  if (!record(row.ukraineEligibility) || row.ukraineEligibility.evidence !== row.locationRaw) return "unknown";
  const geo = geoText(row.locationRaw);
  const flag = row.ukraineEligibility.status;
  if (flag === "not_eligible" && GEO_EXCLUSION.has(geo)) return "ukraine_excluded";
  if (flag === "eligible" && GEO_UA.has(geo)) return "ukraine";
  if (flag === "eligible" && GEO_WORLD.has(geo)) return "worldwide";
  return "unknown";
}
function geoHimalayas(row: JsonObject) {
  const eligibility = record(row.uaEligibility) ? row.uaEligibility : {};
  const locations = row.locationRestrictions;
  const claim = eligibility.providerSignal;
  const recognized = Array.isArray(locations) && locations.length <= 128 &&
    locations.every((location) => safeText(location, 96) !== null);
  let providerSignal: ProviderSignal = "unknown";
  if (recognized) {
    const reportsUA = locations.some((location: unknown) => ["ua", "ukraine"].includes(geoText(location)));
    if (claim === "provider_reported_ukraine" && reportsUA) providerSignal = "ukraine";
    if (claim === "provider_reported_worldwide" && locations.length === 0) providerSignal = "worldwide";
    if (claim === "provider_reported_other_locations" && locations.length > 0 && !reportsUA) providerSignal = "other_locations";
  }
  const timezones = row.timezoneRestrictions;
  const reasons = eligibility.reviewReasons;
  const needsReview = providerSignal !== "ukraine" || !Array.isArray(timezones) || timezones.length !== 0 ||
    !Array.isArray(reasons) || reasons.length > 12 || reasons.some((reason) => reason !== "not_independently_verified");
  return { providerSignal, needsReview };
}
function salary(provider: Provider, value: unknown, cached: boolean): ProjectedJob["salary"] {
  const amount = (item: unknown) => typeof item === "number" && Number.isFinite(item) &&
    item > 0 && item <= 1_000_000_000 ? item : null;
  const row = record(value) ? value : {};
  const min = amount(row.min);
  const max = amount(row.max);
  if ((min === null && max === null) || (min !== null && max !== null && min > max)) {
    return { min: null, max: null, currency: null, period: null };
  }
  const period = typeof row.period === "string" ? row.period : "";
  return {
    min, max,
    currency: typeof row.currency === "string" && CURRENCIES.has(row.currency) ? row.currency : null,
    period: cached ? CANONICAL_PERIODS[provider].has(period) ? period as Period : null
      : (provider === "jobicy" ? JOB_PERIODS : HIM_PERIODS).get(period) ?? null,
  };
}

export function metadata(provider: Provider, value: unknown, now: number, cached = false): ProjectedJob | null {
  if (!record(value)) return null;
  const j = provider === "jobicy";
  if (cached ? value.source !== provider : j ? value.source !== "jobicy"
    : !record(value.source) || value.source.id !== "himalayas" || value.source.distribution !== "first_party_only") return null;
  const id = externalId(j || cached ? value.externalId : value.providerId, provider);
  const title = safeText(value.title, 240);
  const company = safeText(cached || !j ? value.company : value.companyName, 240);
  const attribution = record(value.source) ? value.source : {};
  const native = safeUrl(cached ? value.applicationUrl : j ? value.vacancyUrl : value.applicationLink, provider, "apply");
  const sourceUrl = safeUrl(cached ? value.sourceUrl : j ? value.originalSourceUrl : attribution.href, provider, "source");
  if (!id || !title || !company || !native || !sourceUrl || (j && native !== sourceUrl)) return null;
  const jobicySignal = j && !cached ? geoJobicy(value) : "unknown";
  // A retained provider signal can be shown as context, not as independent verification.
  const retained = record(value.geography) && value.geography.target === "UA" &&
    typeof value.geography.providerSignal === "string" && GEO_SIGNALS.has(value.geography.providerSignal)
    ? value.geography.providerSignal as ProviderSignal : "unknown";
  const geo = cached ? { providerSignal: retained, needsReview: true } : j
    ? { providerSignal: jobicySignal, needsReview: jobicySignal !== "ukraine" } : geoHimalayas(value);
  if (TITLE_RESTRICTION.test(title)) geo.needsReview = true;
  if (TITLE_UKRAINE_EXCLUSION.test(title)) {
    // This explicit conflict is not authority to exclude the card or to
    // present the structured location as a positive local eligibility signal.
    if (geo.providerSignal === "ukraine" || geo.providerSignal === "worldwide") geo.providerSignal = "unknown";
    geo.needsReview = true;
  }
  const publishedAt = j ? occurred(value.publishedAt, now) : null;
  const suppliedExpiry = iso(cached ? value.expiresAt : j ? value.scheduledExpiryAt : value.expiresAt);
  const expiresAt = suppliedExpiry && (!publishedAt || suppliedExpiry >= publishedAt) ? suppliedExpiry : null;
  return {
    source: provider, externalId: id, title, company, sourceUrl, applicationUrl: native,
    attribution: { label: j ? "Jobicy" : "Himalayas", distribution: "first_party_private" },
    geography: { target: "UA", independentlyConfirmed: false, ...geo },
    publishedAt,
    updatedAt: j ? null : occurred(value.updatedAt, now),
    expiresAt,
    checkedAt: null,
    availability: "unknown",
    salary: salary(provider, value.salary, cached),
  };
}

export function fullDescription(value: unknown): DetailBlock[] | null {
  if (!record(value) || value.state !== "complete" || value.reason !== null || !Array.isArray(value.blocks) ||
      value.blocks.length < 1 || value.blocks.length > 240) return null;
  const blocks: DetailBlock[] = [];
  let bytes = 0;
  for (const block of value.blocks) {
    if (!record(block) || (block.kind !== "heading" && block.kind !== "paragraph" && block.kind !== "list_item")) return null;
    if (typeof block.text !== "string" || block.text.length > 32_768) return null;
    bytes += Buffer.byteLength(block.text, "utf8");
    if (bytes > 96 * 1024) return null;
    const text = safeText(block.text, 32_768, true);
    if (!text) return null;
    blocks.push({ kind: block.kind, text });
  }
  return blocks;
}
