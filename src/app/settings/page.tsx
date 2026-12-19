import { redirect } from "next/navigation";
import Link from "next/link";
import { HistoryIcon, UserRoundIcon, XIcon } from "lucide-react";

import { JobText } from "@/components/common/job-text";
import { SourceSyncButton, SourceSyncForm, SyncProgress } from "@/components/source-sync-button";
import { SearchPreferencesDraft, UnsavedSearchPreferencesNotice } from "@/components/settings/search-preferences-draft";
import { SyncScheduleStatus, SyncTime } from "@/components/settings/sync-schedule-status";
import { DomainPreferencesCard } from "@/components/vacancies/domain-preferences-card";
import { buttonVariants } from "@/components/ui/button";
import { isItDomain } from "@/features/vacancies/domains";
import { vacancySources } from "@/features/vacancies/types";
import { getCurrentIdentity, resolveOwnerKey } from "@/lib/auth/identity";
import { cn } from "@/lib/utils";
import { isAutomaticSyncConfigured } from "@/server/cron/automatic-sync-schedule";
import { readJobicySourceStatus } from "@/server/services/jobicy-source-sync";
import { getParserOverview } from "@/server/services/source-monitoring-service";
import { getUserSearchPreferences, saveUserSearchPreferences } from "@/server/services/user-search-preferences-service";
import { JobicySourceCard, SourceCard } from "./source-card";
import { parseSourceSyncForm, sourceSettingsHref, syncNotice, type SyncSearchParams } from "./sync-summary";

import { revalidateSyncPaths, runSettingsSourceSync } from "./source-sync-service";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

async function runSourceAction(formData: FormData) {
  "use server";

  const source = parseSourceSyncForm(formData, vacancySources);
  if (!source) redirect(sourceSettingsHref({ status: "error", message: "Source not specified" }));
  redirect(await runSettingsSourceSync(source));
}

async function savePreferencesAction(formData: FormData) {
  "use server";

  const ownerKey = await resolveOwnerKey().catch(() => null);
  if (!ownerKey || ownerKey === "default") {
    redirect(sourceSettingsHref({ status: "error", message: "A personal workspace is required" }));
  }

  const selectedDomains = formData.getAll("selectedDomains").filter(isItDomain);
  if (!selectedDomains.length) redirect("/settings#search-domains");
  const selectedStacks = formData.getAll("selectedStacks").filter((v): v is string => typeof v === "string");
  const rawKeywords = formData.get("customKeywords");
  const customKeywords = typeof rawKeywords === "string"
    ? rawKeywords.split(",").map((item) => item.trim()).filter(Boolean)
    : [];

  try {
    await saveUserSearchPreferences({ selectedDomains, selectedStacks, customKeywords }, ownerKey);
  } catch {
    // A rejected DB write must never be shown as a successful saved receipt.
    redirect("/settings?prefs=error#search-domains");
  }
  revalidateSyncPaths();
  redirect("/settings?prefs=saved#search-domains");
}

export default async function SettingsPage({ searchParams }: { searchParams?: Promise<SyncSearchParams & { prefs?: string }> }) {
  // Only native parsers have workspace counts and run history.
  const identityRequest = getCurrentIdentity();
  const [{ statuses, runs }, identity, params, jobicy, preferences] = await Promise.all([
    getParserOverview(12), identityRequest, searchParams,
    identityRequest.then(viewer => viewer.authenticated ? readJobicySourceStatus() : null).catch(() => null),
    getUserSearchPreferences().catch(() => null),
  ]);
  const notice = syncNotice(params, jobicy);
  const available = statuses.filter((s) => s.mode !== "planned" && s.configured);
  const connected = available.length + (jobicy ? 1 : 0);
  const total = statuses.length + (jobicy ? 1 : 0);
  const synced = available.filter((s) => s.latestRunStatus === "success").length;
  const anyRunning = available.some((s) => s.latestRunStatus === "running");
  const canSyncAll = available.some((s) => s.latestRunStatus !== "running") || !!jobicy?.canSync;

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

      <SearchPreferencesDraft unavailable={!preferences}>
      <section id="search-domains" aria-label="IT search directions" className="scroll-mt-20">
        {preferences ? <DomainPreferencesCard
          key={JSON.stringify(preferences)}
          initialDomains={preferences.isConfigured ? preferences.selectedDomains : []}
          initialStacks={preferences.selectedStacks}
          initialCustomKeywords={preferences.customKeywords}
          savedNotice={params?.prefs === "saved"}
          saveError={params?.prefs === "error"}
          saveAction={savePreferencesAction}
        /> : <p role="alert" className="rounded-lg border border-border bg-card p-3 text-sm">
          <JobText uk="Не вдалося завантажити напрями пошуку. Оновіть сторінку." en="Could not load your search directions. Reload the page." />
        </p>}
      </section>

      <section id="sources" aria-labelledby="sources-title" tabIndex={-1} className="scroll-mt-20 space-y-4 rounded-xl">
        <SourceSyncForm action={runSourceAction}>
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 id="sources-title" className="text-xl font-semibold tracking-tight">
                <JobText en="Vacancy sources" uk="Джерела вакансій" />
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {jobicy ? (
                  <JobText en={`Connected: ${connected} of ${total}`} uk={`Підключено: ${connected} із ${total}`} />
                ) : (
                  <JobText
                    en={`Connected: ${connected} of ${total} · Fully synced: ${synced}`}
                    uk={`Підключено: ${connected} із ${total} · Оновлено повністю: ${synced}`}
                  />
                )}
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
          <UnsavedSearchPreferencesNotice />
          <SyncProgress monitorRunning={anyRunning} />
          {notice ? (
            <div
              role={notice.status === "error" ? "alert" : "status"}
              className={cn(
                "flex min-w-0 items-start justify-between gap-2 rounded-xl border p-2 pl-3 text-sm",
                notice.status === "error" ? "border-destructive/40 bg-card text-card-foreground"
                  : notice.status === "partial" ? "border-transparent bg-warning text-warning-foreground"
                  : notice.status === "info" ? "border-transparent bg-info text-info-foreground"
                  : "border-transparent bg-success text-success-foreground",
              )}
            >
              <p className="min-w-0 self-center">
                {anyRunning || (jobicy && params?.jobicy) ? <strong className="block"><JobText en="Previous request" uk="Попередній запит" /></strong> : null}
                <JobText en={notice.en} uk={notice.uk} />
                {notice.retryAt ? (
                  <span className="block">
                    <JobText en="Try Jobicy again after (Kyiv): " uk="Спробуйте оновити Jobicy після (за Києвом): " />
                    <SyncTime date={notice.retryAt} notBefore />
                  </span>
                ) : null}
              </p>
              <Link href="/settings#sources" className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg focus-visible:outline-ring">
                <XIcon className="size-4" aria-hidden="true" />
                <span className="sr-only"><JobText en="Dismiss" uk="Закрити повідомлення" /></span>
              </Link>
            </div>
          ) : null}
          {total > 0 ? (
            <div className={cn("grid min-w-0 grid-cols-1 items-start gap-3", jobicy ? "@min-[40rem]:grid-cols-2" : "@min-[54rem]:grid-cols-3")}>
              {statuses.map((source) => <SourceCard key={source.source} source={source} />)}
              {jobicy ? <JobicySourceCard source={jobicy} /> : null}
            </div>
          ) : (
            <p className="rounded-xl border border-border bg-card p-4 text-sm text-card-foreground">
              <JobText en="No sources are available right now." uk="Зараз немає доступних джерел." />
            </p>
          )}
        </SourceSyncForm>
      </section>

      </SearchPreferencesDraft>

      <SyncScheduleStatus
        automaticSyncConfigured={isAutomaticSyncConfigured()}
        latestAutomaticRunAt={runs.find((run) => run.triggerType === "cron")?.startedAt ?? null}
        latestManualRunAt={runs.find((run) => run.triggerType === "manual")?.startedAt ?? null}
      />
    </div>
  );
}
