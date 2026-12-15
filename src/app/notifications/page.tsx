import { revalidatePath } from "next/cache";

import { NotificationCard } from "@/components/notifications/notification-card";
import { NotificationEmpty, NotificationFilters, NotificationIntro, NotificationPagination } from "@/components/notifications/notification-controls";
import { NOTIFICATION_SEARCH_LIMIT, hideNotification, listNotifications, markNotificationRead } from "@/server/services/notification-service";

export const dynamic = "force-dynamic";

export default async function NotificationsPage({ searchParams }: { searchParams?: Promise<Record<string, string | string[] | undefined>>; }) {
  const params = ((await searchParams) ?? {}) as Record<string, string | string[] | undefined>;
  const status = params.status === "read" || params.status === "unread" ? params.status : "all";
  const sort = params.sort === "oldest" ? "oldest" : "newest";

  const type = params.type === "new_relevant_vacancy" ? params.type : undefined;
  const { total, unreadCount, page, totalPages, items, search, invalidSearch } = await listNotifications({
    search: params.search, status, sort, type, page: typeof params.page === "string" ? Number(params.page) : 1,
  });

  const buildUrl = (nextPage: number) => {
    const query = new URLSearchParams({ page: String(nextPage), status, sort });
    if (search) query.set("search", search);
    if (type) query.set("type", type);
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
      <NotificationIntro unread={unreadCount} total={total} />

      <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_280px]">
        <aside className="self-start xl:sticky xl:top-24 xl:col-start-2 xl:row-start-1">
          <NotificationFilters search={search} status={status} sort={sort} type={type} maxLength={NOTIFICATION_SEARCH_LIMIT} />
        </aside>
        <div id="notification-list" className="grid content-start scroll-mt-24 gap-3 xl:col-start-1 xl:row-start-1">
          {items.length > 0 ? items.map((item) => (
            <NotificationCard key={item.id} notification={item} markReadAction={markReadAction} hideAction={hideAction} />
          )) : (
            <NotificationEmpty filtered={total > 0} invalidLimit={invalidSearch ? NOTIFICATION_SEARCH_LIMIT : undefined} />
          )}
          {totalPages > 1 && (
            <NotificationPagination
              page={page}
              total={totalPages}
              previous={page > 1 ? buildUrl(page - 1) : undefined}
              next={page < totalPages ? buildUrl(page + 1) : undefined}
            />
          )}
        </div>
      </section>
    </div>
  );
}
