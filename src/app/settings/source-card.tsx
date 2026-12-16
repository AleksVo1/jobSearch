import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronDownIcon, CircleAlertIcon, CircleCheckIcon, CircleDotIcon, RefreshCwIcon } from "lucide-react";
import { JobText } from "@/components/common/job-text";
import { SyncTime } from "@/components/settings/sync-schedule-status";
import { SourceSyncButton } from "@/components/source-sync-button";
import type { VacancySource } from "@/features/vacancies/types";
import type { JobicySourceStatus } from "@/server/services/jobicy-source-sync";
import type { SourceStatusItem } from "@/server/services/source-monitoring-service";

const descriptions = {
  dou: { en: "IT & tech roles from DOU Jobs.", uk: "Вакансії у сфері IT з DOU Jobs." },
  djinni: { en: "IT job listings from Djinni.", uk: "IT-оголошення про роботу з Djinni." },
  robota: { en: "IT roles from robota.ua.", uk: "IT-вакансії з robota.ua." },
} satisfies Record<VacancySource, { en: string; uk: string }>;

function stateLabel({ state, latestRunStatus, configured, mode }: SourceStatusItem) {
  const neutral = { icon: CircleDotIcon, color: "bg-muted text-foreground" };
  const warning = { icon: CircleAlertIcon, color: "bg-warning text-warning-foreground" };
  if (mode === "planned") return { ...neutral, en: "Planned", uk: "Заплановано" };
  if (!configured) return { ...warning, en: "Setup required", uk: "Потрібне налаштування" };
  if (latestRunStatus === "running") {
    return { icon: RefreshCwIcon, color: "bg-info text-info-foreground", en: "Syncing", uk: "Оновлюємо" };
  }
  if (latestRunStatus === "partial") return { ...warning, en: "Partial sync", uk: "Частково" };
  if (state === "error" && !latestRunStatus) return { ...warning, en: "Previous error", uk: "Помилка в історії" };
  if (latestRunStatus === "failed") {
    return { icon: CircleAlertIcon, color: "bg-destructive/10 text-card-foreground", en: "Sync failed", uk: "Збій оновлення" };
  }
  if (state === "healthy") {
    return { icon: CircleCheckIcon, color: "bg-success text-success-foreground", en: "Synced", uk: "Оновлено" };
  }
  return { ...neutral, en: "Ready", uk: "Готово" };
}

function SourceFrame({ source, name, badge, canSync, running, count, timing, children }: {
  source: VacancySource | "jobicy";
  name: string;
  badge: ReturnType<typeof stateLabel>;
  canSync: boolean;
  running?: boolean;
  count: ReactNode;
  timing?: ReactNode;
  children: ReactNode;
}) {
  const { icon: Icon, color, ...label } = badge;
  const titleId = `source-${source}`;

  return (
    <article aria-labelledby={titleId} className="@container rounded-xl border border-border bg-card text-card-foreground shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 p-3 @sm:p-4">
        <div className="flex min-w-0 flex-1 basis-28 flex-col items-start gap-1.5 @sm:flex-row @sm:items-center @sm:gap-3">
          <h3 id={titleId} className="min-w-0 text-base font-semibold wrap-anywhere">{name}</h3>
          <span className={`inline-flex max-w-full items-center gap-1 rounded-md px-2 py-1 text-xs font-medium ${color}`}>
            <Icon aria-hidden="true" className="size-3.5 shrink-0" />
            <JobText {...label} />
          </span>
        </div>
        {canSync ? <SourceSyncButton source={source} name={name} disabled={running} /> : null}
      </div>
      {timing}
      <details className="group border-t border-border">
        <summary className="flex min-h-11 list-none flex-wrap items-center justify-between gap-2 rounded-b-xl px-3 py-2 text-sm outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring @sm:px-4 [&::-webkit-details-marker]:hidden">
          <span className="text-muted-foreground">{count}</span>
          <span className="inline-flex items-center gap-1 font-medium text-primary">
            <JobText en="Details" uk="Деталі" />
            <span className="sr-only"> {name}</span>
            <ChevronDownIcon aria-hidden="true" className="size-4 shrink-0 motion-safe:transition-transform group-open:rotate-180" />
          </span>
        </summary>
        <div className="space-y-3 border-t border-border p-3 text-sm @sm:p-4">{children}</div>
      </details>
    </article>
  );
}

const jobicyAttempts = {
  complete: { en: "Completed", uk: "Завершено" },
  running: { en: "Syncing", uk: "Оновлюємо" },
  partial: { en: "Incomplete sync", uk: "Неповне оновлення" },
  failed: { en: "Sync failed", uk: "Збій оновлення" },
  backoff: { en: "Rate limited", uk: "Ліміт запитів" },
  interrupted: { en: "Sync interrupted", uk: "Оновлення перервано" },
} as const;

function jobicyBadge({ canSync, freshness, latestAttempt }: JobicySourceStatus) {
  const neutral = { icon: CircleDotIcon, color: "bg-muted text-foreground" };
  if (!canSync) return { ...neutral, en: "Sync paused", uk: "Оновлення призупинено" };
  if (latestAttempt && latestAttempt.outcome !== "complete") {
    const running = latestAttempt.outcome === "running";
    return {
      icon: running ? RefreshCwIcon : CircleAlertIcon,
      color: running ? "bg-info text-info-foreground" : "bg-warning text-warning-foreground",
      ...jobicyAttempts[latestAttempt.outcome],
    };
  }
  if (freshness === "fresh") return { icon: CircleCheckIcon, color: "bg-success text-success-foreground", en: "Synced", uk: "Оновлено" };
  return freshness === "stale" ? { ...neutral, en: "Needs an update", uk: "Потрібне оновлення" }
    : { ...neutral, en: "No recent data", uk: "Немає свіжих даних" };
}

// The shared catalog can be checked successfully without adding a new job.
export function JobicySourceCard({ source }: { source: JobicySourceStatus }) {
  const { canSync, freshness, selectedCount, snapshotAt, retryAt, latestAttempt } = source;
  const count = selectedCount === null || freshness === "unavailable" ? (
    <JobText en="Count unavailable" uk="Кількість невідома" />
  ) : (
    <>
      <JobText en="Jobs in this selection: " uk="Вакансій у добірці: " />
      <b className="font-semibold text-card-foreground tabular-nums">{selectedCount}</b>
    </>
  );
  const timing = (
    <div className="space-y-1 px-3 pb-3 text-xs text-muted-foreground @sm:px-4">
      <p>
        <JobText en="Last successful sync (Kyiv): " uk="Останнє успішне оновлення (Київ): " />
        <SyncTime date={snapshotAt ? new Date(snapshotAt) : null} />
      </p>
      {canSync && retryAt ? (
        <p>
          <JobText en="Next check no earlier than (Kyiv): " uk="Наступна перевірка не раніше (Київ): " />
          <SyncTime date={new Date(retryAt)} notBefore />
        </p>
      ) : null}
    </div>
  );
  return (
    <SourceFrame source="jobicy" name="Jobicy" canSync={canSync} count={count}
      badge={jobicyBadge(source)} timing={timing}>
      {latestAttempt ? (
        <p>
          <JobText en="Last attempt (Kyiv): " uk="Остання спроба (Київ): " />
          <SyncTime date={new Date(latestAttempt.at)} /> · <JobText {...jobicyAttempts[latestAttempt.outcome]} />
        </p>
      ) : null}
      <p className="text-muted-foreground">
        <JobText
          en="All accounts share this selection. Jobicy is checked at most once an hour. If there are no new matches, the count may stay the same."
          uk="Добірка спільна для всіх акаунтів. Перевіряти Jobicy можна не частіше ніж раз на годину. Якщо нових збігів немає, кількість вакансій може не змінитися."
        />
      </p>
      <Link href="/vacancies?source=external-jobicy" prefetch={false}
        className="inline-flex min-h-11 items-center rounded-lg font-medium text-primary underline underline-offset-4 focus-visible:outline-ring">
        <JobText en="View Jobicy jobs" uk="Переглянути вакансії Jobicy" />
      </Link>
    </SourceFrame>
  );
}

export function SourceCard({ source }: { source: SourceStatusItem }) {
  const running = source.latestRunStatus === "running";
  const stats = source.latestRunStats;
  return (
    <SourceFrame source={source.source} name={source.name} badge={stateLabel(source)}
      canSync={source.mode !== "planned" && source.configured} running={running}
      count={<>
        <JobText en="Jobs in your workspace: " uk="У вашій базі: " />
        <b className="font-semibold text-card-foreground tabular-nums">{source.vacancyCount}</b>
      </>}>
          {source.latestRunStatus === "failed" ? (
            <p className="rounded-lg bg-warning px-3 py-2 text-warning-foreground">
              <JobText en="Sync didn’t finish. Check the history and try again." uk="Оновлення не завершилося. Перевірте історію та спробуйте ще раз." />
            </p>
          ) : source.latestRunStatus === "partial" ? (
            <p className="rounded-lg bg-warning px-3 py-2 text-warning-foreground">
              <JobText en="Some listings may be missing. Run another sync to check for more." uk="Частина вакансій могла не потрапити до стрічки. Оновіть джерело ще раз." />
            </p>
          ) : null}
          <div className="space-y-1 text-muted-foreground">
            <p><JobText {...descriptions[source.source]} /></p>
            <p className="flex flex-wrap gap-1.5 text-xs [&>span]:rounded [&>span]:bg-muted [&>span]:px-1.5 [&>span]:py-1">
              {source.configured ? <JobText en="Connected" uk="Підключено" /> : <JobText en="Not set up" uk="Не налаштовано" />}
              {source.mode === "api" ? <span>API</span> : source.mode === "direct" ? <JobText en="Direct" uk="Напряму" /> : null}
              <JobText en={`Priority ${source.priority}`} uk={`Пріоритет: ${source.priority}`} />
            </p>
          </div>
          <dl className="grid gap-3 @sm:grid-cols-2">
            <div>
              <dt className="text-xs text-muted-foreground"><JobText en="Last attempt · Kyiv" uk="Остання спроба · Київ" /></dt>
              <dd><SyncTime date={source.lastRunAt} /></dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground"><JobText en="Last full sync · Kyiv" uk="Останнє повне оновлення · Київ" /></dt>
              <dd><SyncTime date={source.lastFullSuccessAt} /></dd>
            </div>
          </dl>
          {stats && !running ? (
            <div>
              <h4 className="mb-2 text-sm font-medium"><JobText en="Latest service run" uk="Останній запуск сервісу" /></h4>
              <dl className="grid grid-cols-2 gap-2 @sm:grid-cols-3">
                {[
                  { en: "Fetched", uk: "Отримано", value: stats.fetchedCount },
                  { en: "New", uk: "Нових", value: stats.createdCount },
                  { en: "Updated", uk: "Оновлено", value: stats.updatedCount },
                  { en: "Duplicates", uk: "Повторів", value: stats.duplicateCount },
                  { en: "Deferred", uk: "Відкладено", value: stats.deferredCount },
                  { en: "Errors", uk: "Помилок", value: stats.errorCount },
                ].map(({ en, uk, value }) => (
                  <div key={en} className="min-w-0 rounded-lg bg-muted px-2 py-1.5 text-foreground">
                    <dt className="text-xs text-muted-foreground"><JobText uk={uk} en={en} /></dt>
                    <dd className="font-medium tabular-nums">
                      {value ?? <span className="text-xs"><JobText en="Not reported" uk="Немає даних" /></span>}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          ) : null}
    </SourceFrame>
  );
}
