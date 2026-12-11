import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { hasQaLeadsAccess, QA_LEADS_ACCESS_COOKIE } from "@/lib/auth/qa-leads-access";
import { defaultIcpPrompt, defaultLeadQueries } from "@/features/qa-leads/config";
import { generateQaLeadQueries } from "@/server/services/qa-lead-parser-service";

import { guardApiRoute } from "@/lib/security/api-guard";

export async function POST(request: NextRequest) {
  const guardResponse = await guardApiRoute(request, { bucket: "qa-leads/queries", limit: 10, windowMs: 60000, requireAuthIfConfigured: true });
  if (guardResponse) return guardResponse;
  if (!hasQaLeadsAccess(request.cookies.get(QA_LEADS_ACCESS_COOKIE)?.value)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = z.object({ icpPrompt: z.string().trim().min(20).max(1800) }).strict().safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid target profile." }, { status: 400 });
  try { return NextResponse.json({ queries: await generateQaLeadQueries(parsed.data.icpPrompt), fallback: false }); }
  catch (error) {
    const reason = error instanceof Error ? error.message : "Unknown error";
    console.error("[qa-leads/queries] Generation failed:", reason);
    if (parsed.data.icpPrompt === defaultIcpPrompt) return NextResponse.json({ queries: defaultLeadQueries, fallback: true });
    return NextResponse.json({ error: "Could not generate queries.", reason: /\(429\)/.test(reason) ? "rate_limit" : /\(401\)|\(403\)/.test(reason) ? "access" : /\(404\)/.test(reason) ? "model" : "unavailable" }, { status: 502 });
  }
}

export const maxDuration = 30;
