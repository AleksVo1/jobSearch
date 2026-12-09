import { NextRequest, NextResponse } from "next/server";

import { isCronAuthorized } from "@/server/cron/auth";
import { runDjinniSync } from "@/server/cron/run-djinni-sync";
import { runDouSync } from "@/server/cron/run-dou-sync";
import { runRobotaSync } from "@/server/cron/run-robota-sync";
import {
  AUTOMATIC_SYNC_TIMEZONE,
  getAutomaticSyncTimes,
  isAutomaticSyncWindow,
  isAutomaticSyncConfigured,
} from "@/server/cron/automatic-sync-schedule";


export async function GET(request: NextRequest) {
  if (!isAutomaticSyncConfigured()) {
    return NextResponse.json({ status: "disabled", message: "Automatic sync is disabled. Use manual source sync in Settings." });
  }

  if (!isCronAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isAutomaticSyncWindow()) {
    return NextResponse.json({
      status: "skipped",
      message: `Automatic sync runs only at ${getAutomaticSyncTimes().join(" and ")} ${AUTOMATIC_SYNC_TIMEZONE}.`,
    });
  }

  const results = await Promise.allSettled([
    runDouSync({ triggerType: "cron" }),
    runDjinniSync({ triggerType: "cron" }),
    runRobotaSync({ triggerType: "cron" }),
  ]);

  const items = ["dou", "djinni", "robota"].map((source, index) => {
    const result = results[index];

    if (result?.status === "fulfilled") {
      return { source, status: result.value.status, result: result.value };
    }

    return {
      source,
      status: "failed",
      error: result?.reason instanceof Error ? result.reason.message : "Sync failed",
    };
  });

  const hasIncompleteSources = items.some((item) => item.status !== "success");

  return NextResponse.json(
    {
      status: hasIncompleteSources ? "partial" : "success",
      items,
    },
    { status: hasIncompleteSources ? 207 : 200 }
  );
}

export const maxDuration = 300;
