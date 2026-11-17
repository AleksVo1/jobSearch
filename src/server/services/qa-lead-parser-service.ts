import { companies } from "@/lib/db/schema";
import { getDb } from "@/lib/db";
import { getQaLeadParserEnv } from "@/env";

const REQUEST_TIMEOUT_MS = 15_000;
const MAX_PAGE_TEXT_LENGTH = 24_000;
const defaultQueries = [
  "web development agency Ukraine custom websites company -clutch -goodfirms -linkedin",
  "mobile app development company Ukraine portfolio services -clutch -goodfirms",
  "CRM development company Ukraine custom software services -clutch -goodfirms",
];

const excludedHosts = new Set([
  "clutch.co", "goodfirms.co", "linkedin.com", "facebook.com", "instagram.com",
  "medium.com", "dev.to", "dou.ua", "ain.ua", "forbes.com", "wikipedia.org",
  "upwork.com", "sortlist.com", "designrush.com", "themanifest.com",
]);
const excludedPaths = /\/(?:blog|articles?|news|posts?|insights|resources|guides|reviews|rankings|top-\d+)(?:\/|$)/i;
const serviceTerms = /\b(?:web(?:site)?\s+(?:development|design)|software\s+development|mobile\s+(?:app|application)\s+development|app\s+development|crm\s+(?:development|solutions?|systems?)|custom\s+software|digital\s+product\s+development)\b|(?:розробк[а-яіїєґ]*|створенн[яа])\s+(?:сайт[а-яіїєґ]*|мобільн[а-яіїєґ\s]*застосунк[а-яіїєґ]*|додатк[а-яіїєґ]*|crm|срм|програмн[а-яіїєґ\s]*забезпеченн[яа])/i;
const agencyTerms = /\b(?:we|our|agency|studio|company|team|services|clients|portfolio|projects|contact us|about us)\b|\b(?:ми|наша|компанія|студія|послуги|портфоліо|проєкти|клієнти|контакти)\b/i;

type SearchResult = { link?: string; title?: string };
type ParsedCompany = {
  name: string | null;
  email: string | null;
  linkedinUrl: string | null;
  telegramUrl: string | null;
  description: string | null;
};

function normalizeHttpUrl(value: string | null | undefined) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    url.hash = "";
    return url.toString().replace(/\/$/, "");
  } catch {
    return null;
  }
}

function companyWebsite(value: string | null | undefined) {
  const normalized = normalizeHttpUrl(value);
  if (!normalized) return null;
  const url = new URL(normalized);
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  if ([...excludedHosts].some((excluded) => host === excluded || host.endsWith(`.${excluded}`))) return null;
  if (excludedPaths.test(url.pathname)) return null;
  return url.origin;
}

function cleanText(html: string) {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_PAGE_TEXT_LENGTH);
}

function extractHrefValues(html: string, origin: string) {
  return Array.from(html.matchAll(/href\s*=\s*["']([^"']+)["']/gi), (match) => {
    const href = match[1].trim();
    if (href.startsWith("mailto:")) return href;
    try { return new URL(href, origin).toString(); } catch { return ""; }
  }).filter(Boolean);
}

function firstEmail(value: string) {
  return value.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0]?.toLowerCase() ?? null;
}

async function fetchText(url: string) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { "user-agent": "QA-Leads-Research/1.0 (+contact via website)" },
      redirect: "follow",
    });
    if (!response.ok || !response.headers.get("content-type")?.includes("text/html")) return null;
    return await response.text();
  } finally { clearTimeout(timer); }
}

async function findCompanyWithGemini(text: string, candidates: { emails: string[]; linkedinUrls: string[]; telegramUrls: string[] }, title: string) {
  const { GEMINI_API_KEY, GEMINI_MODEL } = getQaLeadParserEnv();
  const schema = {
    type: "OBJECT",
    properties: {
      name: { type: "STRING", nullable: true },
      email: { type: "STRING", nullable: true },
      linkedinUrl: { type: "STRING", nullable: true },
      telegramUrl: { type: "STRING", nullable: true },
      description: { type: "STRING", nullable: true },
    },
  };
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(GEMINI_MODEL)}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: `Extract only company facts explicitly present below. Never infer, fabricate, or transform any contact details. For email, LinkedIn, and Telegram choose only an exact value from CANDIDATES, otherwise use null. Keep description under 280 characters.\n\nSEARCH TITLE: ${title}\nCANDIDATES: ${JSON.stringify(candidates)}\nPAGE TEXT:\n${text}` }] }],
      generationConfig: { temperature: 0.1, responseMimeType: "application/json", responseSchema: schema },
    }),
  });
  if (!response.ok) throw new Error(`Gemini request failed (${response.status}).`);
  const data = await response.json() as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
  const raw = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!raw) throw new Error("Gemini returned no structured content.");
  return JSON.parse(raw) as ParsedCompany;
}

function verifiedValue(value: string | null, values: string[]) {
  return value && values.includes(value) ? value : null;
}

async function parseSearchResult(item: SearchResult, query: string) {
  const website = companyWebsite(item.link);
  if (!website) return { reason: "not_company_site" as const };
  const html = await fetchText(website);
  if (!html) return { reason: "page_unavailable" as const };
  const text = cleanText(html);
  if (!text) return { reason: "page_empty" as const };
  if (!serviceTerms.test(text.slice(0, 12000)) || !agencyTerms.test(text.slice(0, 12000))) return { reason: "no_company_services" as const };
  const hrefs = extractHrefValues(html, website);
  const emails = Array.from(new Set([firstEmail(text), ...hrefs.filter((href) => href.startsWith("mailto:")).map((href) => firstEmail(href.slice(7)))].filter((value): value is string => Boolean(value))));
  const linkedinUrls = Array.from(new Set(hrefs.filter((href) => /^https:\/\/(www\.)?linkedin\.com\//i.test(href))));
  const telegramUrls = Array.from(new Set(hrefs.filter((href) => /^https:\/\/(t\.me|telegram\.me)\//i.test(href))));
  let extracted: ParsedCompany | null = null;
  let aiError: string | null = null;
  try { extracted = await findCompanyWithGemini(text, { emails, linkedinUrls, telegramUrls }, item.title ?? ""); }
  catch (error) { aiError = error instanceof Error ? error.message : "Gemini failed"; }
  const name = extracted?.name?.trim().slice(0, 250) || item.title?.trim().slice(0, 250) || new URL(website).hostname;
  return { lead: {
    name,
    website,
    email: extracted ? verifiedValue(extracted.email, emails) : emails[0] ?? null,
    linkedinUrl: extracted ? verifiedValue(extracted.linkedinUrl, linkedinUrls) : linkedinUrls[0] ?? null,
    telegramUrl: extracted ? verifiedValue(extracted.telegramUrl, telegramUrls) : telegramUrls[0] ?? null,
    description: extracted?.description?.trim().slice(0, 280) || null,
    sourceQuery: query,
    sourceUrl: normalizeHttpUrl(item.link) ?? website,
    extractedAt: new Date(),
  }, aiError };
}

function errorCategory(error: unknown) {
  const message = error instanceof Error ? error.message : typeof error === "string" ? error : "Unknown error";
  if (message.includes("companies") && (message.includes("does not exist") || message.includes("relation"))) return "database_migration_missing";
  if (message.includes("Gemini request failed")) return message.replace(/[^\d()A-Za-z .-]/g, "").slice(0, 80);
  if (message.includes("SerpApi request failed")) return message.slice(0, 80);
  if (message.includes("abort")) return "page_timeout";
  return "page_or_database_error";
}

export async function runQaLeadParser(input: { queries?: string[]; perQuery?: number } = {}) {
  const { SERPAPI_KEY } = getQaLeadParserEnv();
  const queries = (input.queries?.map((query) => query.trim()).filter(Boolean) ?? defaultQueries).slice(0, 8);
  const perQuery = Math.max(1, Math.min(input.perQuery ?? 25, 100));
  const seen = new Set<string>();
  const summary = { queries: queries.length, found: 0, stored: 0, rejected: 0, skipped: 0, failed: 0, aiUnavailable: 0, reasons: {} as Record<string, number> };
  const record = (reason: string) => { summary.reasons[reason] = (summary.reasons[reason] ?? 0) + 1; };
  for (const query of queries) {
    const searchUrl = new URL("https://serpapi.com/search.json");
    searchUrl.searchParams.set("engine", "google"); searchUrl.searchParams.set("q", query); searchUrl.searchParams.set("num", String(perQuery)); searchUrl.searchParams.set("api_key", SERPAPI_KEY);
    try {
      const response = await fetch(searchUrl);
      if (!response.ok) throw new Error(`SerpApi request failed (${response.status}).`);
      const payload = await response.json() as { organic_results?: SearchResult[] };
      if (!Array.isArray(payload.organic_results)) throw new Error("SerpApi returned no organic results.");
      for (const item of payload.organic_results ?? []) {
        const normalized = companyWebsite(item.link);
        if (!normalized) { summary.rejected += 1; record("not_company_site"); continue; }
        if (seen.has(normalized)) continue;
        seen.add(normalized); summary.found += 1;
        try {
          const lead = await parseSearchResult(item, query);
          if (!lead.lead) { summary.skipped += 1; record(lead.reason); continue; }
          if (lead.aiError) { summary.aiUnavailable += 1; record(errorCategory(lead.aiError)); }
          await getDb().insert(companies).values(lead.lead).onConflictDoUpdate({ target: companies.website, set: { name: lead.lead.name, email: lead.lead.email, linkedinUrl: lead.lead.linkedinUrl, telegramUrl: lead.lead.telegramUrl, description: lead.lead.description, sourceQuery: lead.lead.sourceQuery, sourceUrl: lead.lead.sourceUrl, extractedAt: lead.lead.extractedAt, updatedAt: new Date() } });
          summary.stored += 1;
        } catch (error) { summary.failed += 1; record(errorCategory(error)); }
      }
    } catch (error) { summary.failed += 1; record(errorCategory(error)); }
  }
  return summary;
}
