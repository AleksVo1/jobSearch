import { NextRequest, NextResponse } from "next/server";

import { isCronAuthorized } from "@/server/cron/auth";
import { runRobotaSync } from "@/server/cron/run-robota-sync";


export async function POST(request: NextRequest) {
  if (!isCronAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await runRobotaSync({
      triggerType: "cron",
    });

    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "robota.ua sync failed",
      },
      { status: 500 }
    );
  }
}

export const maxDuration = 300;
