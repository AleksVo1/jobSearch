import { NextRequest, NextResponse } from "next/server";

import { getCronEnv } from "@/env";
import { runQaLeadParser } from "@/server/services/qa-lead-parser-service";

function isAuthorized(request: NextRequest) {
  const secret = getCronEnv().CRON_SECRET;
  return request.headers.get("authorization") === `Bearer ${secret}` || request.headers.get("x-cron-secret") === secret;
}

export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await request.json().catch(() => ({})) as { queries?: string[]; ownerKey?: string };
  if (!body.ownerKey?.trim()) return NextResponse.json({ error: "ownerKey is required." }, { status: 400 });
  try {
    return NextResponse.json(await runQaLeadParser({ ...body, ownerKey: body.ownerKey }));
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "QA leads parser failed" }, { status: 500 });
  }
}

export const maxDuration = 300;
