"use client";

import { useLanguage } from "@/components/providers/language-provider";
import { Badge } from "@/components/ui/badge";
import {
  applicationStatusMeta,
  type ApplicationResponseStatus,
} from "@/features/applications/constants";

const localizedStatusLabels: Record<ApplicationResponseStatus, [uk: string, en: string]> = {
  no_response: ["Відповіді ще немає", "No response yet"],
  recruiter_replied: ["Інше оновлення", "Other update"],
  screening: ["Скринінг", "Screening"],
  interview_scheduled: ["Співбесіду заплановано", "Interview scheduled"],
  test_task: ["Тестове завдання", "Test task"],
  offer: ["Офер", "Offer"],
  rejected: ["Відмова", "Rejected"],
  withdrawn: ["Відкликано", "Withdrawn"],
};

const darkStatusTone: Record<ApplicationResponseStatus, string> = {
  no_response: "dark:bg-muted dark:text-muted-foreground",
  recruiter_replied: "dark:bg-info dark:text-info-foreground",
  screening: "dark:bg-accent dark:text-accent-foreground",
  interview_scheduled: "dark:bg-info dark:text-info-foreground",
  test_task: "dark:bg-warning dark:text-warning-foreground",
  offer: "dark:bg-success dark:text-success-foreground",
  rejected: "dark:bg-rose-950 dark:text-rose-200",
  withdrawn: "dark:bg-muted dark:text-muted-foreground",
};

export function ApplicationStatusBadge({
  status,
}: {
  status: ApplicationResponseStatus;
}) {
  const { language } = useLanguage();
  const meta = applicationStatusMeta[status] ?? applicationStatusMeta.no_response;
  const [uk, en] = localizedStatusLabels[status] ?? [String(status || "—"), String(status || "—")];
  const darkTone = darkStatusTone[status] ?? darkStatusTone.no_response;

  return (
    <Badge data-native-i18n className={`${meta.badgeClassName} ${darkTone}`}>
      {language === "uk" ? uk : en}
    </Badge>
  );
}
