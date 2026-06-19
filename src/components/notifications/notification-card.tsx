import { formatDistanceToNow } from "date-fns";
import { BellRingIcon, CheckCheckIcon, EyeOffIcon, ExternalLinkIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { notifications } from "@/lib/db/schema";

type NotificationRecord = typeof notifications.$inferSelect;

export function NotificationCard({
  notification,
  markReadAction,
  hideAction,
}: {
  notification: NotificationRecord;
  markReadAction: (formData: FormData) => Promise<void>;
  hideAction: (formData: FormData) => Promise<void>;
}) {
  const friendlyType =
    notification.type === "new_relevant_vacancy"
      ? "New matching vacancy"
      : notification.type;

  return (
    <Card className="border-none bg-[linear-gradient(180deg,rgba(255,255,255,0.98),rgba(248,250,252,0.96))] shadow-sm ring-1 ring-slate-200/80">
      <CardHeader className="gap-3">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              <Badge>{friendlyType}</Badge>
              {!notification.isRead && <Badge variant="secondary">Unread</Badge>}
            </div>
            <CardTitle className="text-lg text-slate-950">{notification.title}</CardTitle>
          </div>
          <BellRingIcon className="mt-1 size-5 text-sky-600" />
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        <p className="text-sm leading-6 text-slate-700">{notification.message}</p>
        <div className="text-xs text-muted-foreground">
          {formatDistanceToNow(notification.createdAt, { addSuffix: true })}
        </div>
      </CardContent>

      <CardFooter className="flex flex-wrap gap-2 justify-between">
        <a
          href={notification.vacancyUrl}
          target="_blank"
          rel="noreferrer"
          className={buttonVariants({ size: "sm", variant: "outline" })}
        >
          Open vacancy
          <ExternalLinkIcon data-icon="inline-end" />
        </a>
        <div className="flex gap-2">
          {!notification.isRead && (
            <form action={markReadAction}>
              <input type="hidden" name="id" value={notification.id} />
              <Button type="submit" size="sm" variant="outline">
                <CheckCheckIcon data-icon="inline-start" />
                Mark read
              </Button>
            </form>
          )}
          <form action={hideAction}>
            <input type="hidden" name="id" value={notification.id} />
            <Button type="submit" size="sm" variant="ghost">
              <EyeOffIcon data-icon="inline-start" />
              Hide
            </Button>
          </form>
        </div>
      </CardFooter>
    </Card>
  );
}
