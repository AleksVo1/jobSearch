import { z } from "zod";

import { vacancyDescriptionToText } from "@/lib/vacancy-description";

const apiBase = "https://api.rabota.ua/vacancy";
const pageSize = 20;
const pageLimit = 8;
const detailLimit = 48;
const detailConcurrency = 3;
const timeoutMs = 6_000;
const syncBudgetMs = 45_000;

const listingSchema = z.object({ id: z.number().int().positive() });
const searchListingSchema = listingSchema.extend({ date: z.string().nullish() });
const searchSchema = z.object({
  documents: z.array(z.unknown()),
  total: z.number().int().nonnegative(),
  errorMessage: z.string().nullish(),
});
const detailStatusSchema = listingSchema.extend({ isActive: z.boolean() });
const detailSchema = listingSchema.extend({
  name: z.string().trim().min(1),
  notebookId: z.number().int().positive(),
  companyName: z.string().trim().min(1),
  cityName: z.string().nullish(),
  date: z.string().nullish(),
  description: z.string().min(1),
  salary: z.number().nullish(),
  salaryFrom: z.number().nullish(),
  salaryTo: z.number().nullish(),
});

export type RobotaVacancy = z.infer<typeof detailSchema>;

export class RobotaError extends Error {
  constructor(message: string, readonly code: string, readonly retryable = false) {
    super(message);
    this.name = "RobotaError";
  }
}

async function request(path: string, deadline: number): Promise<unknown> {
  const remaining = deadline - Date.now();
  if (remaining <= 0) throw new RobotaError("robota.ua request budget exhausted", "robota_timeout", true);
  try {
    const response = await fetch(`${apiBase}${path}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(Math.min(timeoutMs, remaining)),
      headers: { Accept: "application/json", "Accept-Language": "uk-UA,uk;q=0.9" },
    });
    if (!response.ok) {
      throw new RobotaError(`robota.ua returned HTTP ${response.status}`,
        response.status === 429 ? "robota_rate_limited" : "robota_http_error",
        response.status === 429 || response.status >= 500);
    }
    return await response.json();
  } catch (error) {
    if (error instanceof RobotaError) throw error;
    if (error instanceof SyntaxError) throw new RobotaError("robota.ua returned invalid JSON", "robota_invalid_json");
    if (error instanceof Error && ["AbortError", "TimeoutError"].includes(error.name)) {
      throw new RobotaError("robota.ua request timed out", "robota_timeout", true);
    }
    throw new RobotaError("Could not reach robota.ua", "robota_network_error", true);
  }
}

function normalizeError(error: unknown) {
  return error instanceof RobotaError ? error : new RobotaError("Unexpected robota.ua sync error", "robota_unexpected_error");
}

export async function searchRobotaVacancies(
  knownDates: ReadonlyMap<number, string> = new Map(),
  keyword = "QA Engineer"
) {
  const deadline = Date.now() + syncBudgetMs;
  const listings = new Map<number, string | null>();
  const errors: Array<{ id?: number; error: RobotaError }> = [];
  let pages = 0;
  let hasMore = false;
  for (let page = 0; page < pageLimit; page++) {
    try {
      const params = new URLSearchParams({ keyWords: keyword, count: String(pageSize), page: String(page) });
      const parsed = searchSchema.safeParse(await request(`/search?${params}`, deadline));
      if (!parsed.success || parsed.data.errorMessage || (!parsed.data.documents.length && page * pageSize < parsed.data.total)) {
        throw new RobotaError("Invalid robota.ua search response", "robota_search_structure");
      }
      pages++;
      for (const document of parsed.data.documents) {
        const listing = searchListingSchema.safeParse(document);
        if (listing.success) listings.set(listing.data.id, listing.data.date ?? null);
        else errors.push({ error: new RobotaError("Invalid id in robota.ua search", "robota_listing_structure") });
      }
      hasMore = page * pageSize + parsed.data.documents.length < parsed.data.total;
      if (!hasMore) break;
    } catch (error) {
      if (pages === 0) throw error;
      errors.push({ error: normalizeError(error) });
      break;
    }
  }

  const jobs: RobotaVacancy[] = [];
  const pending = [...listings].filter(([id, date]) => !date || knownDates.get(id) !== date);
  const candidates = pending.slice(0, detailLimit).map(([id]) => id);
  let processed = 0;
  while (processed < candidates.length && Date.now() < deadline
    && !errors.some(({ error }) => error.code === "robota_rate_limited")) {
    const batch = candidates.slice(processed, processed + detailConcurrency);
    const results = await Promise.allSettled(batch.map(async (id) => {
      const data = await request(`?id=${id}`, deadline);
      const status = detailStatusSchema.safeParse(data);
      if (!status.success || status.data.id !== id) {
        throw new RobotaError("Invalid robota.ua vacancy status", "robota_detail_structure");
      }
      if (!status.data.isActive) return null;
      const parsed = detailSchema.safeParse(data);
      if (!parsed.success) throw new RobotaError("Invalid robota.ua vacancy detail", "robota_detail_structure");
      const description = vacancyDescriptionToText(parsed.data.description);
      if (!description) throw new RobotaError("robota.ua vacancy description is empty", "robota_detail_structure");
      return { ...parsed.data, description };
    }));
    results.forEach((result, index) => {
      if (result.status === "rejected") errors.push({ id: batch[index], error: normalizeError(result.reason) });
      else if (result.value) jobs.push(result.value);
    });
    processed += batch.length;
  }

  const deferred = pending.length - processed;
  const unchangedCount = listings.size - pending.length;
  if (!jobs.length && !unchangedCount && (errors.length || deferred)) {
    throw errors[0]?.error ?? new RobotaError("robota.ua request budget exhausted", "robota_timeout", true);
  }
  return { jobs, errors, pages, hasMore, deferred, unchangedCount, fetchedCount: listings.size };
}
