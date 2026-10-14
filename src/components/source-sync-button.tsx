"use client";

import { useFormStatus } from "react-dom";
import { LoaderCircleIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/components/providers/language-provider";

export function SourceSyncButton({ name }: { name: string }) {
  const { pending } = useFormStatus();
  const { t } = useLanguage();
  return (
    <div className="space-y-2" aria-busy={pending}>
      <Button type="submit" variant="outline" disabled={pending}>
        {pending && <LoaderCircleIcon className="size-4 animate-spin" aria-hidden="true" />}
        {pending ? `${t("sync.syncing")} ${name}…` : `${t("sync.sync")} ${name}`}
      </Button>
      <p role="status" aria-live="polite" className="text-xs text-sky-700">
        {pending ? t("sync.parsing") : ""}
      </p>
    </div>
  );
}
