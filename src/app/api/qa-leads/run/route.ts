import { NextRequest, NextResponse } from "next/server";

import { hasQaLeadsAccess, QA_LEADS_ACCESS_COOKIE } from "@/lib/auth/qa-leads-access";
import { getCurrentIdentity } from "@/lib/auth/identity";
import { runQaLeadParser } from "@/server/services/qa-lead-parser-service";
import { leadConfigSchema } from "@/features/qa-leads/config";
import { MAX_GOOGLE_PAGES, MAX_SEARCH_BATCH } from "@/features/qa-leads/search-batches";
import { z } from "zod";

export async function POST(request: NextRequest) {
  if (!hasQaLeadsAccess(request.cookies.get(QA_LEADS_ACCESS_COOKIE)?.value)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const identity = await getCurrentIdentity();
  if (!identity.authenticated) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = leadConfigSchema.extend({ page: z.number().int().min(0).max(MAX_SEARCH_BATCH) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success || parsed.data.page >= parsed.data.queries.length * MAX_GOOGLE_PAGES) return NextResponse.json({ error: "Invalid lead configuration." }, { status: 400 });
  try { return NextResponse.json(await runQaLeadParser({ ...parsed.data, ownerKey: identity.ownerKey })); }
  catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Не вдалося запустити парсер." }, { status: 500 }); }
}

export const maxDuration = 300;
