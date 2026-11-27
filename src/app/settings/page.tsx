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

export const maxDuration = 300;

export const dynamic = "force-dynamic";

const AUTOMATIC_SYNC_TIMES = getAutomaticSyncTimes();

function formatSourceStateLabel(state: string, latestRunStatus: string | null) {
  switch (state) {
    case "healthy":
      return "Active";
    case "warning":
      return latestRunStatus === "partial" ? "Partial sync" : "Setup Required";
    case "error":
      return "Failed";
    case "idle":
      return "Ready";
    default:
      return "Not specified";
  }
}

function formatSetupLabel(configured: boolean) {
  return configured ? "Active" : "Setup Required";
}

export default async function SettingsPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = ((await searchParams) ?? {}) as Record<string, string | string[] | undefined>;
  const status = typeof params.status === "string" ? params.status : undefined;
  const message = typeof params.message === "string" ? params.message : undefined;
  const sources = await listSourceStatuses();
  const recentRuns = await listRecentParserRuns(12);
  const latestRun = recentRuns.find((run) => run.triggerType === "manual") ?? null;
  const latestAutomaticRun = recentRuns.find((run) => run.triggerType === "cron") ?? null;
  const automaticSyncConfigured = isAutomaticSyncConfigured();

  async function runSourceAction(formData: FormData) {
    "use server";

    const source = formData.get("source");
    if (typeof source !== "string" || !["dou", "djinni", "robota"].includes(source)) {
      redirect("/settings?status=error&message=Source+not+specified");
    }

    const sourceName = formatVacancySource(source);
    let result;
    try {
      const options = { triggerType: "manual" };
      result = await (source === "dou" ? runDouSync(options) : source === "djinni" ? runDjinniSync(options) : runRobotaSync(options));

      revalidatePath("/settings");
      revalidatePath("/hidden");
      revalidatePath("/sources");
      revalidatePath("/parser-runs");
      revalidatePath("/dashboard");
      revalidatePath("/vacancies");
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Manual sync failed";
      redirect(`/settings?status=error&message=${encodeURIComponent(`${sourceName}: ${errorMessage}`)}`);
    }

    const message = result.status === "partial" ? `${sourceName} partially updated. See sync history for details.` : `${sourceName} updated`;
    redirect(`/settings?status=${result.status}&message=${encodeURIComponent(message)}`);
  }

  return (
    <div className="flex flex-col gap-6">
      <PageIntro
        title="Vacancy sources"
        description="Review source health and run a manual update when you need fresh vacancies."
        actions={<Link href="/parser-runs" className={buttonVariants({ variant: "outline" })}>View sync history</Link>}
      />

      {message ? (
        <Card className={status === "error" ? "ring-1 ring-red-200" : status === "partial" ? "ring-1 ring-amber-200" : "ring-1 ring-emerald-200"}>
          <CardContent className="py-4 text-sm">{message}</CardContent>
        </Card>
      ) : null}

      <section className="grid gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Automatic updates</CardTitle>
            <CardDescription>
              {automaticSyncConfigured
                ? `Expected schedule: twice a day at ${AUTOMATIC_SYNC_TIMES.join(" and ")} ${AUTOMATIC_SYNC_TIMEZONE}.`
                : "Scheduled updates are disabled. Use the manual sync controls below to refresh vacancies."}
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={automaticSyncConfigured ? "secondary" : "outline"}>
                {automaticSyncConfigured ? "Active" : "Disabled"}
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
            <CardTitle>Update one source</CardTitle>
            <CardDescription>
              Update sources one at a time. After a successful run, vacancies older than one month are removed while applications remain saved.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            {sources.filter((source) => source.mode !== "planned").map((source) => (
              <div
                key={source.source}
                className="flex flex-col gap-3 rounded-xl border border-border bg-muted/45 px-4 py-4 md:flex-row md:items-center md:justify-between"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-2">
                    <Badge>{source.name}</Badge>
                    <Badge variant={source.state === "error" ? "destructive" : "outline"}>{source.latestRunStatus === "running" ? "Syncing…" : formatSourceStateLabel(source.state, source.latestRunStatus)}</Badge>
                    <Badge variant={source.configured ? "secondary" : "outline"}>{formatSetupLabel(source.configured)}</Badge>
                  </div>
                  <div className="text-sm text-muted-foreground">{source.description}</div>
                  <p className="text-xs text-muted-foreground">
                    Last successful update: {source.lastSuccessAt
                      ? new Intl.DateTimeFormat("uk-UA", { dateStyle: "short", timeStyle: "medium", timeZone: "Europe/Kyiv" }).format(source.lastSuccessAt) + " (Kyiv)"
                      : "Not updated yet"}
                  </p>
                </div>

                <form action={runSourceAction}>
                  <input type="hidden" name="source" value={source.source} />
                  <SourceSyncButton name={source.name} />
                </form>
              </div>
            ))}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
