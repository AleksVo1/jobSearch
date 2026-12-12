import { createHash } from "node:crypto";

export function sanitizeBlobSegment(value: string, fallback: string) {
  const normalized = value
    .toLowerCase()
    .replace(/[^a-z0-9.-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  return normalized || fallback;
}

export function sanitizeOwnerSegment(ownerKey?: string | null) {
  const trimmed = ownerKey?.trim();
  if (!trimmed || trimmed === "default") {
    return "default";
  }
  // Hash owner keys so raw emails / user IDs are not exposed in public blob URLs.
  return createHash("sha256").update(trimmed).digest("hex").slice(0, 16);
}
