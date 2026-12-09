import { NextRequest, NextResponse } from "next/server";

import { isCronAuthorized } from "@/server/cron/auth";
import { runDouSync } from "@/server/cron/run-dou-sync";


export async function POST(request: NextRequest) {
  if (!isCronAuthorized(request)) {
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
