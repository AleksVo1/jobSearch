import { revalidatePath } from "next/cache";

import Link from "next/link";
import { NotificationCard } from "@/components/notifications/notification-card";
import { NotificationEmpty, NotificationFilters, NotificationIntro, NotificationPageLabel } from "@/components/notifications/notification-controls";
import { buttonVariants } from "@/components/ui/button";
import { hideNotification, listNotifications, markNotificationRead } from "@/server/services/notification-service";

export const dynamic = "force-dynamic";

export default async function NotificationsPage({ searchParams }: { searchParams?: Promise<Record<string, string | string[] | undefined>>; }) {
  const params = ((await searchParams) ?? {}) as Record<string, string | string[] | undefined>;
  const search = typeof params.search === "string" ? params.search.trim() : "";
  const status = params.status === "read" || params.status === "unread" ? params.status : "all";
  const sort = params.sort === "oldest" ? "oldest" : "newest";

  const allItems = await listNotifications();
  const unreadCount = allItems.filter((item) => !item.isRead).length;
  const filtered = allItems.filter((item) => (!search || `${item.title} ${item.message}`.toLowerCase().includes(search.toLowerCase())) && (status === "all" || item.isRead === (status === "read"))).sort((a, b) => (sort === "oldest" ? 1 : -1) * (a.createdAt.getTime() - b.createdAt.getTime()) || a.id.localeCompare(b.id));
  const requestedPage = typeof params.page === "string" ? Number(params.page) : 1;
  const page = Math.min(Math.max(1, Number.isSafeInteger(requestedPage) ? requestedPage : 1), Math.max(1, Math.ceil(filtered.length / 10)));
  const items = filtered.slice((page - 1) * 10, page * 10);

  const buildUrl = (nextPage: number) => {
    const query = new URLSearchParams({ page: String(nextPage), status, sort });
    if (search) query.set("search", search);
    return `/notifications?${query.toString()}#notification-list`;
  };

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
      <NotificationIntro unread={unreadCount} total={allItems.length} />

      <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_280px]">
        <aside className="self-start xl:sticky xl:top-24 xl:col-start-2 xl:row-start-1"><NotificationFilters search={search} status={status} sort={sort} /></aside>
        <div id="notification-list" className="grid content-start scroll-mt-24 gap-3 xl:col-start-1 xl:row-start-1">
        {items.length > 0 ? items.map((item) => (
          <NotificationCard key={item.id} notification={item} markReadAction={markReadAction} hideAction={hideAction} />
        )) : (
          <NotificationEmpty filtered={allItems.length > 0} />
        )}

        {filtered.length > 10 ? <div className="flex items-center justify-center gap-2 pt-2">{page > 1 ? <Link href={buildUrl(page - 1)} aria-label="Previous" className={buttonVariants({ variant: "outline" })}>←</Link> : null}<NotificationPageLabel page={page} total={Math.ceil(filtered.length / 10)} />{page * 10 < filtered.length ? <Link href={buildUrl(page + 1)} aria-label="Next" className={buttonVariants({ variant: "outline" })}>→</Link> : null}</div> : null}
        </div>
      </section>
    </div>
  );
}
