import { NextRequest, NextResponse } from "next/server";

import { getCronEnv } from "@/env";
import { runDjinniSync } from "@/server/cron/run-djinni-sync";
import { runDouSync } from "@/server/cron/run-dou-sync";
import { runJoobleSync } from "@/server/cron/run-jooble-sync";
import {
  AUTOMATIC_SYNC_TIMEZONE,
  getAutomaticSyncTimes,
  isAutomaticSyncWindow,
  isAutomaticSyncConfigured,
} from "@/server/cron/automatic-sync-schedule";

function isAuthorized(request: NextRequest) {
  const secret = getCronEnv().CRON_SECRET;
  const bearer = request.headers.get("authorization");
  const cronHeader = request.headers.get("x-cron-secret");

  return bearer === `Bearer ${secret}` || cronHeader === secret;
}

export async function GET(request: NextRequest) {
  if (!isAutomaticSyncConfigured()) {
    return NextResponse.json({ status: "disabled", message: "Automatic sync is disabled. Use manual source sync in Settings." });
  }

  if (!isAuthorized(request)) {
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
    runJoobleSync({ triggerType: "cron" }),
  ]);

  const items = ["dou", "djinni", "jooble"].map((source, index) => {
    const result = results[index];

    if (result?.status === "fulfilled") {
      return { source, status: "success", result: result.value };
    }

    return {
      source,
      status: "failed",
      error: result?.reason instanceof Error ? result.reason.message : "Sync failed",
    };
  });

  const hasFailures = items.some((item) => item.status === "failed");

  return NextResponse.json(
    {
      status: hasFailures ? "partial" : "success",
      items,
    },
    { status: hasFailures ? 207 : 200 }
  );
}
