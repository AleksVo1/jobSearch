import { NextRequest, NextResponse } from "next/server";

import { hasQaLeadsAccess, QA_LEADS_ACCESS_COOKIE } from "@/lib/auth/qa-leads-access";
import { runQaLeadParser } from "@/server/services/qa-lead-parser-service";

export async function POST(request: NextRequest) {
  if (!hasQaLeadsAccess(request.cookies.get(QA_LEADS_ACCESS_COOKIE)?.value)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try { return NextResponse.json(await runQaLeadParser()); }
  catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Не вдалося запустити парсер." }, { status: 500 }); }
}

export const maxDuration = 300;
