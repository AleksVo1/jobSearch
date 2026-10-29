export type LinkedInImportStatus = "imported" | "partial" | "blocked" | "unavailable";
export interface LinkedInProfileImport {
  url: string;
  status: LinkedInImportStatus;
  reason: "public_profile" | "limited_profile" | "login_required" | "rate_limited" | "network_error" | "timeout" | "no_profile_data" | "busy";
  text: string;
  fields: string[];
  fetchedAt: string | null;
  cached: boolean;
}

export function normalizeLinkedInUrl(value: string): string | null {
  try {
    const url = new URL(/^https?:\/\//i.test(value.trim()) ? value.trim() : `https://${value.trim()}`);
    if (url.protocol !== "https:" || !["linkedin.com", "www.linkedin.com"].includes(url.hostname) || url.port || url.username || url.password) return null;
    const match = url.pathname.match(/^\/in\/([^/]+)\/?$/);
    if (!match) return null;
    const slug = decodeURIComponent(match[1]);
    if (!/^[\p{L}\p{N}_-]{1,200}$/u.test(slug)) return null;
    return `https://www.linkedin.com/in/${encodeURIComponent(slug)}/`;
  } catch { return null; }
}
