import { JobText } from "@/components/common/job-text";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  applicationResponseStatuses,
  applicationStatusMeta,
  type ApplicationResponseStatus,
} from "@/features/applications/constants";

const outcomeLabels: Record<ApplicationResponseStatus, [uk: string, en: string]> = {
  no_response: ["Без відповіді", "No response yet"],
  recruiter_replied: ["Інше оновлення", "Other update"],
  screening: ["Скринінг триває", "Screening in progress"],
  interview_scheduled: ["Статус «Співбесіда запланована»", "Interview scheduled status"],
  test_task: ["Статус «Тестове»", "Test task status"],
  offer: ["Статус «Офер»", "Offer status"],
  rejected: ["Відмова", "Rejected"],
  withdrawn: ["Відгук відкликано", "Withdrawn"],
};

export function ApplicationOutcomes({ statuses }: { statuses: ApplicationResponseStatus[] }) {
  const statusCounts = new Map<ApplicationResponseStatus, number>();
  for (const status of statuses) statusCounts.set(status, (statusCounts.get(status) ?? 0) + 1);

  return (
    <Card size="sm" data-native-i18n data-testid="application-outcomes" className="min-w-0">
      <CardHeader>
        <CardTitle><JobText uk="Поточні статуси відгуків" en="Current application statuses" /></CardTitle>
        <CardDescription>
          <JobText
            uk="Лише відгуки за фільтрами таблиці. Статус або запрошення не означають завершення етапу."
            en="Only applications matching the table filters. A status or an invitation does not mean a stage was completed."
          />
        </CardDescription>
      </CardHeader>
      <CardContent>
        <dl className="grid min-w-0 gap-1.5 text-xs">
          {applicationResponseStatuses.map(status => (
            <div key={status} data-current-status={status} className="flex min-w-0 items-center justify-between gap-2 rounded-lg bg-muted px-2 py-1.5">
              <dt className="flex min-w-0 items-center gap-1.5">
                <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${applicationStatusMeta[status].chartClassName}`} />
                <JobText uk={outcomeLabels[status][0]} en={outcomeLabels[status][1]} />
              </dt>
              <dd className="shrink-0 font-semibold tabular-nums">{statusCounts.get(status) ?? 0}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}
