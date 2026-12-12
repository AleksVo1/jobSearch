"use client";

import { formatDistanceToNow } from "date-fns";
import { uk } from "date-fns/locale";
import { BellRingIcon, CheckCheckIcon, EyeOffIcon, ExternalLinkIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import type { notifications } from "@/lib/db/schema";
import { safeExternalHref } from "@/lib/utils";
import { useLanguage } from "@/components/providers/language-provider";

type NotificationRecord = typeof notifications.$inferSelect;

export function NotificationCard({ notification, markReadAction, hideAction }: { notification: NotificationRecord; markReadAction: (formData: FormData) => Promise<void>; hideAction: (formData: FormData) => Promise<void>; }) {
  const { language } = useLanguage();
  const isUk = language === "uk";
  const friendlyType = notification.type === "new_relevant_vacancy" ? (isUk ? "Нова відповідна вакансія" : "New matching vacancy") : notification.type;
  const message = isUk && notification.type === "new_relevant_vacancy" ? notification.message.replace(/^A new matching vacancy was found at (.+)\.$/, "Знайдено нову відповідну вакансію в $1.") : notification.message;
  const externalVacancyUrl = safeExternalHref(notification.vacancyUrl);

  return (
    <Card className="border border-slate-200 bg-white shadow-sm">
      <CardHeader className="gap-2 pb-2">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              <Badge>{friendlyType}</Badge>
              {!notification.isRead && <Badge variant="secondary">{isUk ? "Непрочитано" : "Unread"}</Badge>}
            </div>
            <CardTitle className="text-base text-slate-950">{notification.title}</CardTitle>
          </div>
          <BellRingIcon className="mt-1 size-5 text-sky-600" />
        </div>
      </CardHeader>

      <CardContent className="space-y-1 pt-0">
        <p className="text-sm leading-5 text-slate-700">{message}</p>
        <div className="text-xs text-muted-foreground">{formatDistanceToNow(notification.createdAt, { addSuffix: true, locale: isUk ? uk : undefined })}</div>
      </CardContent>

      <CardFooter className="flex flex-wrap justify-between gap-2">
        {externalVacancyUrl ? (
          <a href={externalVacancyUrl} target="_blank" rel="noopener noreferrer" className={buttonVariants({ size: "sm", variant: "outline" })}>
            {isUk ? "Відкрити вакансію" : "Open vacancy"}
            <ExternalLinkIcon data-icon="inline-end" />
          </a>
        ) : <span />}
        <div className="flex gap-2">
          {!notification.isRead && (
            <form action={markReadAction}>
              <input type="hidden" name="id" value={notification.id} />
              <Button type="submit" size="sm" variant="outline">
                <CheckCheckIcon data-icon="inline-start" />
                {isUk ? "Позначити прочитаним" : "Mark read"}
              </Button>
            </form>
          )}
          <form action={hideAction}>
            <input type="hidden" name="id" value={notification.id} />
            <Button type="submit" size="sm" variant="outline">
              <EyeOffIcon data-icon="inline-start" />
              {isUk ? "Приховати" : "Hide"}
            </Button>
          </form>
        </div>
      </CardFooter>
    </Card>
  );
}
