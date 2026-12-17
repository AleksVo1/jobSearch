"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useFormStatus } from "react-dom";
import { LoaderCircleIcon, RefreshCwIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/components/providers/language-provider";
import type { VacancySource } from "@/features/vacancies/types";

type SyncTarget =
  | { source: VacancySource | "jobicy"; name: string }
  | { source: "all"; name?: never };

export function SourceSyncButton({ source, name, disabled = false }: SyncTarget & { disabled?: boolean }) {
  // One form prevents an overlapping "Sync all" while a source is pending.
  const { pending, data } = useFormStatus();
  const { language } = useLanguage();
  const uk = language === "uk";
  const busy = pending && data?.get("source") === source;
  const label = source === "all" ? (uk ? "Оновити всі" : "Sync all") : (uk ? "Оновити" : "Sync");
  const Icon = busy ? LoaderCircleIcon : RefreshCwIcon;

  return (
    <Button
      type="submit"
      name="source"
      value={source}
      variant={source === "all" ? "default" : "outline"}
      disabled={pending || disabled}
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
  const { pending } = useFormStatus();
  const router = useRouter();
  // Another tab or cron can complete a run after this page has rendered.
  // Re-read status only; never submit a form or initiate a provider request.
  useEffect(() => {
    if (!monitorRunning || pending) return;
    const refresh = () => { if (document.visibilityState === "visible") router.refresh(); };
    const timer = window.setInterval(refresh, 15_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [monitorRunning, pending, router]);
  const { t } = useLanguage();
  return <p role="status" className={pending ? "rounded-lg bg-info p-3 text-sm text-info-foreground" : "sr-only"}>
    {pending ? t("sync.parsing") : ""}
  </p>;
}
