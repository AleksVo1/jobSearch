import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import Link from "next/link";

import { PageIntro } from "@/components/common/page-intro";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { SourceSyncButton } from "@/components/source-sync-button";
import { SyncScheduleStatus } from "@/components/settings/sync-schedule-status";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  AUTOMATIC_SYNC_TIMEZONE,
  getAutomaticSyncTimes,
  isAutomaticSyncConfigured,
} from "@/server/cron/automatic-sync-schedule";
import { formatVacancySource } from "@/features/vacancies/types";
import { runDjinniSync } from "@/server/cron/run-djinni-sync";
import { runDouSync } from "@/server/cron/run-dou-sync";
import { runRobotaSync } from "@/server/cron/run-robota-sync";
import { listRecentParserRuns, listSourceStatuses } from "@/server/services/source-monitoring-service";
import { resolveOwnerKey } from "@/lib/auth/identity";
import type { VacancySource } from "@/features/vacancies/types";
import { addSourceToPersonalFeed } from "@/server/services/vacancy-access";

export const maxDuration = 300;

export const dynamic = "force-dynamic";

const AUTOMATIC_SYNC_TIMES = getAutomaticSyncTimes();

async function syncPersonalSource(source: VacancySource, ownerKey: string) {
  if (ownerKey === "default") throw new Error("A personal workspace is required.");
  const options = { triggerType: "manual" };
  const result = await (source === "dou" ? runDouSync(options) : source === "djinni" ? runDjinniSync(options) : runRobotaSync(options));
  if (result.status !== "failed") await addSourceToPersonalFeed(ownerKey, source);
  return result;
}

function formatSourceStateLabel(state: string, latestRunStatus: string | null) {
  if (latestRunStatus === "running") return "Syncing…";
  switch (state) {
    case "healthy":
      return "Healthy";
    case "warning":
      return latestRunStatus === "partial" ? "Partial sync" : "Setup required";
    case "error":
      return "Failed";
    case "idle":
      return "Ready";
    default:
      return "Not specified";
  }
}

function getStateBadgeVariant(state: string, latestRunStatus: string | null): "default" | "secondary" | "destructive" | "outline" {
  if (latestRunStatus === "running") return "secondary";
  if (state === "error") return "destructive";
  if (state === "healthy") return "secondary";
  return "outline";
}

function revalidateSyncPaths() {
  revalidatePath("/settings");
  revalidatePath("/hidden");
  revalidatePath("/sources");
  revalidatePath("/parser-runs");
  revalidatePath("/dashboard");
  revalidatePath("/vacancies");
}

export default async function SettingsPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = ((await searchParams) ?? {}) as Record<string, string | string[] | undefined>;
  const status = typeof params.status === "string" ? params.status : undefined;
  const message = typeof params.message === "string" ? params.message : undefined;
  const [sources, recentRuns] = await Promise.all([
    listSourceStatuses(),
    listRecentParserRuns(12),
  ]);
  const latestRun = recentRuns.find((run) => run.triggerType === "manual") ?? null;
  const latestAutomaticRun = recentRuns.find((run) => run.triggerType === "cron") ?? null;
  const automaticSyncConfigured = isAutomaticSyncConfigured();
  const activeSources = sources.filter((source) => source.mode !== "planned");
  const anyRunning = activeSources.some((source) => source.latestRunStatus === "running");

  async function runSourceAction(formData: FormData) {
    "use server";

    const source = formData.get("source");
    if (typeof source !== "string" || !["dou", "djinni", "robota"].includes(source)) {
      redirect("/settings?status=error&message=Source+not+specified");
    }

    const sourceName = formatVacancySource(source);
    let result;
    try {
      result = await syncPersonalSource(source as VacancySource, await resolveOwnerKey());
      revalidateSyncPaths();
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Manual sync failed";
      redirect(`/settings?status=error&message=${encodeURIComponent(`${sourceName}: ${errorMessage}`)}`);
    }

    const summary =
      result.status === "partial"
        ? `${sourceName} partially updated (+${result.createdCount} new, ${result.updatedCount} updated, ${result.errorCount} errors).`
        : `${sourceName} updated (+${result.createdCount} new, ${result.updatedCount} updated).`;
    redirect(`/settings?status=${result.status}&message=${encodeURIComponent(summary)}`);
  }

  async function runAllSourcesAction() {
    "use server";

    const ownerKey = await resolveOwnerKey();
    const settled = await Promise.allSettled([
      syncPersonalSource("dou", ownerKey),
      syncPersonalSource("djinni", ownerKey),
      syncPersonalSource("robota", ownerKey),
    ]);
    revalidateSyncPaths();

    const names = ["DOU", "Djinni", "robota.ua"];
    const parts: string[] = [];
    let failedCount = 0;
    let partialCount = 0;

    settled.forEach((entry, index) => {
      const name = names[index];
      if (entry.status === "fulfilled") {
        if (entry.value.status === "partial") partialCount++;
        parts.push(`${name}: +${entry.value.createdCount} new`);
      } else {
        failedCount++;
        const reason = entry.reason instanceof Error ? entry.reason.message : "failed";
        parts.push(`${name}: ${reason}`);
      }
    });

    const overallStatus =
      failedCount === settled.length ? "error" : failedCount > 0 || partialCount > 0 ? "partial" : "success";
    redirect(`/settings?status=${overallStatus}&message=${encodeURIComponent(parts.join(" · "))}`);
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <PageIntro
        title="Vacancy sources"
        description="Review source health, inspect recent parser diagnostics, and run manual updates when you need fresh vacancies."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <form action={runAllSourcesAction}>
              <SourceSyncButton
                variant="default"
                disabled={anyRunning}
                label="Sync all sources"
                pendingLabel="Syncing all…"
              />
            </form>
            <Link href="/parser-runs" className={buttonVariants({ variant: "outline" })}>
              View sync history
            </Link>
          </div>
        }
      />

      {message ? (
        <Card className={status === "error" ? "border-red-200 bg-red-50/40" : status === "partial" ? "border-amber-200 bg-amber-50/40" : "border-emerald-200 bg-emerald-50/40"}>
          <CardContent className="flex items-center justify-between gap-3 py-3.5 text-sm">
            <span>{message}</span>
            <Link href="/settings" className="shrink-0 text-xs font-medium text-muted-foreground underline-offset-4 hover:underline">
              Dismiss
            </Link>
          </CardContent>
        </Card>
      ) : null}

      <section className="grid gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Automatic updates</CardTitle>
            <CardDescription>
              {automaticSyncConfigured
                ? `Scheduled twice daily at ${AUTOMATIC_SYNC_TIMES.join(" and ")} ${AUTOMATIC_SYNC_TIMEZONE} (±10 min window).`
                : null}
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2.5 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={automaticSyncConfigured ? "secondary" : "outline"}>
                {automaticSyncConfigured ? "Enabled" : "Disabled"}
              </Badge>
              {automaticSyncConfigured && AUTOMATIC_SYNC_TIMES.map((time) => (
                <Badge key={time} variant="outline">{time}</Badge>
              ))}
            </div>
            <p className="text-muted-foreground">
              <SyncScheduleStatus
                automaticSyncConfigured={automaticSyncConfigured}
                latestAutomaticRunAt={latestAutomaticRun?.startedAt ?? null}
                latestManualRunAt={latestRun?.startedAt ?? null}
              />
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Connected sources</CardTitle>
            <CardDescription>
              Update individual sources or sync all at once. Expired vacancies older than 30 days are cleaned up automatically while saved applications remain intact.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            {activeSources.map((source) => {
              const isRunning = source.latestRunStatus === "running";
              const stats = source.latestRunStats;
              return (
                <div
                  key={source.source}
                  className="flex flex-col gap-3 rounded-xl border border-border bg-muted/40 px-4 py-4 md:flex-row md:items-start md:justify-between"
                >
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge>{source.name}</Badge>
                      <Badge variant={getStateBadgeVariant(source.state, source.latestRunStatus)}>
                        {formatSourceStateLabel(source.state, source.latestRunStatus)}
                      </Badge>
                      <Badge variant="outline">{source.vacancyCount} vacancies</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">{source.description}</p>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span>
                        Last update:{" "}
                        {source.lastSuccessAt
                          ? new Intl.DateTimeFormat("uk-UA", {
                              dateStyle: "short",
                              timeStyle: "short",
                              timeZone: "Europe/Kyiv",
                            }).format(source.lastSuccessAt) + " (Kyiv)"
                          : "Not updated yet"}
                      </span>
                      {stats ? (
                        <span>
                          Last run: {stats.fetchedCount} fetched · +{stats.createdCount} new · {stats.updatedCount} updated
                          {stats.errorCount > 0 ? ` · ${stats.errorCount} errors` : ""}
                        </span>
                      ) : null}
                    </div>
                    {source.latestErrorMessage ? (
                      <p className="rounded-lg border border-red-200 bg-red-50/70 px-3 py-2 text-xs text-red-700">
                        {source.latestErrorMessage}
                      </p>
                    ) : null}
                  </div>

                  <form action={runSourceAction} className="shrink-0">
                    <input type="hidden" name="source" value={source.source} />
                    <SourceSyncButton name={source.name} disabled={isRunning} />
                  </form>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
