import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { SourceSyncButton } from "@/components/source-sync-button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  AUTOMATIC_SYNC_TIMEZONE,
  getAutomaticSyncTimes,
  isAutomaticSyncConfigured,
} from "@/server/cron/automatic-sync-schedule";
import { runDjinniSync } from "@/server/cron/run-djinni-sync";
import { runDouSync } from "@/server/cron/run-dou-sync";
import { runJoobleSync } from "@/server/cron/run-jooble-sync";
import { listRecentParserRuns, listSourceStatuses } from "@/server/services/source-monitoring-service";

export const maxDuration = 300;

export const dynamic = "force-dynamic";

const AUTOMATIC_SYNC_TIMES = getAutomaticSyncTimes();

function formatSourceStateLabel(state: string) {
  switch (state) {
    case "healthy":
      return "Active";
    case "warning":
      return "Setup Required";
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
  const [sources, recentRuns] = await Promise.all([
    listSourceStatuses(),
    listRecentParserRuns(12),
  ]);
  const latestRun = recentRuns.find((run) => run.triggerType === "manual") ?? null;
  const latestAutomaticRun = recentRuns.find((run) => run.triggerType === "cron") ?? null;
  const automaticSyncConfigured = isAutomaticSyncConfigured();

  async function runSourceAction(formData: FormData) {
    "use server";

    const source = formData.get("source");
    if (typeof source !== "string" || !["dou", "djinni", "jooble"].includes(source)) {
      redirect("/settings?status=error&message=Source+not+specified");
    }

    try {
      if (source === "jooble") await runJoobleSync({ triggerType: "manual" });
      if (source === "dou") await runDouSync({ triggerType: "manual" });
      if (source === "djinni") await runDjinniSync({ triggerType: "manual" });

      revalidatePath("/settings");
      revalidatePath("/hidden");
      revalidatePath("/sources");
      revalidatePath("/parser-runs");
      revalidatePath("/dashboard");
      revalidatePath("/vacancies");
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Manual sync failed";
      redirect(`/settings?status=error&message=${encodeURIComponent(`${source}: ${errorMessage}`)}`);
    }

    redirect(`/settings?status=success&message=${encodeURIComponent(`${source} updated`)}`);
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="grid gap-4 xl:grid-cols-[1.3fr_0.7fr]">
        <Card className="border-none bg-[linear-gradient(135deg,#1f2937_0%,#334155_48%,#93c5fd_100%)] text-white ring-0">
          <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-3xl">Vacancy Sources &amp; Synchronization</CardTitle>
              <CardDescription className="max-w-2xl text-white/78">
                Manage connected sources and run a manual update whenever you need the latest vacancies.
              </CardDescription>
            </div>
            <Link
              href="/parser-runs"
              className="inline-flex w-fit items-center rounded-xl border border-slate-900 px-4 py-2 text-sm font-semibold transition-colors hover:bg-slate-800"
              style={{ color: "#ffffff", backgroundColor: "#0f172a", WebkitTextFillColor: "#ffffff" }}
            >
              <span style={{ color: "#ffffff", WebkitTextFillColor: "#ffffff" }}>Sync History</span>
            </Link>
          </CardHeader>
        </Card>
      </section>

      {message ? (
        <Card className={status === "error" ? "ring-1 ring-red-200" : "ring-1 ring-emerald-200"}>
          <CardContent className="py-4 text-sm">{message}</CardContent>
        </Card>
      ) : null}

      <section className="grid gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Automatic vacancy updates</CardTitle>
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
              {automaticSyncConfigured
                ? latestAutomaticRun?.startedAt
                  ? `Automatic refresh is active. The last automatic sync started ${formatDistanceToNow(latestAutomaticRun.startedAt, { addSuffix: true })}.`
                  : "Automatic refresh is active. The scheduler is configured and will start recording runs after the next sync window."
                : latestRun?.startedAt
                  ? `Automatic refresh is disabled. The last manual sync started ${formatDistanceToNow(latestRun.startedAt, { addSuffix: true })}.`
                  : "Automatic refresh is disabled. No manual updates recorded yet."}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Manual source synchronization</CardTitle>
            <CardDescription>
              Synchronize one source at a time. Results appear after completion. Vacancies older than one month are removed after a successful run, while applications remain preserved.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            {sources.filter((source) => source.mode !== "planned").map((source) => (
              <div
                key={source.source}
                className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 md:flex-row md:items-center md:justify-between"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-2">
                    <Badge>{source.name}</Badge>
                    <Badge variant={source.state === "error" ? "destructive" : "outline"}>{source.latestRunStatus === "running" ? "Syncing…" : formatSourceStateLabel(source.state)}</Badge>
                    <Badge variant={source.configured ? "secondary" : "outline"}>{formatSetupLabel(source.configured)}</Badge>
                  </div>
                  <div className="text-sm text-muted-foreground">{source.description}</div>
                  <p className="text-xs text-slate-600">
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
