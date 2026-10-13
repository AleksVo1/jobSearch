import type { DouVacancyPayload } from "@/server/connectors/dou/mapper";

const DOU_QA_RSS_URL = "https://jobs.dou.ua/vacancies/feeds/?category=QA";
const DEFAULT_TIMEOUT_MS = 15_000;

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
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function extractTagValue(block: string, tagName: string) {
  const match = block.match(new RegExp(`<${tagName}>([\\s\\S]*?)</${tagName}>`, "i"));
  return match ? decodeXmlEntities(match[1].trim()) : undefined;
}

function parseDouRss(xml: string): DouVacancyPayload[] {
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)];

  return items.map((match) => {
    const item = match[1];

    return {
      title: extractTagValue(item, "title"),
      link: extractTagValue(item, "link"),
      description: extractTagValue(item, "description"),
      pubDate: extractTagValue(item, "pubDate"),
      guid: extractTagValue(item, "guid"),
    };
  });
}

export { searchDouListings as searchDouVacancies } from "./listings-client";

export async function searchDouRssVacancies(): Promise<DouFeedResponse> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

  try {
    const response = await fetch(DOU_QA_RSS_URL, {
      method: "GET",
      signal: controller.signal,
      cache: "no-store",
      headers: {
        Accept: "application/rss+xml, application/xml, text/xml",
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new DouApiError(
        `DOU request failed with status ${response.status}`,
        "dou_http_error",
        response.status,
        errorText
      );
    }

    const xml = await response.text();

    return {
      jobs: parseDouRss(xml),
    };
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
