import { revalidatePath } from "next/cache";

import { AppShell } from "@/components/layout/app-shell";
import { NotificationCard } from "@/components/notifications/notification-card";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  hideNotification,
  listNotifications,
  markNotificationRead,
} from "@/server/services/notification-service";

export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const items = await listNotifications();
  const unreadCount = items.filter((item) => !item.isRead).length;

  async function markReadAction(formData: FormData) {
    "use server";

    const id = formData.get("id");
    if (typeof id !== "string") {
      return;
    }

    await markNotificationRead(id);
    revalidatePath("/notifications");
  }

  async function hideAction(formData: FormData) {
    "use server";

    const id = formData.get("id");
    if (typeof id !== "string") {
      return;
    }

    await hideNotification(id);
    revalidatePath("/notifications");
  }

  return (
    <AppShell>
      <div className="flex flex-col gap-6">
        <section className="grid gap-4 xl:grid-cols-[1.3fr_0.7fr]">
          <Card className="border-none bg-[linear-gradient(135deg,#111827_0%,#1d4ed8_48%,#38bdf8_100%)] text-white ring-0">
            <CardHeader>
              <Badge variant="secondary">Web UI Notifications</Badge>
              <CardTitle className="text-3xl">Track newly discovered relevant vacancies</CardTitle>
              <CardDescription className="max-w-2xl text-white/78">
                Notifications are created automatically when a new relevant vacancy is stored for the first time.
              </CardDescription>
            </CardHeader>
          </Card>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
            <Card size="sm">
              <CardHeader>
                <CardTitle>Unread</CardTitle>
              </CardHeader>
              <CardContent className="text-3xl font-semibold">{unreadCount}</CardContent>
            </Card>
            <Card size="sm">
              <CardHeader>
                <CardTitle>Total visible</CardTitle>
              </CardHeader>
              <CardContent className="text-3xl font-semibold">{items.length}</CardContent>
            </Card>
          </div>
        </section>

        <section className="grid gap-4">
          {items.length > 0 ? (
            items.map((item) => (
              <NotificationCard
                key={item.id}
                notification={item}
                markReadAction={markReadAction}
                hideAction={hideAction}
              />
            ))
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>No notifications yet</CardTitle>
                <CardDescription>
                  Run one of the source sync endpoints and new relevant vacancies will appear here.
                </CardDescription>
              </CardHeader>
            </Card>
          )}
        </section>
      </div>
    </AppShell>
  );
}
