import { Clock3Icon } from "lucide-react";
import { JobText } from "@/components/common/job-text";
import { AUTOMATIC_SYNC_TIMEZONE, getAutomaticSyncTimes } from "@/server/cron/automatic-sync-schedule";

const kyivTime = { timeZone: AUTOMATIC_SYNC_TIMEZONE, dateStyle: "medium", timeStyle: "short" } as const;
const en = new Intl.DateTimeFormat("en-GB", kyivTime);
const uk = new Intl.DateTimeFormat("uk-UA", kyivTime);

export function SyncTime({ date, notBefore = false }: { date: Date | null; notBefore?: boolean }) {
  if (!date) return <JobText en="No recent record" uk="Немає даних" />;
  // A minute-only label must not invite a retry before the gate opens.
  const display = notBefore ? new Date(Math.ceil(date.getTime() / 60_000) * 60_000) : date;
  return (
    <time dateTime={date.toISOString()}>
      <JobText en={en.format(display)} uk={uk.format(display)} />
    </time>
  );
}

export function SyncScheduleStatus({
  automaticSyncConfigured,
  latestAutomaticRunAt,
  latestManualRunAt,
}: {
  automaticSyncConfigured: boolean;
  latestAutomaticRunAt: Date | null;
  latestManualRunAt: Date | null;
}) {
  const windows = getAutomaticSyncTimes();

  return (
    <section className="flex items-start gap-3 rounded-xl bg-muted px-4 py-3 text-sm text-foreground">
      <Clock3Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0 space-y-1">
        <h2 className="font-medium"><JobText en="DOU, Djinni and robota.ua · Kyiv time" uk="DOU, Djinni й robota.ua · час за Києвом" /></h2>
        <p className="text-muted-foreground">
          <JobText en="Last manual start: " uk="Останній ручний запуск: " />
          <SyncTime date={latestManualRunAt} />
        </p>
        {automaticSyncConfigured ? (
          <>
            <p className="text-muted-foreground">
              <JobText en="Last automatic start: " uk="Останній автоматичний запуск: " />
              <SyncTime date={latestAutomaticRunAt} />
            </p>
            <p className="text-muted-foreground">
              <JobText
                en={`Automatic sync windows open at ${windows.join(" and ")}. Check sync history for actual runs.`}
                uk={`Вікна автоматичного оновлення відкриваються о ${windows.join(" та ")}. Фактичні запуски дивіться в історії.`}
              />
            </p>
          </>
        ) : null}
      </div>
    </section>
  );
}
