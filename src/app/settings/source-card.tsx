import { ChevronDownIcon, CircleAlertIcon, CircleCheckIcon, CircleDotIcon, RefreshCwIcon } from "lucide-react";
import { JobText } from "@/components/common/job-text";
import { SyncTime } from "@/components/settings/sync-schedule-status";
import { SourceSyncButton } from "@/components/source-sync-button";
import type { VacancySource } from "@/features/vacancies/types";
import type { SourceStatusItem } from "@/server/services/source-monitoring-service";

const descriptions = {
  dou: { en: "Tech roles from DOU Jobs.", uk: "Вакансії у сфері IT з DOU Jobs." },
  djinni: { en: "Job listings from Djinni.", uk: "Оголошення про роботу з Djinni." },
  robota: { en: "QA roles from robota.ua.", uk: "Вакансії для QA з robota.ua." },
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

export function SourceCard({ source }: { source: SourceStatusItem }) {
  const { icon: Icon, color, ...label } = stateLabel(source);
  const running = source.latestRunStatus === "running";
  const stats = source.latestRunStats;
  const titleId = `source-${source.source}`;

  return (
    <article aria-labelledby={titleId} className="@container rounded-xl border border-border bg-card text-card-foreground shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 p-3 @sm:p-4">
        <div className="flex min-w-0 flex-1 basis-28 flex-col items-start gap-1.5 @sm:flex-row @sm:items-center @sm:gap-3">
          <h3 id={titleId} className="min-w-0 text-base font-semibold wrap-anywhere">{source.name}</h3>
          <span className={`inline-flex max-w-full items-center gap-1 rounded-md px-2 py-1 text-xs font-medium ${color}`}>
            <Icon aria-hidden="true" className="size-3.5 shrink-0" />
            <JobText {...label} />
          </span>
        </div>
        {source.mode !== "planned" && source.configured ? (
          <SourceSyncButton source={source.source} name={source.name} disabled={running} />
        ) : null}
      </div>
      <details className="group border-t border-border">
        <summary className="flex min-h-11 list-none flex-wrap items-center justify-between gap-2 rounded-b-xl px-3 py-2 text-sm outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring @sm:px-4 [&::-webkit-details-marker]:hidden">
          <span className="text-muted-foreground">
            <JobText en="Jobs in your workspace: " uk="У вашій базі: " />
            <b className="font-semibold text-card-foreground tabular-nums">{source.vacancyCount}</b>
          </span>
          <span className="inline-flex items-center gap-1 font-medium text-primary">
            <JobText en="Details" uk="Деталі" />
            <span className="sr-only"> {source.name}</span>
            <ChevronDownIcon aria-hidden="true" className="size-4 shrink-0 motion-safe:transition-transform group-open:rotate-180" />
          </span>
        </summary>
        <div className="space-y-3 border-t border-border p-3 text-sm @sm:p-4">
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
        </div>
      </details>
    </article>
  );
}
