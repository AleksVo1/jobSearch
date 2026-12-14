"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { JobText } from "@/components/common/job-text";
import { Button } from "@/components/ui/button";
import { createJobicyManualRefresh, type JobicyRefreshState } from "@/features/vacancies/jobicy-manual-refresh";

const messages: Record<Exclude<JobicyRefreshState["kind"], "idle">, readonly [en: string, uk: string]> = {
  loading: ["Refreshing Jobicy…", "Оновлюємо Jobicy…"],
  complete: ["Jobicy refresh complete.", "Оновлення Jobicy завершено."],
  partial: ["Jobicy refresh was incomplete. Some results may be missing.", "Не вдалося повністю оновити Jobicy. Частина результатів може бути відсутня."],
  busy: ["A Jobicy refresh is already in progress.", "Jobicy вже оновлюється."],
  backoff: ["Too many Jobicy refresh requests. Try again later.", "Забагато запитів на оновлення Jobicy. Спробуйте пізніше."],
  unavailable: ["Jobicy refresh is unavailable right now.", "Оновлення Jobicy зараз недоступне."],
  unconfirmed: ["Couldn’t confirm the Jobicy refresh.", "Не вдалося підтвердити оновлення Jobicy."],
};

export function JobicyRefreshControl() {
  const router = useRouter();
  const [control] = useState(createJobicyManualRefresh);
  const [state, update] = useState<JobicyRefreshState>({ kind: "idle" });
  const [reading, startReading] = useTransition();
  useEffect(() => () => control.cancel(), [control]);

  const pending = state.kind === "loading" || reading;
  const retry = state.kind === "backoff" && state.retryAt !== null ? new Date(state.retryAt) : null;
  const text = state.kind === "idle" ? null : retry
    ? ["Too many Jobicy refresh requests. Try again after", "Забагато запитів на оновлення Jobicy. Спробуйте після"]
    : messages[state.kind];
  function retryTime(language: "en-GB" | "uk-UA") {
    return retry ? `${new Intl.DateTimeFormat(language, {
      dateStyle: "medium", timeStyle: "medium", timeZone: "UTC",
    }).format(retry)} UTC.` : "";
  }

  return (
    <div className="grid min-w-0 gap-2 pt-2" data-jobicy-refresh-state={state.kind}>
      <Button type="button" variant="outline" size="sm"
        aria-disabled={pending || undefined}
        onClick={() => {
          if (pending) return;
          void control.run({ update, reread: () => startReading(() => router.refresh()) });
        }}
        className="h-auto min-h-10 max-w-full justify-self-start whitespace-normal text-start focus-visible:ring-2">
        <JobText en="Refresh Jobicy" uk="Оновити Jobicy" />
      </Button>
      <p role="status" aria-live="polite" aria-atomic="true" className="text-sm text-card-foreground">
        {text ? <JobText en={text[0]} uk={text[1]} /> : null}
        {retry ? <> <time dateTime={retry.toISOString()}><JobText en={retryTime("en-GB")} uk={retryTime("uk-UA")} /></time></> : null}
      </p>
    </div>
  );
}
