// Keep the source spelling for identity. Only resolve observed detail paths, never
// manufacture a link from an identifier, title, listing page or arbitrary path.
export function djinniSourceLink(value: unknown) {
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw || /[\s\\\p{Cc}]/u.test(raw)) return undefined;
  const relative = raw.startsWith("/jobs/");
  if (!relative && !/^https?:\/\//i.test(raw)) return undefined;
  try {
    if (relative) {
      const path = decodeURIComponent(raw.split(/[?#]/, 1)[0]);
      if (!/^\/jobs\/[1-9]\d*(?:-[\p{L}\p{M}\p{N}._~-]+)?\/?$/u.test(path)) return undefined;
    }
    const parsed = new URL(raw, "https://djinni.co");
    if (parsed.username || parsed.password) return undefined;
    return { raw, href: relative ? parsed.href : raw };
  } catch {
    return undefined;
  }
}
