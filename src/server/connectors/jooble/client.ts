import type { JoobleVacancyPayload } from "@/server/connectors/jooble/mapper";

const JOOBLE_BASE_URL = "https://ua.jooble.org/api";
const DEFAULT_TIMEOUT_MS = 15_000;

export interface JoobleSearchParams {
  keywords: string;
  location: string;
  page?: number;
  resultOnPage?: number;
}

export interface JoobleSearchResponse {
  totalCount: number;
  jobs: JoobleVacancyPayload[];
}

export class JoobleApiError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly status?: number,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = "JoobleApiError";
  }
}

export async function searchJoobleVacancies(
  params: JoobleSearchParams
): Promise<JoobleSearchResponse> {
  const apiKey = process.env.JOOBLE_API_KEY?.trim();
  if (!apiKey) {
    throw new JoobleApiError(
      "JOOBLE_API_KEY is missing",
      "jooble_api_key_missing"
    );
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

  try {
    const response = await fetch(`${JOOBLE_BASE_URL}/${apiKey}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        keywords: params.keywords,
        location: params.location,
        page: params.page ?? 1,
        ResultOnPage: params.resultOnPage ?? 20,
      }),
      signal: controller.signal,
      cache: "no-store",
    });

    const body = await response.text();
    const contentType = response.headers.get("content-type") ?? "";
    const cloudflare = response.headers.get("cf-mitigated") === "challenge" ||
      (contentType.includes("text/html") && /just a moment|cf-chl-|challenge-platform/i.test(body));
    const details = {
      status: response.status,
      contentType,
      rayId: response.headers.get("cf-ray"),
      endpoint: "https://ua.jooble.org/api/[redacted]",
    };
    if (cloudflare) {
      throw new JoobleApiError(
        `Jooble official API is blocked by Cloudflare (HTTP ${response.status}). Contact Jooble support with the request Ray ID: ${details.rayId ?? "unavailable"}.`,
        "jooble_api_cloudflare_blocked", response.status >= 400 ? response.status : 502, details
      );
    }
    if (!response.ok) {
      let explanation = "";
      try {
        const error = JSON.parse(body) as { message?: unknown; error?: unknown };
        const value = error.message ?? error.error;
        if (typeof value === "string") explanation = value.split(apiKey).join("[redacted]").slice(0, 300);
      } catch { /* Do not expose HTML or a URL containing the API key. */ }
      throw new JoobleApiError(
        `Jooble official API returned HTTP ${response.status}${explanation ? `: ${explanation}` : ". Check API access, key validity and quota with Jooble."}`,
        "jooble_http_error", response.status, details
      );
    }
    let data: Partial<JoobleSearchResponse> | null;
    try { data = JSON.parse(body); } catch {
      throw new JoobleApiError("Jooble API returned invalid JSON", "jooble_invalid_response", 502, details);
    }
    if (!data || data.totalCount == null || !Array.isArray(data.jobs) || !Number.isFinite(Number(data.totalCount)) || Number(data.totalCount) < 0) {
      throw new JoobleApiError("Jooble API response is missing valid jobs or totalCount", "jooble_invalid_response", 502, details);
    }
    return { totalCount: Number(data.totalCount), jobs: data.jobs };

  } catch (error) {
    if (error instanceof JoobleApiError) {
      throw error;
    }

    if (error instanceof Error && error.name === "AbortError") {
      throw new JoobleApiError("Jooble request timed out", "jooble_timeout");
    }

    throw new JoobleApiError(
      "Could not reach the Jooble official API. Check network access and try again.",
      "jooble_network_error"
    );
  } finally {
    clearTimeout(timeout);
  }
}
