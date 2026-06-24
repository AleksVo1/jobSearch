import Link from "next/link";
import { revalidatePath } from "next/cache";

import { NotificationCard } from "@/components/notifications/notification-card";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
      <section className="grid gap-4 xl:grid-cols-[1.3fr_0.7fr]">
        <Card className="border-none bg-[linear-gradient(135deg,#111827_0%,#1d4ed8_48%,#38bdf8_100%)] text-white ring-0">
          <CardHeader>
            <CardTitle className="text-3xl">Track newly discovered vacancies</CardTitle>
            <CardDescription className="max-w-2xl text-white/78">
              Notifications appear when the app finds a new vacancy that matches your current filters and saves it for the first time.
            </CardDescription>
          </CardHeader>
        </Card>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
          <Card size="sm"><CardHeader><CardTitle>Unread</CardTitle></CardHeader><CardContent className="text-3xl font-semibold">{unreadCount}</CardContent></Card>
          <Card size="sm"><CardHeader><CardTitle>Total visible</CardTitle></CardHeader><CardContent className="text-3xl font-semibold">{allItems.length}</CardContent></Card>
        </div>
      </section>

      <section className="grid gap-4">
        {items.length > 0 ? items.map((item) => (
          <NotificationCard key={item.id} notification={item} markReadAction={markReadAction} hideAction={hideAction} />
        )) : (
          <Card>
            <CardHeader>
              <CardTitle>No notifications yet</CardTitle>
              <CardDescription>Run a source sync and new matching vacancies will appear here.</CardDescription>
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
