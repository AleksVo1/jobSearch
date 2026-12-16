import { NextRequest, NextResponse } from "next/server";

import { isCronAuthorized } from "@/server/cron/auth";
import { runDjinniSync } from "@/server/cron/run-djinni-sync";
import { runDouSync } from "@/server/cron/run-dou-sync";
import { runRobotaSync } from "@/server/cron/run-robota-sync";
import { requestScheduledJobicySourceSync } from "@/server/services/jobicy-source-sync";
import { resolveCronSearchPlan } from "@/server/services/user-search-preferences-service";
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

  const plan = await resolveCronSearchPlan();

  const [results, jobicy] = await Promise.all([
    Promise.allSettled([
      runDouSync({ triggerType: "cron", categories: plan.douCategories }),
      runDjinniSync({ triggerType: "cron", keywords: plan.djinniKeywords }),
      runRobotaSync({ triggerType: "cron", keywords: plan.robotaKeywords }),
    ]),
    requestScheduledJobicySourceSync(request),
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

  const jobicyStatus = !jobicy || jobicy.outcome === "updated" || jobicy.outcome === "cached" ? "success"
    : jobicy.outcome === "failed" ? "failed" : "partial";
  const hasIncompleteSources = jobicyStatus !== "success" || items.some((item) => item.status !== "success");

  return NextResponse.json(
    {
      status: hasIncompleteSources ? "partial" : "success",
      items: jobicy ? [...items, {
        source: "jobicy",
        status: jobicyStatus,
        result: jobicy,
      }] : items,
    },
    { status: hasIncompleteSources ? 207 : 200 }
  );
}

export const maxDuration = 300;
