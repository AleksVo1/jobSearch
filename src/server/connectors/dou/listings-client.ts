import { vacancyDescriptionToText } from "@/lib/vacancy-description";

import { canonicalDouVacancyUrl, DouApiError } from "./client";
import type { DouVacancyPayload } from "./mapper";

const DOU_VACANCIES_URL = "https://jobs.dou.ua/vacancies/";
const DOU_XHR_LOAD_URL = "https://jobs.dou.ua/vacancies/xhr-load/";
const REQUEST_TIMEOUT_MS = 6_000;
const LISTINGS_BUDGET_MS = 24_000;
const MAX_LISTING_PAGES = 12;
const MAX_DETAILS_PER_RUN = 80;
const DETAIL_CONCURRENCY = 6;
const months = ["січня", "лютого", "березня", "квітня", "травня", "червня", "липня", "серпня", "вересня", "жовтня", "листопада", "грудня"];
function text(html: string) {
  return html.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();
}
export function douDate(html: string, now = new Date()) {
  const normalized = text(html).toLowerCase();
  if (normalized.includes("сьогодні") || normalized.includes("today")) {
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString();
  }
  if (normalized.includes("вчора") || normalized.includes("yesterday")) {
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 1)).toISOString();
  }
  const match = normalized.match(/(\d{1,2})\s+(\S+)(?:\s+(20\d{2}))?/);
  if (!match || !months.includes(match[2])) return undefined;
  const month = months.indexOf(match[2]);
  let year = match[3] ? Number(match[3]) : now.getUTCFullYear();
  if (!match[3] && month > now.getUTCMonth()) year--;
  return new Date(Date.UTC(year, month, Number(match[1]))).toISOString();
}
export function parseDouListings(html: string, category?: string): DouVacancyPayload[] {
  return [...html.matchAll(/<li\b[^>]*class="l-vacancy[^\"]*"[^>]*>([\s\S]*?)<\/li>/g)].flatMap(([, block]) => {
    const link = block.match(/<a\b[^>]*class="vt"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/);
    if (!link) return [];
    const url = canonicalDouVacancyUrl(link[1]);
    if (!url) return [];
    return [{ guid: url, link: url, title: text(link[2]),
      company: text(block.match(/<a\b[^>]*class="company"[^>]*>([\s\S]*?)<\/a>/)?.[1] ?? ""),
      location: text(block.match(/<span\b[^>]*class="cities[^\"]*"[^>]*>([\s\S]*?)<\/span>/)?.[1] ?? ""),
      pubDate: douDate(block.match(/<div class="date">([\s\S]*?)<\/div>/)?.[1] ?? ""),
      ...(category ? { category } : {}),
    }];
  });
}
async function request(url: string, deadline: number, init?: RequestInit) {
  const remainingMs = deadline - Date.now();
  if (remainingMs <= 0) throw new DouApiError("DOU sync time budget exhausted", "dou_timeout");
  try {
    const response = await fetch(url, {
      ...init,
      headers: {
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        "Accept-Language": "uk-UA,uk;q=0.9,en;q=0.8",
        ...(init?.headers ?? {}),
      },
      cache: "no-store",
      signal: AbortSignal.timeout(Math.min(REQUEST_TIMEOUT_MS, remainingMs)),
    });
    if (!response.ok) throw new DouApiError(`DOU request failed with status ${response.status}`, "dou_http_error", response.status);
    return response;
  } catch (error) {
    if (error instanceof DouApiError) throw error;
    if (error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError")) {
      throw new DouApiError("DOU request timed out", "dou_timeout");
    }
    throw new DouApiError(error instanceof Error ? error.message : "DOU request failed", "dou_network_error");
  }
}
export async function searchDouListings(
  knownUrls: ReadonlySet<string>,
  feed: readonly DouVacancyPayload[],
  deadline: number,
  category = "QA",
) {
  const query = new URLSearchParams({ category }).toString();
  const listUrl = `${DOU_VACANCIES_URL}?${query}`;
  const xhrUrl = `${DOU_XHR_LOAD_URL}?${query}`;
  const listingDeadline = Math.min(deadline, Date.now() + LISTINGS_BUDGET_MS);
  const response = await request(listUrl, listingDeadline);
  const initial = await response.text();
  const token = initial.match(/window.CSRF_TOKEN\s*=\s*"([^"]+)"/)?.[1];
  const cookie = response.headers.getSetCookie().map(value => value.split(";")[0]).join("; ");
  let jobs = parseDouListings(initial, category);
  if (!jobs.length) throw new DouApiError("DOU listing structure changed", "dou_structure_error");
  const firstPage = new Set(jobs.map((job) => job.link));
  let count = jobs.length;
  let paginationError: string | undefined;
  let hasMore = initial.includes('class="more-btn"');
  let pages = 1;
  while (hasMore && pages < MAX_LISTING_PAGES) {
    try {
      if (!token) throw new DouApiError("DOU pagination token missing", "dou_structure_error");
      const next = await request(xhrUrl, listingDeadline, {
        method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", "X-Requested-With": "XMLHttpRequest", Cookie: cookie, Referer: listUrl },
        body: new URLSearchParams({ csrfmiddlewaretoken: token, count: String(count) }),
      });
      const data = await next.json() as { html?: string; num?: number; last?: boolean; error?: unknown };
      if (data.error || typeof data.html !== "string" || typeof data.num !== "number") throw new DouApiError("Invalid DOU pagination response", "dou_structure_error");
      const batch = parseDouListings(data.html, category);
      if (!batch.length && !data.last) throw new DouApiError("DOU pagination returned no vacancies", "dou_structure_error");
      jobs = jobs.concat(batch);
      count += data.num;
      hasMore = !data.last;
      pages++;
    } catch (error) {
      paginationError = error instanceof Error ? error.message : "DOU pagination failed";
      break;
    }
  }
  const feedByUrl = new Map(feed.map((job) => [job.link, job]));
  jobs = [...new Map(jobs.map((job) => [job.link, job])).values()];
  const complete = new Map(feedByUrl);
  const pending: DouVacancyPayload[] = [];
  let unchangedCount = 0;
  for (const job of jobs) {
    const recent = feedByUrl.get(job.link);
    if (recent) {
      complete.set(job.link, { ...job, description: recent.description, pubDate: recent.pubDate ?? job.pubDate });
    } else if (!knownUrls.has(job.link!) || (!feed.length && firstPage.has(job.link))) {
      pending.push(job);
    } else {
      unchangedCount++;
    }
  }

  const errors: string[] = [];
  const batch = pending.slice(0, MAX_DETAILS_PER_RUN);
  let processed = 0;
  while (processed < batch.length && Date.now() < deadline) {
    const results = await Promise.all(batch.slice(processed, processed + DETAIL_CONCURRENCY).map(async (job) => {
      try {
        const html = await (await request(job.link!, deadline)).text();
        const description = parseDouDescription(html);
        if (!description) throw new Error("Full vacancy description missing");
        const date = html.match(/<div class="date">([\s\S]*?)<\/div>/)?.[1];
        return { ...job, description, pubDate: douDate(date ?? "") ?? job.pubDate };
      } catch {
        errors.push(job.link!);
        return null;
      }
    }));
    processed += results.length;
    for (const job of results) {
      if (job) complete.set(job.link, job);
    }
  }
  const deferred = pending.length - processed;
  return {
    jobs: [...complete.values()],
    discoveredCount: new Set([...complete.keys(), ...jobs.map((job) => job.link)]).size,
    unchangedCount,
    hasMore: hasMore || deferred > 0,
    deferred,
    pages,
    errors,
    paginationError,
  };
}

export function parseDouDescription(html: string) {
  const section = /<div\b[^>]*class="[^"]*\bvacancy-section\b[^"]*"[^>]*>/i.exec(html);
  if (!section) return "";
  const start = section.index + section[0].length;
  const tags = /<\/?div\b[^>]*>/gi;
  tags.lastIndex = start;
  let depth = 1;
  for (let tag = tags.exec(html); tag; tag = tags.exec(html)) {
    depth += tag[0].startsWith("</") ? -1 : 1;
    if (depth === 0) return vacancyDescriptionToText(html.slice(start, tag.index));
  }
  return "";
}
