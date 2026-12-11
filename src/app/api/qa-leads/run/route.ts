import { NextRequest, NextResponse } from "next/server";

import { hasQaLeadsAccess, QA_LEADS_ACCESS_COOKIE } from "@/lib/auth/qa-leads-access";
import { getCurrentIdentity } from "@/lib/auth/identity";
import { runQaLeadParser, runVacancyEmployerSearch } from "@/server/services/qa-lead-parser-service";
import { leadConfigSchema } from "@/features/qa-leads/config";
import { MAX_GOOGLE_PAGES, MAX_SEARCH_BATCH } from "@/features/qa-leads/search-batches";
import { z } from "zod";

const runRequest = z.union([
  leadConfigSchema.extend({ page: z.number().int().min(0).max(MAX_SEARCH_BATCH) }),
  leadConfigSchema.pick({ icpPrompt: true }).extend({
    cursor: z.string().max(240),
  }),
]);

import { guardApiRoute } from "@/lib/security/api-guard";

export async function POST(request: NextRequest) {
  const guardResponse = await guardApiRoute(request, { bucket: "qa-leads/run", limit: 10, windowMs: 60000, requireAuthIfConfigured: true });
  if (guardResponse) return guardResponse;
  if (!hasQaLeadsAccess(request.cookies.get(QA_LEADS_ACCESS_COOKIE)?.value)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const identity = await getCurrentIdentity();
  if (!identity.authenticated) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = runRequest.safeParse(await request.json().catch(() => null));
  if (!parsed.success || ("page" in parsed.data && parsed.data.page >= parsed.data.queries.length * MAX_GOOGLE_PAGES)) {
    return NextResponse.json({ error: "Invalid lead configuration." }, { status: 400 });
  }
  try {
    const result = "cursor" in parsed.data
      ? await runVacancyEmployerSearch({ ...parsed.data, ownerKey: identity.ownerKey })
      : await runQaLeadParser({ ...parsed.data, ownerKey: identity.ownerKey });
    return NextResponse.json(result);
  }
  catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Не вдалося запустити парсер." }, { status: 500 }); }
}

export const maxDuration = 300;
