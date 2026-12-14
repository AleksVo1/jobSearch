import { Badge } from "@/components/ui/badge";
import {
  applicationStatusMeta,
  type ApplicationResponseStatus,
} from "@/features/applications/constants";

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
  const meta = applicationStatusMeta[status];

  return (
    <Badge className={`${meta.badgeClassName} ${darkStatusTone[status]}`}>
      {meta.label}
    </Badge>
  );
}
