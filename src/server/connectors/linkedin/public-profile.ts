import { normalizeLinkedInUrl, type LinkedInProfileImport } from "@/features/hr-agent/linkedin";

const cache = new Map<string, { expiresAt: number; value: LinkedInProfileImport }>();
const inFlight = new Map<string, Promise<LinkedInProfileImport>>();
const MAX_HTML_BYTES = 1_500_000;

function decode(value: string) {
  return value.replace(/&(?:amp|quot|apos|lt|gt|nbsp);|&#(?:x[\da-f]+|\d+);/gi, entity => {
    const named: Record<string, string> = { "&amp;": "&", "&quot;": '"', "&apos;": "'", "&lt;": "<", "&gt;": ">", "&nbsp;": " " };
    if (named[entity.toLowerCase()]) return named[entity.toLowerCase()];
    const code = entity.toLowerCase().startsWith("&#x") ? parseInt(entity.slice(3, -1), 16) : parseInt(entity.slice(2, -1), 10);
    return Number.isInteger(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
  });
}
function clean(value: unknown): string {
  if (typeof value !== "string") return "";
  return decode(value.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "").replace(/<[^>]*>/g, " ")).replace(/[ \t]+/g, " ").trim().slice(0, 12000);
}
function attributes(tag: string) {
  return Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map(match => [match[1].toLowerCase(), decode(match[2] ?? match[3])]));
}
function people(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) return value.flatMap(people);
  if (!value || typeof value !== "object") return [];
  const record = value as Record<string, unknown>;
  const type = Array.isArray(record["@type"]) ? record["@type"] : [record["@type"]];
  return type.includes("Person") ? [record] : [...people(record["@graph"]), ...people(record.mainEntity)];
}
function section(html: string, name: "summary" | "experience" | "skills") {
  const stack: Array<{ start: number; target: boolean }> = [];
  for (const match of html.matchAll(/<(\/?)section\b([^>]*)>/gi)) {
    if (match[1]) {
      const opening = stack.pop();
      if (opening?.target) return clean(html.slice(opening.start, match.index));
    } else {
      if (stack.length >= 100) return "";
      const attr = attributes(match[2]);
      const target = [attr.id, attr["data-section"], attr.class].some(value => value && new RegExp(`(?:^|[ _-])${name}(?:$|[ _-])`, "i").test(value));
      stack.push({ start: match.index + match[0].length, target });
    }
  }
  return "";
}

export function parseLinkedInPublicProfile(html: string, requestedUrl: string): Pick<LinkedInProfileImport, "text" | "fields" | "status"> | null {
  const meta: Record<string, string> = {};
  for (const match of html.matchAll(/<meta\b[^>]{0,6000}>/gi)) {
    const attr = attributes(match[0]);
    if (attr.property || attr.name) meta[attr.property || attr.name] = attr.content || "";
  }
  const identity = meta["og:url"];
  if (identity && normalizeLinkedInUrl(identity) !== requestedUrl) return null;
  const candidates: Record<string, unknown>[] = [];
  for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (attributes(match[1]).type !== "application/ld+json") continue;
    try { candidates.push(...people(JSON.parse(match[2]))); } catch { /* Ignore a malformed metadata block. */ }
  }
  const person = candidates.find(item => typeof item.url === "string" && normalizeLinkedInUrl(item.url) === requestedUrl)
    ?? (candidates.length === 1 && !candidates[0].url ? candidates[0] : undefined);
  if (!person && candidates.length) return null;
  const title = clean(meta["og:title"] || "").replace(/\s*[|–-]\s*LinkedIn\s*$/i, "");
  const generic = /^(linkedin|sign in|join|log in)|sign up|join linkedin|вхід|зареєстру/i.test(title);
  const name = clean(person?.name);
  const headline = clean(person?.jobTitle) || (!generic && identity ? title : "");
  const about = section(html, "summary") || clean(person?.description);
  const experience = section(html, "experience");
  const skills = section(html, "skills");
  const description = !about && identity ? clean(meta["og:description"] || meta.description) : "";
  const fields = [name && "name", headline && "headline", about && "about", experience && "experience", skills && "skills", description && "description"].filter(Boolean) as string[];
  if (!headline && !about && !experience) return null;
  const text = [name, headline && `Headline\n${headline}`, about && `About\n${about}`, experience && `Experience\n${experience}`, skills && `Skills\n${skills}`, description && `Public profile description\n${description}`].filter(Boolean).join("\n\n").slice(0, 30000);
  return { text, fields, status: headline && about && experience ? "imported" : "partial" };
}

async function fetchLinkedInPublicProfile(value: string): Promise<LinkedInProfileImport> {
  const url = normalizeLinkedInUrl(value);
  if (!url) throw new Error("INVALID_LINKEDIN_URL");
  const cached = cache.get(url);
  if (cached && cached.expiresAt > Date.now()) return { ...cached.value, cached: true };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  let result: LinkedInProfileImport = { url, status: "unavailable", reason: "no_profile_data", text: "", fields: [], fetchedAt: null, cached: false };
  try {
    let target = url;
    for (let redirects = 0; redirects <= 2; redirects++) {
      const response = await fetch(target, { redirect: "manual", signal: controller.signal, cache: "no-store", headers: { Accept: "text/html,application/xhtml+xml", "User-Agent": "AIResume/1.0 (public LinkedIn profile preview)" } });
      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get("location");
        const next = location ? normalizeLinkedInUrl(new URL(location, target).href) : null;
        await response.body?.cancel();
        if (!next || next !== url || redirects === 2) { result = { ...result, status: "blocked", reason: "login_required" }; break; }
        target = next;
        continue;
      }
      if ([401, 403, 429, 999].includes(response.status)) {
        await response.body?.cancel();
        result = { ...result, status: "blocked", reason: response.status === 429 ? "rate_limited" : "login_required" }; break;
      }
      if (!response.ok || !response.headers.get("content-type")?.includes("text/html")) { await response.body?.cancel(); break; }
      const reader = response.body?.getReader();
      if (!reader) break;
      const chunks: Uint8Array[] = [];
      let length = 0;
      try {
        while (true) {
          const chunk = await reader.read();
          if (chunk.done) break;
          length += chunk.value.byteLength;
          if (length > MAX_HTML_BYTES) { await reader.cancel(); throw new Error("RESPONSE_TOO_LARGE"); }
          chunks.push(chunk.value);
        }
      } finally { reader.releaseLock(); }
      const html = Buffer.concat(chunks).toString("utf8");
      // Do not parse login/challenge pages as candidate profiles, even if they contain metadata.
      if (/<title[^>]*>[^<]*(?:sign in|log in|security verification|authwall|linkedin login)/i.test(html)) {
        result = { ...result, status: "blocked", reason: "login_required" }; break;
      }
      const parsed = parseLinkedInPublicProfile(html, url);
      if (!parsed && /authwall|<form[^>]+(?:action=["'][^"']*(?:login|checkpoint)|id=["']login)/i.test(html)) result = { ...result, status: "blocked", reason: "login_required" };
      if (parsed) result = { ...result, ...parsed, reason: parsed.status === "imported" ? "public_profile" : "limited_profile", fetchedAt: new Date().toISOString() };
      break;
    }
  } catch {
    result = { ...result, reason: controller.signal.aborted ? "timeout" : "network_error" };
  } finally { clearTimeout(timer); }
  if (cache.size >= 100) cache.delete(cache.keys().next().value!);
  cache.set(url, { value: result, expiresAt: Date.now() + (result.text ? 15 * 60_000 : 60_000) });
  return result;
}

export async function importLinkedInPublicProfile(value: string): Promise<LinkedInProfileImport> {
  const url = normalizeLinkedInUrl(value);
  if (!url) throw new Error("INVALID_LINKEDIN_URL");
  const cached = cache.get(url);
  if (cached && cached.expiresAt > Date.now()) return { ...cached.value, cached: true };
  const pending = inFlight.get(url);
  if (pending) return pending;
  if (inFlight.size >= 4) return { url, status: "unavailable", reason: "busy", text: "", fields: [], fetchedAt: null, cached: false };
  const operation = fetchLinkedInPublicProfile(url);
  inFlight.set(url, operation);
  try { return await operation; } finally { inFlight.delete(url); }
}
