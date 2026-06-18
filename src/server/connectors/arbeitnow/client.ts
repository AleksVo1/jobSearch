import type { ArbeitnowVacancyPayload } from "@/server/connectors/arbeitnow/mapper";

const ARBEITNOW_BASE_URL = "https://www.arbeitnow.com/api/job-board-api";
const DEFAULT_TIMEOUT_MS = 15_000;

interface ArbeitnowApiLinks {
  next?: string | null;
}

interface ArbeitnowApiMeta {
  current_page?: number;
  per_page?: number;
}

export interface ArbeitnowSearchParams {
  search?: string;
  page?: number;
}

export interface ArbeitnowSearchResponse {
  jobs: ArbeitnowVacancyPayload[];
  currentPage: number;
  perPage: number;
  hasNextPage: boolean;
}

export class ArbeitnowApiError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly status?: number,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = "ArbeitnowApiError";
  }
}

export async function searchArbeitnowVacancies(
  params: ArbeitnowSearchParams
): Promise<ArbeitnowSearchResponse> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);
  const searchParams = new URLSearchParams({
    page: String(params.page ?? 1),
  });

  if (params.search?.trim()) {
    searchParams.set("search", params.search.trim());
  }

  try {
    const response = await fetch(`${ARBEITNOW_BASE_URL}?${searchParams}`, {
      method: "GET",
      signal: controller.signal,
      cache: "no-store",
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new ArbeitnowApiError(
        `Arbeitnow request failed with status ${response.status}`,
        "arbeitnow_http_error",
        response.status,
        errorText
      );
    }

    const data = (await response.json()) as {
      data?: ArbeitnowVacancyPayload[];
      links?: ArbeitnowApiLinks;
      meta?: ArbeitnowApiMeta;
    };

    return {
      jobs: Array.isArray(data.data) ? data.data : [],
      currentPage: Number(data.meta?.current_page ?? params.page ?? 1),
      perPage: Number(data.meta?.per_page ?? 100),
      hasNextPage: Boolean(data.links?.next),
    };
  } catch (error) {
    if (error instanceof ArbeitnowApiError) {
      throw error;
    }

    if (error instanceof Error && error.name === "AbortError") {
      throw new ArbeitnowApiError(
        "Arbeitnow request timed out",
        "arbeitnow_timeout"
      );
    }

    throw new ArbeitnowApiError(
      error instanceof Error ? error.message : "Unknown Arbeitnow error",
      "arbeitnow_network_error"
    );
  } finally {
    clearTimeout(timeout);
  }
}
