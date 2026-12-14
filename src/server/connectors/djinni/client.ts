import { vacancyDescriptionToText } from "@/lib/vacancy-description";
import type { DjinniVacancyPayload } from "@/server/connectors/djinni/mapper";

const DJINNI_BASE_URL = "https://djinni.co/jobs/";
const DEFAULT_TIMEOUT_MS = 15_000;
const DEFAULT_DELAY_MS = 800;
const MAX_RETRIES = 1;

export interface DjinniSearchParams {
  keyword?: string;
  page?: number;
  deadline?: number;
}

export interface DjinniSearchResponse {
  jobs: DjinniVacancyPayload[];
  currentPage: number;
  hasNextPage: boolean;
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

export function parseJsonLdJobs(html: string): DjinniVacancyPayload[] {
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
  if (!items.length) return [];

  return items
    .filter(
      (item): item is Record<string, unknown> =>
        Boolean(item) &&
        typeof item === "object" &&
        item["@type"] === "JobPosting"
    )
    .map((item) => ({
      id:
        item.identifier != null
          ? (typeof item.identifier === "object"
            ? String((item.identifier as { value?: unknown }).value ?? item.url ?? "")
            : String(item.identifier))
          : typeof item.url === "string"
            ? item.url
            : undefined,
      title: typeof item.title === "string" ? item.title : undefined,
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
      url: typeof item.url === "string" ? item.url : undefined,
      postedAt:
        typeof item.datePosted === "string" ? item.datePosted : undefined,
      technologies: [],
    }));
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

    if (response.status === 429 && attempt < MAX_RETRIES) {
      const retryAfterHeader = response.headers.get("retry-after");
      const retryAfterSeconds = Number(retryAfterHeader);
      const waitMs = Number.isFinite(retryAfterSeconds)
        ? Math.min(10, Math.max(1, retryAfterSeconds)) * 1000
        : 5_000;
      await sleep(waitMs);
      return fetchDjinniPage(params, attempt + 1);
    }

    if (!response.ok) {
      const errorText = await response.text();
      throw new DjinniHtmlError(
        `Djinni request failed with status ${response.status}`,
        response.status === 403
          ? "djinni_forbidden"
          : response.status === 429
            ? "djinni_rate_limited"
            : "djinni_http_error",
        response.status,
        errorText.slice(0, 1000)
      );
    }

    const html = await response.text();
    const jobs = parseJsonLdJobs(html);
    if (!jobs.length && page === 1) {
      throw new DjinniHtmlError("Djinni page does not contain job structured data", "djinni_html_structure_error");
    }

    return {
      jobs,
      currentPage: page,
      hasNextPage: jobs.length > 0 && hasNextPage(html, page),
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
