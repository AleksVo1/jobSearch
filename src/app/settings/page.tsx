import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import Link from "next/link";
import { HistoryIcon, UserRoundIcon, XIcon } from "lucide-react";

import { JobText } from "@/components/common/job-text";
import { SourceSyncButton, SyncProgress } from "@/components/source-sync-button";
import { SyncScheduleStatus } from "@/components/settings/sync-schedule-status";
import { buttonVariants } from "@/components/ui/button";
import { formatVacancySource, vacancySources, type VacancySource } from "@/features/vacancies/types";
import { getCurrentIdentity, resolveOwnerKey } from "@/lib/auth/identity";
import { cn } from "@/lib/utils";
import { isAutomaticSyncConfigured } from "@/server/cron/automatic-sync-schedule";
import { runDjinniSync } from "@/server/cron/run-djinni-sync";
import { runDouSync } from "@/server/cron/run-dou-sync";
import { runRobotaSync } from "@/server/cron/run-robota-sync";
import { getParserOverview } from "@/server/services/source-monitoring-service";
import { addSourceToPersonalFeed } from "@/server/services/vacancy-access";
import { SourceCard } from "./source-card";
import { sourceSettingsHref, summarizeSync, syncNotice, type SyncSearchParams } from "./sync-summary";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

async function syncPersonalSource(source: VacancySource, ownerKey: string) {
  const options = { triggerType: "manual" };
  const result = await (source === "dou" ? runDouSync(options) : source === "djinni" ? runDjinniSync(options) : runRobotaSync(options));
  if (result.status !== "failed") await addSourceToPersonalFeed(ownerKey, source);
  return result;
}

function revalidateSyncPaths() {
  revalidatePath("/settings");
  revalidatePath("/hidden");
  revalidatePath("/sources");
  revalidatePath("/parser-runs");
  revalidatePath("/dashboard");
  revalidatePath("/vacancies");
}

async function syncSelectedSources(sources: readonly VacancySource[]) {
  const ownerKey = await resolveOwnerKey().catch(() => null);
  if (!ownerKey || ownerKey === "default") {
    redirect(sourceSettingsHref({ status: "error", message: "A personal workspace is required" }));
  }

  const outcomes = await Promise.allSettled(
    sources.map((source) => syncPersonalSource(source, ownerKey)),
  );
  revalidateSyncPaths();
  const { status, message } = summarizeSync(sources.map(formatVacancySource), outcomes);
  redirect(sourceSettingsHref({ status, message }));
}

async function runSourceAction(formData: FormData) {
  "use server";

  const source = formData.get("source");
  if (source === "all") return syncSelectedSources(vacancySources);
  const selected = vacancySources.find((item) => item === source);
  if (!selected) {
    redirect(sourceSettingsHref({ status: "error", message: "Source not specified" }));
  }
  return syncSelectedSources([selected]);
}

export default async function SettingsPage({ searchParams }: { searchParams?: Promise<SyncSearchParams> }) {
  // Both the cards and the schedule use the same read of the shared run log.
  // Only the workspace counts are personal; the actions resolve the owner again.
  const [{ statuses, runs }, identity, params] = await Promise.all([
    getParserOverview(12), getCurrentIdentity(), searchParams,
  ]);
  const notice = syncNotice(params);
  const available = statuses.filter((s) => s.mode !== "planned" && s.configured);
  const synced = available.filter((s) => s.latestRunStatus === "success").length;
  const anyRunning = available.some((s) => s.latestRunStatus === "running");
  const canSyncAll = available.length === vacancySources.length && !anyRunning;

  return (
    <div className="@container mx-auto w-full min-w-0 max-w-5xl space-y-5 wrap-anywhere" data-native-i18n>
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <h1 className="text-2xl font-semibold tracking-tight">
          <JobText en="Settings" uk="Налаштування" />
        </h1>
        {identity.authenticated ? (
          <Link href="/account" prefetch={false} className={cn(buttonVariants({ variant: "ghost" }), "min-h-11 px-2")}>
            <UserRoundIcon aria-hidden="true" />
            <JobText en="Profile" uk="Профіль" />
          </Link>
        ) : null}
      </header>

      <section id="sources" aria-labelledby="sources-title" tabIndex={-1} className="scroll-mt-20 space-y-4 rounded-xl">
        <form action={runSourceAction} className="space-y-4">
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 id="sources-title" className="text-xl font-semibold tracking-tight">
                <JobText en="Vacancy sources" uk="Джерела вакансій" />
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                <JobText
                  en={`Connected: ${available.length} of ${statuses.length} · Fully synced: ${synced}`}
                  uk={`Підключено: ${available.length} із ${statuses.length} · Оновлено повністю: ${synced}`}
                />
              </p>
            </div>
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              {available.length > 0 ? <SourceSyncButton source="all" disabled={!canSyncAll} /> : null}
              <Link href="/parser-runs" prefetch={false} className={cn(buttonVariants({ variant: "outline" }), "min-h-11")}>
                <HistoryIcon aria-hidden="true" />
                <JobText en="History" uk="Історія" />
                <span className="sr-only"><JobText en=" of syncs" uk=" оновлень" /></span>
              </Link>
            </div>
          </div>
          <SyncProgress />
          {notice ? (
            <div
              role={notice.status === "error" ? "alert" : "status"}
              className={cn(
                "flex min-w-0 items-start justify-between gap-2 rounded-xl border p-2 pl-3 text-sm",
                notice.status === "error" ? "border-destructive/40 bg-card text-card-foreground"
                  : notice.status === "partial" ? "border-transparent bg-warning text-warning-foreground"
                  : "border-transparent bg-success text-success-foreground",
              )}
            >
              <p className="min-w-0 self-center">
                {anyRunning ? <strong className="block"><JobText en="Previous request" uk="Попередній запит" /></strong> : null}
                <JobText en={notice.en} uk={notice.uk} />
              </p>
              <Link href="/settings#sources" className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg focus-visible:outline-ring">
                <XIcon className="size-4" aria-hidden="true" />
                <span className="sr-only"><JobText en="Dismiss" uk="Закрити повідомлення" /></span>
              </Link>
            </div>
          ) : null}
          {statuses.length > 0 ? (
            <div className="grid min-w-0 grid-cols-1 items-start gap-3 @min-[54rem]:grid-cols-3">
              {statuses.map((source) => <SourceCard key={source.source} source={source} />)}
            </div>
          ) : (
            <p className="rounded-xl border border-border bg-card p-4 text-sm text-card-foreground">
              <JobText en="No sources are available right now." uk="Зараз немає доступних джерел." />
            </p>
          )}
        </form>
      </section>

      <SyncScheduleStatus
        automaticSyncConfigured={isAutomaticSyncConfigured()}
        latestAutomaticRunAt={runs.find((run) => run.triggerType === "cron")?.startedAt ?? null}
        latestManualRunAt={runs.find((run) => run.triggerType === "manual")?.startedAt ?? null}
      />
    </div>
  );
}
