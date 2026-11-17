import { NextRequest, NextResponse } from "next/server";

import { hasQaLeadsAccess, QA_LEADS_ACCESS_COOKIE } from "@/lib/auth/qa-leads-access";
import { runQaLeadParser } from "@/server/services/qa-lead-parser-service";
import { leadConfigSchema } from "@/features/qa-leads/config";
import { z } from "zod";

export async function POST(request: NextRequest) {
  if (!hasQaLeadsAccess(request.cookies.get(QA_LEADS_ACCESS_COOKIE)?.value)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = leadConfigSchema.extend({ page: z.number().int().min(0).max(30) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid lead configuration." }, { status: 400 });
  try { return NextResponse.json(await runQaLeadParser(parsed.data)); }
  catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Не вдалося запустити парсер." }, { status: 500 }); }
}

export const maxDuration = 300;
