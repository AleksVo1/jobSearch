export const SOURCE = "jobicy";
export const ORIGIN = "https://jobicy.com";
export const ATTRIBUTION = "Jobicy";

const PERIODS = new Set(["hourly", "daily", "weekly", "monthly", "yearly"]);
const CURRENCIES = new Set(Intl.supportedValuesOf("currency"));
const EXPLICIT_UKRAINE = new Set(["ukraine", "україна", "remote from ukraine", "віддалено з україни"]);
const WORLDWIDE = new Set(["anywhere", "worldwide", "global", "worldwide remote", "remote worldwide"]);
const EXPLICIT_EXCLUSION = new Set(["ukraine excluded", "excluding ukraine", "not available in ukraine", "без україни"]);

export const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
export const isJobicyId = (value) => Number.isSafeInteger(value) && value > 0;
const cleanText = (value, max) => {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return text ? text.slice(0, max) : null;
};

function safePublicationTime(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:?\d{2})$/.test(value)) return null;
  const [year, month, date] = value.slice(0, 10).split("-").map(Number);
  const calendar = new Date(0);
  calendar.setUTCFullYear(year, month - 1, date);
  if (calendar.getUTCFullYear() !== year || calendar.getUTCMonth() + 1 !== month ||
      calendar.getUTCDate() !== date || Number(value.slice(11, 13)) > 23) return null;
  const time = Date.parse(value);
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
}

function listingUrl(value) {
  if (typeof value !== "string" || value.length > 2000) return null;
  try {
    const url = new URL(value);
    if (url.origin !== ORIGIN || url.username || url.password ||
        !/^\/jobs\/[a-z\d][a-z\d-]*\/?$/i.test(url.pathname)) return null;
    return value; // Keep the provider's exact public listing URL, not an invented ATS link.
  } catch {
    return null;
  }
}

function eligibilityForUkraine(geo) {
  if (!geo) return { status: "unknown", evidence: null };
  const value = geo.toLowerCase().replace(/\s+/gu, " ");
  // Only these exact positive/negative provider labels qualify. Regions, combined
  // labels, abbreviations, free text or changing taxonomies need manual review.
  const status = EXPLICIT_UKRAINE.has(value) || WORLDWIDE.has(value)
    ? "eligible"
    : EXPLICIT_EXCLUSION.has(value) ? "not_eligible" : "unknown";
  return { status, evidence: geo };
}

function salaryOf(record) {
  const positive = (number) => typeof number === "number" && Number.isFinite(number) && number > 0 ? number : null;
  const min = positive(record.salaryMin);
  const max = positive(record.salaryMax);
  if (min === null && max === null || min !== null && max !== null && min > max) {
    return { min: null, max: null, currency: null, period: null };
  }
  const currency = cleanText(record.salaryCurrency, 20)?.toUpperCase();
  const period = cleanText(record.salaryPeriod, 40)?.toLowerCase();
  return {
    min,
    max,
    currency: CURRENCIES.has(currency) ? currency : null,
    period: PERIODS.has(period) ? period : null,
  };
}

function stringList(values) {
  const strings = Array.isArray(values) ? values.slice(0, 20).map((value) => cleanText(value, 100)).filter(Boolean) : [];
  return [...new Set(strings)];
}

export function mapJobicyListing(record) {
  if (!isRecord(record) || !isJobicyId(record.id)) return null;
  const vacancyUrl = listingUrl(record.url);
  const title = cleanText(record.jobTitle, 300);
  const companyName = cleanText(record.companyName, 300);
  if (!vacancyUrl || !title || !companyName) return null;
  const locationRaw = cleanText(record.jobGeo, 300);
  return {
    source: SOURCE,
    externalId: String(record.id),
    title,
    companyName,
    vacancyUrl,
    originalSourceUrl: vacancyUrl,
    attribution: { label: ATTRIBUTION, url: vacancyUrl },
    locationRaw,
    workFormat: "remote",
    ukraineEligibility: eligibilityForUkraine(locationRaw),
    employmentTypes: stringList(record.jobType),
    industries: stringList(record.jobIndustry),
    level: cleanText(record.jobLevel, 100),
    publishedAt: safePublicationTime(record.pubDate),
    scheduledExpiryAt: safePublicationTime(record.expiryDate),
    salary: salaryOf(record),
    availability: "unknown",
    // No HTML description, external image, or unneeded raw payload is retained.
    // Display strings as escaped text; this is a metadata spike, not a renderer.
  };
}

export function isSuccessfulJobicyEnvelope(data) {
  // Required constants of the canonical JobsResponse/JobStatusesResponse.
  return isRecord(data) && data.success === true && data.statusCode === 200;
}

export function unobservedJobicyStatuses(ids) {
  return ids.map((id) => ({ externalId: String(id), status: "unknown", observed: false }));
}

export function mapJobicyStatuses(requestedIds, data) {
  // OpenAPI defines exactly one row for every unique requested ID, including
  // those which are unknown. A malformed batch is not evidence for any closure.
  if (!isSuccessfulJobicyEnvelope(data) || !Array.isArray(data.jobs) ||
      data.count !== requestedIds.length || data.jobs.length !== requestedIds.length) return null;
  const statuses = new Map();
  const requested = new Set(requestedIds);
  for (const job of data.jobs) {
    if (!isRecord(job) || !requested.has(job.id) || statuses.has(job.id) ||
        !["active", "closed", "unknown"].includes(job.status)) return null;
    statuses.set(job.id, job.status);
  }
  return requestedIds.map((id) => ({
    externalId: String(id),
    status: statuses.get(id),
    observed: true,
  }));
}
