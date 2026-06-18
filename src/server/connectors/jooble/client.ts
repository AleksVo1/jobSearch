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

    if (!response.ok) {
      const errorText = await response.text();
      throw new JoobleApiError(
        `Jooble request failed with status ${response.status}`,
        "jooble_http_error",
        response.status,
        errorText
      );
    }

    const data = (await response.json()) as Partial<JoobleSearchResponse>;

    return {
      totalCount: Number(data.totalCount ?? 0),
      jobs: Array.isArray(data.jobs) ? data.jobs : [],
    };
  } catch (error) {
    if (error instanceof JoobleApiError) {
      throw error;
    }

    if (error instanceof Error && error.name === "AbortError") {
      throw new JoobleApiError("Jooble request timed out", "jooble_timeout");
    }

    throw new JoobleApiError(
      error instanceof Error ? error.message : "Unknown Jooble error",
      "jooble_network_error"
    );
  } finally {
    clearTimeout(timeout);
  }
}
