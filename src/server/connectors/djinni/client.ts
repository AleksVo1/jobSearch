import { vacancyDescriptionToText } from "@/lib/vacancy-description";
import type { DjinniVacancyPayload } from "@/server/connectors/djinni/mapper";
import { djinniSourceLink } from "./job-url";

const DJINNI_BASE_URL = "https://djinni.co/jobs/";
const DEFAULT_TIMEOUT_MS = 15_000;
const DEFAULT_DELAY_MS = 800;
const MAX_RETRIES = 1;
const MAX_INLINE_WAIT_MS = 10_000;

export interface DjinniSearchParams {
  keyword?: string;
  page?: number;
  deadline?: number;
}

export interface DjinniSearchResponse {
  jobs: DjinniVacancyPayload[];
  currentPage: number;
  hasNextPage: boolean;
  invalidJobCount?: number;
}

export class DjinniHtmlError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly status?: number,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = "DjinniHtmlError";
  }
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function httpDateMs(value: string | null) {
  if (!value) return null;
  const ms = Date.parse(value);
  // Do not let Date.parse reinterpret malformed delays such as "1.5" as dates.
  return Number.isFinite(ms) && new Date(ms).toUTCString() === value ? ms : null;
}

function retryAfterMs(headers: Headers, now: number) {
  const value = headers.get("retry-after")?.trim();
  if (!value) return null;
  if (/^[0-9]+$/.test(value)) {
    const ms = Number(value) * 1_000;
    return Number.isSafeInteger(ms) ? Math.max(ms, 1_000) : null;
  }
  const until = httpDateMs(value);
  if (until === null) return null;
  // A fast local clock must not shorten the requested delay.
  const reference = Math.min(now, httpDateMs(headers.get("date")) ?? now);
  return Math.max(until - reference, 1_000);
}

function normalizeLocation(
  location: unknown,
  fallbackRemote?: unknown
): string | undefined {
  const remote = fallbackRemote === "TELECOMMUTE";

  if (location === "TELECOMMUTE") {
    return "Remote";
  }

  if (typeof location === "string" && location.trim()) {
    return location.trim();
  }

  if (Array.isArray(location)) {
    const values = location
      .map((item) => (typeof item === "string" ? item.trim() : ""))
      .filter(Boolean);
    if (values.length > 0) {
      return values.join(", ");
    }
  }

  if (location && typeof location === "object") {
    const candidate = location as {
      address?: {
        addressLocality?: string | string[] | null;
        addressCountry?: string | null;
        addressRegion?: string | null;
      } | null;
    };

    const parts = [
      normalizeLocation(candidate.address?.addressLocality),
      typeof candidate.address?.addressRegion === "string"
        ? candidate.address.addressRegion.trim()
        : undefined,
      typeof candidate.address?.addressCountry === "string"
        ? candidate.address.addressCountry.trim()
        : undefined,
    ].filter((part): part is string => Boolean(part));

    if (parts.length > 0) {
      return parts.join(", ");
    }
  }

  return remote ? "Remote" : undefined;
}

function sourceIdentifier(identifier: unknown): string | undefined {
  const value = identifier && typeof identifier === "object"
    ? (identifier as { value?: unknown }).value : identifier;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return typeof value === "string" ? value.trim() || undefined : undefined;
}

function parseJsonLdPage(html: string) {
  const matches = [...html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  const items: Record<string, unknown>[] = [];
  const collect = (node: unknown): void => {
    if (Array.isArray(node)) { node.forEach(collect); return; }
    if (!node || typeof node !== "object") return;
    const item = node as Record<string, unknown>;
    if (item["@type"] === "JobPosting") { items.push(item); return; }
    Object.values(item).forEach(collect);
  };
  for (const match of matches) {
    try { collect(JSON.parse(match[1])); } catch { /* Another script may contain valid jobs. */ }
  }
  const jobs: DjinniVacancyPayload[] = [];
  for (const item of items) {
    const url = djinniSourceLink(item.url)?.raw;
    const id = sourceIdentifier(item.identifier) ?? url;
    const title = typeof item.title === "string" ? item.title.trim() || undefined : undefined;
    // Keep sparse listings; a bare schema node must not become a synthetic vacancy.
    if (!id && !title) continue;
    jobs.push({
      id,
      title,
      company:
        item.hiringOrganization &&
        typeof item.hiringOrganization === "object" &&
        typeof (item.hiringOrganization as { name?: unknown }).name === "string"
          ? String((item.hiringOrganization as { name: string }).name)
          : undefined,
      description: typeof item.description === "string"
        ? vacancyDescriptionToText(item.description)
        : undefined,
      location: normalizeLocation(
        item.jobLocation ??
          item.applicantLocationRequirements ??
          item.jobLocationType,
        item.jobLocationType
      ),
      salary:
        item.baseSalary && typeof item.baseSalary === "object"
          ? JSON.stringify(item.baseSalary)
          : undefined,
      url,
      postedAt:
        typeof item.datePosted === "string" ? item.datePosted : undefined,
      technologies: [],
    });
  }
  return { jobs, invalidJobCount: items.length - jobs.length };
}

export function parseJsonLdJobs(html: string): DjinniVacancyPayload[] {
  return parseJsonLdPage(html).jobs;
}

function hasNextPage(html: string, currentPage: number) {
  const nextPage = currentPage + 1;
  return (
    new RegExp(`(?:[?&]|&amp;)page=${nextPage}(?:[&#"\']|$)`).test(html) ||
    html.includes(`rel="next"`) ||
    html.includes(`page=${nextPage}&amp;`)
  );
}

async function fetchDjinniPage(
  params: DjinniSearchParams,
  attempt = 0
): Promise<DjinniSearchResponse | null> {
  // The page delay or a 429 backoff can cross the run deadline.
  if (params.deadline !== undefined && Date.now() >= params.deadline) return null;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);
  const searchParams = new URLSearchParams();
  const keyword = params.keyword?.trim() || "QA";
  const page = Math.max(1, params.page ?? 1);

  searchParams.set("primary_keyword", keyword);
  if (page > 1) {
    searchParams.set("page", String(page));
  }

  try {
    const response = await fetch(`${DJINNI_BASE_URL}?${searchParams.toString()}`, {
      method: "GET",
      signal: controller.signal,
      cache: "no-store",
      headers: {
        Accept: "text/html,application/xhtml+xml",
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        "Accept-Language": "uk-UA,uk;q=0.9,en;q=0.8",
      },
    });

    if (response.status === 429) {
      const now = Date.now();
      const waitMs = retryAfterMs(response.headers, now);
      const stop = (reason: string) => new DjinniHtmlError(
        `Djinni HTTP 429: ${reason}`, "djinni_rate_limited", 429, { page, reason, retryAfterMs: waitMs }
      );
      // Never truncate a provider delay to fit our local wait limit or run budget.
      void response.body?.cancel().catch(() => undefined);
      if (attempt >= MAX_RETRIES) throw stop("retry_limit_reached");
      if (waitMs === null) throw stop("missing_or_invalid_retry_after");
      const retryAt = now + waitMs;
      if (params.deadline !== undefined && retryAt >= params.deadline) throw stop("retry_exceeds_deadline");
      if (waitMs > MAX_INLINE_WAIT_MS) throw stop("retry_exceeds_wait_limit");
      await sleep(waitMs);
      if (Date.now() < retryAt) throw stop("retry_delay_not_elapsed");
      if (params.deadline !== undefined && Date.now() >= params.deadline) throw stop("retry_exceeds_deadline");
      return fetchDjinniPage(params, attempt + 1);
    }

    if (!response.ok) {
      const errorText = await response.text();
      throw new DjinniHtmlError(
        `Djinni request failed with status ${response.status}`,
        response.status === 403 ? "djinni_forbidden" : "djinni_http_error",
        response.status,
        response.status >= 500 ? { page, status: response.status } : errorText.slice(0, 1000)
      );
    }

    const html = await response.text();
    const { jobs, invalidJobCount } = parseJsonLdPage(html);
    // A missing JobPosting is not reliable evidence that a promised next page is empty.
    if (!jobs.length) {
      throw new DjinniHtmlError(
        `Djinni page ${page} has no usable JobPosting data`, "djinni_html_structure_error", response.status, { page, invalidJobCount }
      );
    }

    return {
      jobs: jobs.map((job) => ({ ...job, category: keyword })),
      currentPage: page,
      ...(invalidJobCount ? { invalidJobCount } : {}),
      hasNextPage: hasNextPage(html, page),
    };
  } catch (error) {
    if (error instanceof DjinniHtmlError) {
      throw error;
    }

    if (error instanceof Error && error.name === "AbortError") {
      throw new DjinniHtmlError("Djinni request timed out", "djinni_timeout");
    }

    throw new DjinniHtmlError(
      error instanceof Error ? error.message : "Unknown Djinni error",
      "djinni_network_error"
    );
  } finally {
    clearTimeout(timeout);
  }
}

export async function searchDjinniVacancies(
  params: DjinniSearchParams
): Promise<DjinniSearchResponse | null> {
  if ((params.page ?? 1) > 1) {
    await sleep(DEFAULT_DELAY_MS);
  }

  return fetchDjinniPage(params);
}
