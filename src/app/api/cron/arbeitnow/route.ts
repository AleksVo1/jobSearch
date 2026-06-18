import { NextRequest, NextResponse } from "next/server";

import { getCronEnv } from "@/env";
import { runArbeitnowSync } from "@/server/cron/run-arbeitnow-sync";

function isAuthorized(request: NextRequest) {
  const secret = getCronEnv().CRON_SECRET;
  const bearer = request.headers.get("authorization");
  const cronHeader = request.headers.get("x-cron-secret");

  return bearer === `Bearer ${secret}` || cronHeader === secret;
}

export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    search?: string;
    pages?: number;
  };

  try {
    const result = await runArbeitnowSync({
      search: body.search,
      pages: body.pages,
      triggerType: "cron",
    });

    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Arbeitnow sync failed",
      },
      { status: 500 }
    );
  }
}
