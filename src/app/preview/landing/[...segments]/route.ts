import type { NextRequest } from "next/server";
import { createElement } from "react";
import { prerender } from "react-dom/static.edge";

import { LandingPreview } from "@/components/landing-preview/document";
import { reviewPath } from "@/components/landing-preview/routes";
import { canReviewLanding, notFound, reviewHeaders } from "@/lib/landing-preview/access";
import { mediaResponse, transcript } from "@/lib/landing-preview/media";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Serve an isolated, language-specific document rather than inheriting the
// workspace shell, tracking, homepage metadata or client-side translations.
export async function GET(request: NextRequest, context: { params: Promise<{ segments: string[] }> }) {
  if (!canReviewLanding(request)) return notFound();
  const { segments } = await context.params;
  if (segments[0] === "media" && segments.length === 2) {
    return mediaResponse(request, segments[1]);
  }

  const review = reviewPath(segments);
  if (!review) return notFound();
  const headers = {
    ...reviewHeaders,
    "Content-Type": "text/html; charset=utf-8",
    "Content-Language": review.locale,
  };
  if (request.method === "HEAD") return new Response(null, { headers });
  const cues = review.page === "home" ? await transcript(review.locale) : [];
  const { prelude } = await prerender(createElement(LandingPreview, { ...review, cues }));
  return new Response(prelude, { headers });
}

export const HEAD = GET;
