import type { DjinniVacancyPayload } from "@/server/connectors/djinni/mapper";

const DJINNI_BASE_URL = "https://djinni.co/jobs/";
const DEFAULT_TIMEOUT_MS = 15_000;
const DEFAULT_DELAY_MS = 800;
const MAX_RETRIES = 1;

export interface DjinniSearchParams {
  keyword?: string;
  page?: number;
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

function decodeHtml(value: string) {
  return value
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function stripHtml(value: string | undefined) {
  if (!value) {
    return undefined;
  }

  return decodeHtml(value.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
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

function parseJsonLdJobs(html: string): DjinniVacancyPayload[] {
  const matches = [
    ...html.matchAll(
      /<script type="application\/ld\+json">\s*([\s\S]*?)\s*<\/script>/gi
    ),
  ];

  const script = matches
    .map((match) => match[1]?.trim())
    .find((value) => value?.startsWith("[") || value?.startsWith("{"));

  if (!script) {
    throw new DjinniHtmlError(
      "Djinni page does not contain job structured data",
      "djinni_html_structure_error"
    );
  }

  let parsed: unknown;

  try {
    parsed = JSON.parse(script);
  } catch (error) {
    throw new DjinniHtmlError(
      "Djinni returned invalid structured data",
      "djinni_invalid_json",
      undefined,
      error instanceof Error ? error.message : String(error)
    );
  }

  const items = Array.isArray(parsed) ? parsed : [parsed];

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
          ? String(item.identifier)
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
      description: stripHtml(
        typeof item.description === "string" ? item.description : undefined
      ),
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
    html.includes(`page=${nextPage}`) ||
    html.includes(`rel="next"`) ||
    html.includes(`page=${nextPage}&amp;`)
  );
}

async function fetchDjinniPage(
  params: DjinniSearchParams,
  attempt = 0
): Promise<DjinniSearchResponse> {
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
        "User-Agent": "Mozilla/5.0 (compatible; Codex Job Search Bot/1.0)",
      },
    });

    if (response.status === 429 && attempt < MAX_RETRIES) {
      const retryAfterHeader = response.headers.get("retry-after");
      const retryAfterSeconds = Number(retryAfterHeader);
      const waitMs = Number.isFinite(retryAfterSeconds)
        ? Math.max(1, retryAfterSeconds) * 1000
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

    return {
      jobs: parseJsonLdJobs(html),
      currentPage: page,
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
): Promise<DjinniSearchResponse> {
  if ((params.page ?? 1) > 1) {
    await sleep(DEFAULT_DELAY_MS);
  }

  return fetchDjinniPage(params);
}
