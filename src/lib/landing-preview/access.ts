import type { NextRequest } from "next/server";

import {
  hasSiteAccess,
  isSiteAccessPasswordConfigured,
  SITE_ACCESS_COOKIE,
} from "@/lib/auth/site-access";

// Don't inherit the live homepage's indexing or access rules. These routes
// include unpublished copy, and the same checks must cover direct media URLs.
export function canReviewLanding(request: NextRequest) {
  if (process.env.JOBSEARCH_LANDING_PREVIEW !== "true") return false;

  const deployment = process.env.VERCEL_ENV;
  const target = process.env.VERCEL_TARGET_ENV;
  const unlocked = hasSiteAccess(request.cookies.get(SITE_ACCESS_COOKIE)?.value);
  if (deployment === "preview" && process.env.VERCEL === "1") {
    return (!target || target === "preview") && unlocked;
  }

  if (process.env.NODE_ENV !== "development" || deployment || target || process.env.VERCEL) {
    return false;
  }
  const loopback = ["127.0.0.1", "[::1]", "localhost"].includes(request.nextUrl.hostname);
  return loopback && (!isSiteAccessPasswordConfigured() || unlocked);
}

export const reviewHeaders = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Content-Security-Policy": [
    "default-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
    "script-src 'self'",
    "style-src 'self'",
    "font-src 'self'",
    "img-src 'self'",
    "media-src 'self'",
  ].join("; "),
};

export function notFound() {
  return new Response(null, { status: 404, headers: reviewHeaders });
}
