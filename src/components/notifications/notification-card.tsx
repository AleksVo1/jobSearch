"use client";

import { formatDistanceToNow } from "date-fns";
import { uk } from "date-fns/locale";
import { BellRingIcon, CheckCheckIcon, EyeOffIcon, ExternalLinkIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { notificationFocusClass } from "@/components/notifications/styles";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import type { notifications } from "@/lib/db/schema";
import { cn, safeExternalHref } from "@/lib/utils";
import { useLanguage } from "@/components/providers/language-provider";

type NotificationRecord = typeof notifications.$inferSelect;

const actionClass = cn("h-auto min-h-11 w-full min-w-0 px-2 py-2 text-center whitespace-normal text-card-foreground sm:min-h-9 sm:w-auto pointer-coarse:min-h-11", notificationFocusClass);

export function NotificationCard({ notification, markReadAction, hideAction }: { notification: NotificationRecord; markReadAction: (formData: FormData) => Promise<void>; hideAction: (formData: FormData) => Promise<void>; }) {
  const { language } = useLanguage();
  const isUk = language === "uk";
  const friendlyType = notification.type === "new_relevant_vacancy" ? (isUk ? "Нова відповідна вакансія" : "New matching vacancy") : notification.type;
  const message = isUk && notification.type === "new_relevant_vacancy" ? notification.message.replace(/^A new matching vacancy was found at (.+)\.$/, "Знайдено нову відповідну вакансію в $1.") : notification.message;
  const externalVacancyUrl = safeExternalHref(notification.vacancyUrl);

  return (
    <Card className="wrap-anywhere shadow-sm">
      <CardHeader>
        <div className="flex min-w-0 items-start justify-between gap-3">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap gap-2">
              <Badge className="max-w-full whitespace-normal">{friendlyType}</Badge>
              {!notification.isRead && <Badge variant="secondary">{isUk ? "Непрочитано" : "Unread"}</Badge>}
            </div>
            <CardTitle>{notification.title}</CardTitle>
          </div>
          <BellRingIcon aria-hidden className="mt-1 size-5 shrink-0 text-primary" />
        </div>
      </CardHeader>

      <CardContent className="space-y-1">
        <p className="text-sm leading-5">{message}</p>
        <div className="text-xs text-muted-foreground">{formatDistanceToNow(notification.createdAt, { addSuffix: true, locale: isUk ? uk : undefined })}</div>
      </CardContent>

      <CardFooter className="flex-wrap gap-2 bg-transparent py-3">
        {externalVacancyUrl && (
          <a href={externalVacancyUrl} target="_blank" rel="noopener noreferrer" className={cn(buttonVariants({ size: "sm", variant: "outline" }), actionClass)}>
            {isUk ? "Відкрити вакансію" : "Open vacancy"}
            <ExternalLinkIcon data-icon="inline-end" />
          </a>
        )}
        <div className="ml-auto grid w-full min-w-0 auto-cols-fr grid-flow-col gap-2 sm:flex sm:w-auto sm:flex-wrap sm:justify-end">
          {!notification.isRead && (
            <form action={markReadAction} className="flex min-w-0">
              <input type="hidden" name="id" value={notification.id} />
              <Button type="submit" size="sm" variant="outline" className={actionClass}>
                <CheckCheckIcon data-icon="inline-start" />
                {isUk ? "Позначити прочитаним" : "Mark read"}
              </Button>
            </form>
          )}
          <form action={hideAction} className="flex min-w-0">
            <input type="hidden" name="id" value={notification.id} />
            <Button type="submit" size="sm" variant="outline" className={actionClass}>
              <EyeOffIcon data-icon="inline-start" />
              {isUk ? "Приховати" : "Hide"}
            </Button>
          </form>
        </div>
      </CardFooter>
    </Card>
  );
}
