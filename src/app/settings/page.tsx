import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { formatDistanceToNow } from "date-fns";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { runArbeitnowSync } from "@/server/cron/run-arbeitnow-sync";
import { runDjinniSync } from "@/server/cron/run-djinni-sync";
import { runDouSync } from "@/server/cron/run-dou-sync";
import { runGreenhouseSync } from "@/server/cron/run-greenhouse-sync";
import { runJoobleSync } from "@/server/cron/run-jooble-sync";
import { listRecentParserRuns, listSourceStatuses } from "@/server/services/source-monitoring-service";

export const dynamic = "force-dynamic";

const AUTOMATIC_SYNC_TIMES = ["09:00", "12:00"] as const;

export default async function SettingsPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = ((await searchParams) ?? {}) as Record<string, string | string[] | undefined>;
  const status = typeof params.status === "string" ? params.status : undefined;
  const message = typeof params.message === "string" ? params.message : undefined;
  const [sources, latestRuns] = await Promise.all([
    listSourceStatuses(),
    listRecentParserRuns(1),
  ]);
  const latestRun = latestRuns[0] ?? null;
  const automaticSyncConfigured = false;

  async function runSourceAction(formData: FormData) {
    "use server";

    const source = formData.get("source");
    if (typeof source !== "string") {
      redirect("/settings?status=error&message=Unknown+source");
    }

    try {
      if (source === "jooble") await runJoobleSync({ triggerType: "manual" });
      if (source === "arbeitnow") await runArbeitnowSync({ triggerType: "manual" });
      if (source === "dou") await runDouSync({ triggerType: "manual" });
      if (source === "greenhouse") await runGreenhouseSync({ triggerType: "manual" });
      if (source === "djinni") await runDjinniSync({ triggerType: "manual" });

      revalidatePath("/sources");
      revalidatePath("/parser-runs");
      revalidatePath("/dashboard");
      revalidatePath("/vacancies");
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Manual sync failed";
      redirect(
        `/settings?status=error&message=${encodeURIComponent(
          `${source}: ${errorMessage}`
        )}`
      );
    }

    redirect(`/settings?status=success&message=${encodeURIComponent(`${source} sync completed`)}`);
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="grid gap-4 xl:grid-cols-[1.3fr_0.7fr]">
        <Card className="border-none bg-[linear-gradient(135deg,#1f2937_0%,#334155_48%,#93c5fd_100%)] text-white ring-0">
          <CardHeader>
            <CardTitle className="text-3xl">Operational configuration and manual sync</CardTitle>
            <CardDescription className="max-w-2xl text-white/78">
              Run source syncs manually without opening external dashboards.
            </CardDescription>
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
              Expected schedule: twice a day at {AUTOMATIC_SYNC_TIMES.join(" and ")}.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={automaticSyncConfigured ? "secondary" : "outline"}>
                {automaticSyncConfigured ? "configured" : "not configured"}
              </Badge>
              {AUTOMATIC_SYNC_TIMES.map((time) => (
                <Badge key={time} variant="outline">
                  {time}
                </Badge>
              ))}
            </div>
            <p className="text-muted-foreground">
              {automaticSyncConfigured
                ? "Automatic refresh is configured for both time windows."
                : latestRun?.startedAt
                  ? `Automatic refresh is not configured. Last recorded update started ${formatDistanceToNow(latestRun.startedAt, { addSuffix: true })}.`
                  : "Automatic refresh is not configured, and there are no recorded updates yet."}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Manual source sync</CardTitle>
            <CardDescription>
              Trigger one source at a time. Results will appear in Sources, Parser Runs, and Vacancies after completion.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            {sources
              .filter((source) => source.mode !== "planned")
              .map((source) => (
                <div
                  key={source.source}
                  className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 md:flex-row md:items-center md:justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-2">
                      <Badge>{source.name}</Badge>
                      <Badge variant="outline">{source.state}</Badge>
                      <Badge variant={source.configured ? "secondary" : "outline"}>
                        {source.configured ? "configured" : "missing env"}
                      </Badge>
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {source.description}
                    </div>
                  </div>

                  <form action={runSourceAction}>
                    <input type="hidden" name="source" value={source.source} />
                    <Button type="submit" variant="outline">
                      Run {source.name} sync
                    </Button>
                  </form>
                </div>
              ))}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
