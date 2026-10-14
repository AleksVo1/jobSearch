"use client";

import { formatDistanceToNow } from "date-fns";
import { uk } from "date-fns/locale";

import { useLanguage } from "@/components/providers/language-provider";

export function SyncScheduleStatus({
  automaticSyncConfigured,
  latestAutomaticRunAt,
  latestManualRunAt,
}: {
  automaticSyncConfigured: boolean;
  latestAutomaticRunAt: Date | null;
  latestManualRunAt: Date | null;
}) {
  const { language, t } = useLanguage();
  const latestRunAt = automaticSyncConfigured ? latestAutomaticRunAt : latestManualRunAt;

  if (!latestRunAt) {
    return <>{automaticSyncConfigured ? t("sync.automaticWaiting") : t("sync.manualNone")}</>;
  }

  const relativeTime = formatDistanceToNow(latestRunAt, {
    addSuffix: true,
    locale: language === "uk" ? uk : undefined,
  });
  const prefix = automaticSyncConfigured ? t("sync.automaticLast") : t("sync.manualLast");

  return <>{prefix} {relativeTime}.</>;
}
