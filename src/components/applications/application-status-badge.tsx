import { Badge } from "@/components/ui/badge";
import {
  applicationStatusMeta,
  type ApplicationResponseStatus,
} from "@/features/applications/constants";

export function ApplicationStatusBadge({
  status,
}: {
  status: ApplicationResponseStatus;
}) {
  const meta = applicationStatusMeta[status];

  return (
    <Badge className={meta.badgeClassName}>
      {meta.label}
    </Badge>
  );
}
