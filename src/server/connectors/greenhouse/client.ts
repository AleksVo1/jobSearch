import { getGreenhouseEnv } from "@/env";
import type { GreenhouseVacancyPayload } from "@/server/connectors/greenhouse/mapper";

const GREENHOUSE_BASE_URL = "https://boards-api.greenhouse.io/v1/boards";
const DEFAULT_TIMEOUT_MS = 15_000;

export interface GreenhouseBoardConfig {
  token: string;
  companyName?: string;
}

export interface GreenhouseJobsResponse {
  jobs: GreenhouseVacancyPayload[];
  totalCount: number;
}

export class GreenhouseApiError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly status?: number,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = "GreenhouseApiError";
  }
}

export function getConfiguredGreenhouseBoards(): GreenhouseBoardConfig[] {
  return getGreenhouseEnv().GREENHOUSE_BOARDS;
}

export async function searchGreenhouseVacancies(
  board: GreenhouseBoardConfig
): Promise<GreenhouseJobsResponse> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);
  const url = `${GREENHOUSE_BASE_URL}/${board.token}/jobs?content=true`;

  try {
    const response = await fetch(url, {
      method: "GET",
      signal: controller.signal,
      cache: "no-store",
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new GreenhouseApiError(
        `Greenhouse request failed with status ${response.status}`,
        "greenhouse_http_error",
        response.status,
        {
          boardToken: board.token,
          response: errorText,
        }
      );
    }

    const data = (await response.json()) as {
      jobs?: GreenhouseVacancyPayload[];
      meta?: { total?: number };
    };

    return {
      jobs: Array.isArray(data.jobs)
        ? data.jobs.map((job) => ({
            ...job,
            companyName: board.companyName ?? job.companyName ?? board.token,
          }))
        : [],
      totalCount: Number(data.meta?.total ?? 0),
    };
  } catch (error) {
    if (error instanceof GreenhouseApiError) {
      throw error;
    }

    if (error instanceof Error && error.name === "AbortError") {
      throw new GreenhouseApiError(
        "Greenhouse request timed out",
        "greenhouse_timeout",
        undefined,
        { boardToken: board.token }
      );
    }

    throw new GreenhouseApiError(
      error instanceof Error ? error.message : "Unknown Greenhouse error",
      "greenhouse_network_error",
      undefined,
      { boardToken: board.token }
    );
  } finally {
    clearTimeout(timeout);
  }
}
