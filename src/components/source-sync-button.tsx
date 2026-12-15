"use client";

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

export function SyncProgress() {
  const { pending } = useFormStatus();
  const { t } = useLanguage();
  return <p role="status" className={pending ? "rounded-lg bg-info p-3 text-sm text-info-foreground" : "sr-only"}>
    {pending ? t("sync.parsing") : ""}
  </p>;
}
