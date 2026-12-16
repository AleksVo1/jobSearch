import { vacancyDescriptionToText } from "@/lib/vacancy-description";

import type { DouVacancyPayload } from "@/server/connectors/dou/mapper";

const DOU_RSS_BASE_URL = "https://jobs.dou.ua/vacancies/feeds/";
const DEFAULT_TIMEOUT_MS = 6_000;

export interface DouFeedResponse {
  jobs: DouVacancyPayload[];
}

export class DouApiError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly status?: number,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = "DouApiError";
  }
}

function decodeXmlEntities(value: string) {
  let decoded = value;
  for (let i = 0; i < 2; i++) {
    decoded = decoded
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&apos;/g, "'")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&");
  }
  return decoded;
}

function extractTagValue(block: string, tagName: string) {
  const match = block.match(new RegExp(`<${tagName}>([\\s\\S]*?)</${tagName}>`, "i"));
  const value = match?.[1].trim();
  if (value?.startsWith("<![CDATA[") && value.endsWith("]]>")) return decodeXmlEntities(value.slice(9, -3));
  return value ? decodeXmlEntities(value) : undefined;
}

export function parseDouRss(xml: string, category?: string): DouVacancyPayload[] {
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)];

  return items.map((match) => {
    const item = match[1];

    const link = canonicalDouVacancyUrl(extractTagValue(item, "link"));
    const description = vacancyDescriptionToText(extractTagValue(item, "description") ?? "");

    return {
      title: extractTagValue(item, "title"),
      link,
      description,
      pubDate: extractTagValue(item, "pubDate"),
      guid: link,
      ...(category ? { category } : {}),
    };
  }).filter((job) => job.link && job.title && job.description);
}

export function canonicalDouVacancyUrl(value: string | undefined) {
  try {
    const url = new URL(value ?? "");
    if (url.protocol !== "https:" || url.hostname !== "jobs.dou.ua" || !/\/vacancies\/\d+\/?$/.test(url.pathname)) return undefined;
    url.search = "";
    url.hash = "";
    url.pathname = url.pathname.replace(/\/?$/, "/");
    return url.href;
  } catch {
    return undefined;
  }
}

export async function searchDouRssVacancies(category = "QA"): Promise<DouFeedResponse> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);
  const feedUrl = `${DOU_RSS_BASE_URL}?${new URLSearchParams({ category }).toString()}`;

  try {
    const response = await fetch(feedUrl, {
      method: "GET",
      signal: controller.signal,
      cache: "no-store",
      headers: {
        Accept: "application/rss+xml, application/xml, text/xml",
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      },
    });

    if (!response.ok) {
      throw new DouApiError(
        `DOU request failed with status ${response.status}`,
        "dou_http_error",
        response.status
      );
    }

    const xml = await response.text();

    const jobs = parseDouRss(xml, category);
    if (!jobs.length) throw new DouApiError("DOU RSS response contains no valid vacancies", "dou_rss_structure_error");
    return { jobs };
  } catch (error) {
    if (error instanceof DouApiError) {
      throw error;
    }

    if (error instanceof Error && error.name === "AbortError") {
      throw new DouApiError("DOU request timed out", "dou_timeout");
    }

    throw new DouApiError(
      error instanceof Error ? error.message : "Unknown DOU error",
      "dou_network_error"
    );
  } finally {
    clearTimeout(timeout);
  }
}
