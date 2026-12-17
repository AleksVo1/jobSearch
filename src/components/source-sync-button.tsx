"use client";

import { createContext, useContext, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useFormStatus } from "react-dom";
import { LoaderCircleIcon, RefreshCwIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/components/providers/language-provider";
import { useSearchPreferencesDraft } from "@/components/settings/search-preferences-draft";
import { createSourceSyncRequest, isSettingsSyncSource, type SettingsSyncResponse } from "@/features/vacancies/settings-source-sync-request";
import type { VacancySource } from "@/features/vacancies/types";

type SyncTarget =
  | { source: VacancySource | "jobicy"; name: string }
  | { source: "all"; name?: never };

const SettingsSyncContext = createContext<SettingsSyncResponse>({ kind: "idle" });

export function SourceSyncForm({ action, children }: {
  action: (data: FormData) => void | Promise<void>;
  children: ReactNode;
}) {
  const [state, update] = useState<SettingsSyncResponse>({ kind: "idle" });
  const [control] = useState(createSourceSyncRequest);
  const router = useRouter();
  const draft = useSearchPreferencesDraft();
  useEffect(() => () => control.cancel(), [control]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (draft?.blocked) return;
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    if (!(submitter instanceof HTMLButtonElement) || !isSettingsSyncSource(submitter.value)) return;
    void control.run(submitter.value, {
      update,
      // Navigate with a GET for the server-confirmed result, never re-submit.
      confirmed: (href) => window.location.assign(href),
      reread: () => router.refresh(),
    });
  }

  return <SettingsSyncContext.Provider value={state}>
    <form action={action} onSubmit={submit} className="space-y-4">{children}</form>
  </SettingsSyncContext.Provider>;
}

export function SourceSyncButton({ source, name, disabled = false }: SyncTarget & { disabled?: boolean }) {
  // One form prevents an overlapping "Sync all" while a source is pending.
  const { pending, data } = useFormStatus();
  const state = useContext(SettingsSyncContext);
  const draft = useSearchPreferencesDraft();
  const { language } = useLanguage();
  const uk = language === "uk";
  const busy = state.kind === "pending" ? state.source === source : pending && data?.get("source") === source;
  const label = source === "all" ? (uk ? "Оновити всі" : "Sync all") : (uk ? "Оновити" : "Sync");
  const Icon = busy ? LoaderCircleIcon : RefreshCwIcon;

  return (
    <Button
      type="submit"
      name="source"
      value={source}
      variant={source === "all" ? "default" : "outline"}
      disabled={pending || state.kind === "pending" || disabled || draft?.blocked}
      aria-busy={busy}
      className="h-auto min-h-11 min-w-0 max-w-full whitespace-normal py-2 sm:h-auto"
    >
      <Icon className={busy ? "size-4 motion-safe:animate-spin" : "size-4"} aria-hidden="true" />
      {busy ? (uk ? "Оновлюємо…" : "Syncing…") : label}
      {name ? <span className="sr-only"> {name}</span> : null}
    </Button>
  );
}

export function SyncProgress({ monitorRunning = false }: { monitorRunning?: boolean }) {
  const { pending: formPending } = useFormStatus();
  const state = useContext(SettingsSyncContext);
  const pending = formPending || state.kind === "pending";
  const router = useRouter();
  // Another tab or cron can complete a run after this page has rendered.
  // Re-read status only; never submit a form or initiate a provider request.
  useEffect(() => {
    if (!(monitorRunning || state.kind === "pending") || formPending) return;
    const refresh = () => { if (document.visibilityState === "visible") router.refresh(); };
    const timer = window.setInterval(refresh, 15_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [monitorRunning, formPending, state.kind, router]);
  const { t, language } = useLanguage();
  if (state.kind === "unconfirmed") {
    return <div role="status" className="rounded-lg bg-info p-3 text-sm text-info-foreground">
      <p>{language === "uk"
        ? "Сайт не отримав підтвердження. Оновлення може ще тривати. Перевірте статус джерел перед повторним запуском."
        : "No confirmation was received. The sync may still be running. Check source status before trying again."}</p>
      <Button type="button" variant="outline" onClick={() => router.refresh()} className="mt-2">
        {language === "uk" ? "Перевірити статус" : "Check status"}
      </Button>
    </div>;
  }
  return <p role="status" className={pending ? "rounded-lg bg-info p-3 text-sm text-info-foreground" : "sr-only"}>
    {pending ? t("sync.parsing") : ""}
  </p>;
}
