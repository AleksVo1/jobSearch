"use client";

import { useFormStatus } from "react-dom";
import { LoaderCircleIcon, RefreshCwIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/components/providers/language-provider";

export function SourceSyncButton({
  name,
  disabled = false,
  variant = "outline",
  label,
  pendingLabel,
}: {
  name?: string;
  disabled?: boolean;
  variant?: "default" | "outline";
  label?: string;
  pendingLabel?: string;
}) {
  const { pending } = useFormStatus();
  const { t } = useLanguage();
  const isDisabled = pending || disabled;
  const idleText = label ?? `${t("sync.sync")} ${name ?? ""}`.trim();
  const busyText = pendingLabel ?? `${t("sync.syncing")} ${name ?? ""}…`.trim();

  return (
    <div className="space-y-1.5" aria-busy={pending}>
      <Button type="submit" variant={variant} disabled={isDisabled} className="w-full sm:w-auto">
        {pending ? (
          <LoaderCircleIcon className="size-4 animate-spin" aria-hidden="true" />
        ) : (
          <RefreshCwIcon className="size-3.5" aria-hidden="true" />
        )}
        {pending ? busyText : idleText}
      </Button>
      {pending ? (
        <p role="status" aria-live="polite" className="text-xs text-sky-700">
          {t("sync.parsing")}
        </p>
      ) : null}
    </div>
  );
}
