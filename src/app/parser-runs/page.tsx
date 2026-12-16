import Link from "next/link";
import { ArrowLeftIcon, ChevronDownIcon } from "lucide-react";

import { JobText } from "@/components/common/job-text";
import { SyncTime } from "@/components/settings/sync-schedule-status";
import { buttonVariants } from "@/components/ui/button";
import { formatVacancySource } from "@/features/vacancies/types";
import { cn } from "@/lib/utils";
import {
  hasRecordedStats,
  listRecentParserErrors,
  listRecentParserRuns,
  type ParserRunListItem,
} from "@/server/services/source-monitoring-service";
import { durationLabel, errorReason, statusLabel, triggerLabel } from "./history-copy";

export const dynamic = "force-dynamic";

const initialLimit = 3;
const historyLimit = 20;

export default async function ParserRunsPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const expanded = (await searchParams)?.runs === "all";
  const [runResult, errorResult] = await Promise.allSettled([
    listRecentParserRuns(expanded ? historyLimit : initialLimit + 1),
    listRecentParserErrors(historyLimit),
  ]);
  const runs = runResult.status === "fulfilled" ? runResult.value : null;
  const errors = errorResult.status === "fulfilled" ? errorResult.value : null;
  const visibleRuns = runs?.slice(0, expanded ? historyLimit : initialLimit);

  return (
    <div className="@container mx-auto w-full min-w-0 max-w-5xl space-y-5 wrap-anywhere" data-native-i18n>
      <header className="space-y-1 border-b border-border pb-3">
        <Link href="/settings" prefetch={false}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg text-sm font-medium text-primary hover:underline">
          <ArrowLeftIcon aria-hidden="true" className="size-4 shrink-0" />
          <JobText en="Settings" uk="Налаштування" />
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">
          <JobText en="Sync history" uk="Історія оновлень" />
        </h1>
        <p className="text-sm text-muted-foreground">
          <JobText
            en="Service-wide updates for DOU, Djinni and robota.ua. All times are in Kyiv time."
            uk="Оновлення DOU, Djinni й robota.ua для всього сервісу. Час за Києвом."
          />
        </p>
      </header>

      <section aria-labelledby="runs-title" className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="runs-title" className="text-lg font-semibold">
            <JobText en="Recent runs" uk="Останні запуски" />
          </h2>
          {visibleRuns && visibleRuns.length > 0 ? (
            <p className="text-sm tabular-nums text-muted-foreground">
              <JobText en={`Runs shown: ${visibleRuns.length}`} uk={`Показано запусків: ${visibleRuns.length}`} />
            </p>
          ) : null}
        </div>
        {!visibleRuns ? (
          <Unavailable expanded={expanded} />
        ) : visibleRuns.length ? (
          visibleRuns.map(run => <RunCard key={run.id} run={run} />)
        ) : (
          <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">
            <JobText en="No syncs yet. The first run will appear here." uk="Оновлень ще не було. Перший запуск з’явиться тут." />
          </p>
        )}
        {runs && runs.length > initialLimit ? (
          <div className="flex justify-center">
            <Link href={expanded ? "/parser-runs" : "/parser-runs?runs=all"} scroll={expanded} prefetch={false}
              className={cn(buttonVariants({ variant: "outline" }), "min-h-11")}>
              {expanded
                ? <JobText en={`Show latest ${initialLimit}`} uk={`Показати останні ${initialLimit}`} />
                : <JobText en={`Show up to ${historyLimit} runs`} uk={`Показати до ${historyLimit} запусків`} />}
            </Link>
          </div>
        ) : null}
      </section>

      <section aria-labelledby="errors-title" className="space-y-3">
        <h2 id="errors-title" className="text-lg font-semibold">
          <JobText en="Recent errors" uk="Останні помилки" />
        </h2>
        {!errors ? (
          <Unavailable expanded={expanded} />
        ) : errors.length ? (
          <details className="group rounded-xl border bg-card text-sm text-card-foreground">
            <summary className="flex min-h-11 list-none items-center justify-between gap-2 rounded-xl px-3 py-2 font-medium hover:bg-muted [&::-webkit-details-marker]:hidden">
              <JobText en={`Error records: ${errors.length}`} uk={`Записів про помилки: ${errors.length}`} />
              <ChevronDownIcon aria-hidden="true" className="size-4 shrink-0 motion-safe:transition-transform group-open:rotate-180" />
            </summary>
            <ul className="divide-y border-t">
              {errors.map(error => (
                <li key={error.id} className="space-y-1 px-3 py-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <strong className="font-semibold">{formatVacancySource(error.source)}</strong>
                    <span className="text-xs text-muted-foreground"><SyncTime date={error.occurredAt} /></span>
                  </div>
                  <p><JobText {...errorReason(error.code)} /></p>
                  {error.retryable ? (
                    <p className="text-xs text-muted-foreground">
                      <JobText en="You can try syncing again later." uk="Спробуйте оновити джерело пізніше." />
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          </details>
        ) : (
          <p className="text-sm text-muted-foreground">
            <JobText en="No errors recorded." uk="Помилок не зафіксовано." />
          </p>
        )}
      </section>
    </div>
  );
}

function RunCard({ run }: { run: ParserRunListItem }) {
  const { color, ...status } = statusLabel(run.status);
  const recorded = hasRecordedStats(run);
  const duration = recorded ? durationLabel(run.durationMs) : null;

  return (
    <article aria-labelledby={`run-${run.id}`} className="space-y-3 rounded-xl border bg-card p-3 text-sm text-card-foreground shadow-sm @sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <h3 id={`run-${run.id}`} className="text-base font-semibold">{formatVacancySource(run.source)}</h3>
          <span className={cn("rounded-md px-2 py-1 text-xs font-medium", color)}><JobText {...status} /></span>
          <span className="text-xs text-muted-foreground"><JobText {...triggerLabel(run.triggerType)} /></span>
        </div>
        <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs tabular-nums text-muted-foreground">
          <span><JobText en="Started: " uk="Початок: " /><SyncTime date={run.startedAt} /></span>
          {duration ? <span><JobText en="Duration: " uk="Тривалість: " /><JobText {...duration} /></span> : null}
        </p>
      </div>
      {recorded ? (
        <dl className="grid grid-cols-2 gap-2 @min-[22rem]:grid-cols-3 @min-[44rem]:grid-cols-6">
          {[
            { en: "Fetched", uk: "Отримано", value: run.fetchedCount },
            { en: "Accepted", uk: "Прийнято", value: run.acceptedCount },
            { en: "New", uk: "Нових", value: run.createdCount },
            { en: "Updated", uk: "Оновлено", value: run.updatedCount },
            { en: "Duplicates", uk: "Повторів", value: run.duplicateCount },
            { en: "Errors", uk: "Помилок", value: run.errorCount },
          ].map(({ en, uk, value }) => (
            <div key={en} className="min-w-0 rounded-lg bg-muted px-2 py-1.5 text-foreground">
              <dt className="text-xs text-muted-foreground"><JobText uk={uk} en={en} /></dt>
              <dd className="text-base font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="text-sm text-muted-foreground">
          {run.status === "running"
            ? <JobText en="Results will appear when the sync finishes." uk="Підсумки з’являться після завершення оновлення." />
            : <JobText en="No totals were recorded for this run." uk="Підсумки цього запуску не збережено." />}
        </p>
      )}
    </article>
  );
}

function Unavailable({ expanded }: { expanded: boolean }) {
  return (
    <p role="alert" className="flex flex-wrap items-center justify-between gap-x-3 rounded-xl bg-warning px-3 py-2 text-sm text-warning-foreground">
      <JobText en="Could not load this section." uk="Не вдалося завантажити цей розділ." />
      <a className="inline-flex min-h-11 items-center rounded-md font-medium underline underline-offset-4" href={expanded ? "/parser-runs?runs=all" : "/parser-runs"}>
        <JobText en="Try again" uk="Спробувати ще раз" />
      </a>
    </p>
  );
}
