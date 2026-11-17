import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { hasQaLeadsAccess, QA_LEADS_ACCESS_COOKIE } from "@/lib/auth/qa-leads-access";
import { generateQaLeadQueries } from "@/server/services/qa-lead-parser-service";

export async function POST(request: NextRequest) {
  if (!hasQaLeadsAccess(request.cookies.get(QA_LEADS_ACCESS_COOKIE)?.value)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = z.object({ icpPrompt: z.string().trim().min(20).max(1800) }).strict().safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid target profile." }, { status: 400 });
  try { return NextResponse.json({ queries: await generateQaLeadQueries(parsed.data.icpPrompt) }); }
  catch { return NextResponse.json({ error: "Could not generate queries." }, { status: 502 }); }
}

export const maxDuration = 30;
