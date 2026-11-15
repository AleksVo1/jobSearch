import Link from "next/link";
import { revalidatePath } from "next/cache";

import { NotificationCard } from "@/components/notifications/notification-card";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { hideNotification, listNotifications, markNotificationRead } from "@/server/services/notification-service";

export const dynamic = "force-dynamic";

export default async function NotificationsPage({ searchParams }: { searchParams?: Promise<Record<string, string | string[] | undefined>>; }) {
  const params = ((await searchParams) ?? {}) as Record<string, string | string[] | undefined>;
  const limitParam = typeof params.limit === "string" ? Number.parseInt(params.limit, 10) : NaN;
  const visibleLimit = Number.isFinite(limitParam) ? Math.max(10, Math.min(limitParam, 100)) : 10;

  const allItems = await listNotifications();
  const unreadCount = allItems.filter((item) => !item.isRead).length;
  const hasMore = allItems.length > visibleLimit;
  const items = hasMore ? allItems.slice(0, visibleLimit) : allItems;

  const buildUrl = (nextLimit: number) => `/notifications?limit=${nextLimit}`;

  async function markReadAction(formData: FormData) {
    "use server";
    const id = formData.get("id");
    if (typeof id !== "string") return;
    await markNotificationRead(id);
    revalidatePath("/notifications");
  }

  async function hideAction(formData: FormData) {
    "use server";
    const id = formData.get("id");
    if (typeof id !== "string") return;
    await hideNotification(id);
    revalidatePath("/notifications");
  }

  return (
    <div className="flex flex-col gap-6">
      <PageIntro title="Vacancy notifications" description="New matching vacancies appear here after they are saved from a connected source." meta={<><span className="text-sm text-muted-foreground"><strong className="text-lg font-medium text-foreground">{unreadCount}</strong> unread</span><span className="text-border">•</span><span className="text-sm text-muted-foreground"><strong className="text-lg font-medium text-foreground">{allItems.length}</strong> visible</span></>} />

      <section className="grid gap-4">
        {items.length > 0 ? items.map((item) => (
          <NotificationCard key={item.id} notification={item} markReadAction={markReadAction} hideAction={hideAction} />
        )) : (
          <Card>
            <CardHeader>
              <CardTitle>No notifications yet</CardTitle>
              <CardDescription>Run a source sync to see newly discovered matching vacancies here.</CardDescription>
            </CardHeader>
          </Card>
        )}

        {hasMore ? (
          <div className="flex justify-center pt-2">
            <Link href={buildUrl(visibleLimit + 10)} className={buttonVariants({ variant: "outline" })}>Load more</Link>
          </div>
        ) : null}
      </section>
    </div>
  );
}
import { PageIntro } from "@/components/common/page-intro";
