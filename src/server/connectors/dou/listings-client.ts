import { vacancyDescriptionToText } from "@/lib/vacancy-description";

import { DouApiError } from "./client";
import type { DouVacancyPayload } from "./mapper";

const listUrl = "https://jobs.dou.ua/vacancies/?category=QA";
const REQUEST_TIMEOUT_MS = 12_000;
const SYNC_TIME_BUDGET_MS = 90_000;
const MAX_LISTING_PAGES = 4;
const months = ["січня", "лютого", "березня", "квітня", "травня", "червня", "липня", "серпня", "вересня", "жовтня", "листопада", "грудня"];
function text(html: string) {
  return html.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();
}
export function douDate(html: string, now = new Date()) {
  const match = text(html).match(/(\d{1,2})\s+(\S+)(?:\s+(20\d{2}))?/);
  if (!match || !months.includes(match[2])) return undefined;
  const month = months.indexOf(match[2]);
  let year = match[3] ? Number(match[3]) : now.getUTCFullYear();
  if (!match[3] && month > now.getUTCMonth()) year--;
  return new Date(Date.UTC(year, month, Number(match[1]))).toISOString();
}
export function parseDouListings(html: string): DouVacancyPayload[] {
  return [...html.matchAll(/<li\b[^>]*class="l-vacancy[^\"]*"[^>]*>([\s\S]*?)<\/li>/g)].flatMap(([, block]) => {
    const link = block.match(/<a\b[^>]*class="vt"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/);
    if (!link) return [];
    const url = new URL(link[1]);
    url.search = "";
    return [{ guid: url.href, link: url.href, title: text(link[2]),
      company: text(block.match(/<a\b[^>]*class="company"[^>]*>([\s\S]*?)<\/a>/)?.[1] ?? ""),
      location: text(block.match(/<span\b[^>]*class="cities[^\"]*"[^>]*>([\s\S]*?)<\/span>/)?.[1] ?? ""),
      pubDate: douDate(block.match(/<div class="date">([\s\S]*?)<\/div>/)?.[1] ?? ""),
    }];
  });
}
async function request(url: string, deadline: number, init?: RequestInit) {
  const remainingMs = deadline - Date.now();
  if (remainingMs <= 0) throw new DouApiError("DOU sync time budget exhausted", "dou_timeout");
  try {
    const response = await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(Math.min(REQUEST_TIMEOUT_MS, remainingMs)) });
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
export async function searchDouListings() {
  const deadline = Date.now() + SYNC_TIME_BUDGET_MS;
  const response = await request(listUrl, deadline);
  const initial = await response.text();
  const token = initial.match(/window.CSRF_TOKEN\s*=\s*"([^"]+)"/)?.[1];
  const cookie = response.headers.getSetCookie().map(value => value.split(";")[0]).join("; ");
  let jobs = parseDouListings(initial);
  if (!jobs.length) throw new DouApiError("DOU listing structure changed", "dou_structure_error");
  let count = jobs.length;
  let hasMore = initial.includes('class="more-btn"');
  let pages = 1;
  while (hasMore && pages < MAX_LISTING_PAGES) {
    if (!token) throw new DouApiError("DOU pagination token missing", "dou_structure_error");
    try {
      const next = await request("https://jobs.dou.ua/vacancies/xhr-load/?category=QA", deadline, {
        method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", Cookie: cookie, Referer: listUrl },
        body: new URLSearchParams({ csrfmiddlewaretoken: token, count: String(count) }),
      });
      const data = await next.json() as { html?: string; num?: number; last?: boolean; error?: unknown };
      if (data.error || typeof data.html !== "string" || typeof data.num !== "number") throw new DouApiError("Invalid DOU pagination response", "dou_structure_error");
      const batch = parseDouListings(data.html);
      if (!batch.length && !data.last) throw new DouApiError("DOU pagination returned no vacancies", "dou_structure_error");
      jobs = jobs.concat(batch);
      count += data.num;
      hasMore = !data.last;
      pages++;
    } catch (error) {
      if (error instanceof DouApiError && (error.code === "dou_timeout" || error.code === "dou_network_error")) break;
      throw error;
    }
  }
  jobs = [...new Map(jobs.map(job => [job.link, job])).values()];
  // Full descriptions are needed for matching and vacancy-specific cover letters.
  const errors: string[] = [];
  const complete: DouVacancyPayload[] = [];
  for (let offset = 0; offset < jobs.length; offset += 4) {
    if (Date.now() >= deadline) break;
    await Promise.all(jobs.slice(offset, offset + 4).map(async job => {
      try {
        const html = await (await request(job.link!, deadline)).text();
        const description = html.match(/<div class="b-typo vacancy-section">([\s\S]*?)<\/div>/)?.[1];
        if (!description) throw new Error("Full vacancy description missing");
        const date = html.match(/<div class="date">([\s\S]*?)<\/div>/)?.[1];
        complete.push({ ...job, description: vacancyDescriptionToText(description), pubDate: douDate(date ?? "") ?? job.pubDate });
      } catch {
        errors.push(job.link!);
      }
    }));
  }
  if (!complete.length) throw new DouApiError("Could not load DOU vacancy descriptions", "dou_detail_error");
  return { jobs: complete, hasMore: hasMore || Date.now() >= deadline, pages, errors };
}
