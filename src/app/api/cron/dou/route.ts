import { NextRequest, NextResponse } from "next/server";

import { getCronEnv } from "@/env";
import { runDouSync } from "@/server/cron/run-dou-sync";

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

  try {
    const result = await runDouSync({
      triggerType: "cron",
    });

    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "DOU sync failed",
      },
      { status: 500 }
    );
  }
}

export const maxDuration = 300;
