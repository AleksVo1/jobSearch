import { and, asc, count, desc, eq, sql } from "drizzle-orm";

import type { VacancySource } from "@/features/vacancies/types";
import { getDb } from "@/lib/db";
import { notifications } from "@/lib/db/schema";
import { resolveOwnerKey } from "@/lib/auth/identity";

function isMissingNotificationsTableError(error: unknown) {
  if (!(error instanceof Error)) {
    return false;
  }

  return (
    error.message.includes('relation "notifications" does not exist') ||
    error.message.includes('relation "user_vacancy_sources" does not exist') ||
    error.message.includes("DATABASE_URL is not configured")
  );
}

export async function createNotificationForVacancy(input: {
  vacancyId: string;
  vacancyTitle: string;
  companyName: string;
  vacancyUrl: string;
  ownerKey?: string;
}) {
  const db = getDb();

  try {
    const ownerKey = await resolveOwnerKey(input.ownerKey);
    if (ownerKey === "default") return;
    await db
      .insert(notifications)
      .values({
        ownerKey,
        vacancyId: input.vacancyId,
        type: "new_relevant_vacancy",
        title: input.vacancyTitle,
        message: `A new matching vacancy was found at ${input.companyName}.`,
        vacancyUrl: input.vacancyUrl,
      })
      .onConflictDoNothing();
  } catch (error) {
    if (isMissingNotificationsTableError(error)) {
      return;
    }

    throw error;
  }
}

export async function createNotificationsForSubscribedOwners(input: {
  source: VacancySource;
  vacancyId: string;
  vacancyTitle: string;
  companyName: string;
  vacancyUrl: string;
  ownerKey?: string;
}, transaction?: Pick<ReturnType<typeof getDb>, "transaction">) {
  let directOwnerKey: string | null = null;
  try {
    const resolved = await resolveOwnerKey(input.ownerKey);
    if (resolved && resolved !== "default") {
      directOwnerKey = resolved;
    }
  } catch {
    // Cron runs outside request context where cookies()/headers() are unavailable.
  }

  const message = `A new matching vacancy was found at ${input.companyName}.`;

  try {
    const insert = sql`
      INSERT INTO notifications (owner_key, vacancy_id, type, title, message, vacancy_url)
      SELECT DISTINCT recipient.owner_key,
        ${input.vacancyId}::uuid,
        'new_relevant_vacancy',
        ${input.vacancyTitle},
        ${message},
        ${input.vacancyUrl}
      FROM (
        SELECT owner_key FROM user_vacancy_sources WHERE source = ${input.source}
        UNION
        SELECT ${directOwnerKey}::text AS owner_key WHERE ${directOwnerKey}::text IS NOT NULL
      ) AS recipient
      WHERE recipient.owner_key <> 'default'
        AND NOT EXISTS (
          SELECT 1 FROM hidden_vacancies h
          WHERE h.owner_key = recipient.owner_key AND h.vacancy_id = ${input.vacancyId}::uuid
        )
      ON CONFLICT (owner_key, vacancy_id, type) DO NOTHING
    `;
    // In a transaction, roll back a missing optional inbox to a savepoint.
    // Any other failure must roll back the relevance change so it can be retried.
    if (transaction) await transaction.transaction(async savepoint => { await savepoint.execute(insert); });
    else await getDb().execute(insert);
  } catch (error) {
    if (isMissingInboxStorage(error)) {
      return;
    }

    throw error;
  }
}

const PAGE_SIZE = 10;
export const NOTIFICATION_SEARCH_LIMIT = 200;

type NotificationFilters = {
  search?: string | string[];
  status?: "read" | "unread" | "all";
  type?: "new_relevant_vacancy";
  sort?: "newest" | "oldest";
  page?: number;
};

function visibleNotifications(ownerKey: string) {
  return and(eq(notifications.ownerKey, ownerKey), eq(notifications.isHidden, false));
}

function isMissingInboxStorage(error: unknown) {
  // Drizzle wraps PostgreSQL errors. Inspect the cause, not SQL parameters in its message.
  return isMissingNotificationsTableError(error instanceof Error && error.cause instanceof Error ? error.cause : error);
}

export async function listNotifications(filters: NotificationFilters = {}) {
  // Never accept an owner from search parameters.
  const ownerKey = await resolveOwnerKey();
  const term = typeof filters.search === "string" ? filters.search.trim() : "";
  const invalidSearch = Array.isArray(filters.search) || term.length > NOTIFICATION_SEARCH_LIMIT || term.includes("\0");
  const search = invalidSearch ? "" : term;
  const empty = { total: 0, unreadCount: 0, filteredCount: 0, page: 1, totalPages: 1, items: [], search, invalidSearch };
  // A missing personal workspace must never open a shared legacy inbox.
  if (ownerKey === "default") return empty;

  const visible = visibleNotifications(ownerKey);
  // Match a literal substring, including %, _ and the space between title and message.
  const matches = invalidSearch ? sql`false` : and(
    filters.type ? eq(notifications.type, filters.type) : undefined,
    filters.status === "read" || filters.status === "unread"
      ? eq(notifications.isRead, filters.status === "read") : undefined,
    search ? sql`strpos(lower(${notifications.title} || ' ' || ${notifications.message}), lower(${search})) > 0` : undefined
  );

  try {
    // Counts and page must describe the same inbox, even during a source sync.
    return await getDb().transaction(async (tx) => {
      const [counts] = await tx.select({
        total: count(),
        unreadCount: sql`count(*) filter (where not ${notifications.isRead})`.mapWith(Number),
        filteredCount: matches ? sql`count(*) filter (where ${matches})`.mapWith(Number) : count(),
      }).from(notifications).where(visible);

      const totalPages = Math.max(1, Math.ceil(counts.filteredCount / PAGE_SIZE));
      const requested = filters.page ?? 1;
      const page = Number.isSafeInteger(requested) ? Math.min(totalPages, Math.max(1, requested)) : 1;
      const byDate = filters.sort === "oldest" ? asc : desc;
      const items = counts.filteredCount === 0 ? [] : await tx.select()
        .from(notifications)
        .where(and(visible, matches))
        .orderBy(byDate(notifications.createdAt), asc(notifications.id))
        .limit(PAGE_SIZE)
        .offset((page - 1) * PAGE_SIZE);

      return { ...counts, page, totalPages, items, search, invalidSearch };
    }, { isolationLevel: "repeatable read", accessMode: "read only" });
  } catch (error) {
    if (isMissingInboxStorage(error)) return empty;
    throw error;
  }
}

export async function getUnreadNotificationsCount(ownerKey?: string) {
  ownerKey = await resolveOwnerKey(ownerKey);
  if (ownerKey === "default") return 0;
  const visible = visibleNotifications(ownerKey);
  try {
    const [row] = await getDb().select({ unread: count() }).from(notifications)
      .where(and(visible, eq(notifications.isRead, false)));
    return row.unread;
  } catch (error) {
    if (isMissingInboxStorage(error)) return 0;
    throw error;
  }
}

export async function markNotificationRead(
  id: string,
  ownerKey?: string
) {
  ownerKey = await resolveOwnerKey(ownerKey);
  if (ownerKey === "default") return;
  const db = getDb();

  try {
    await db
      .update(notifications)
      .set({
        isRead: true,
        readAt: new Date(),
      })
      .where(
        and(eq(notifications.id, id), eq(notifications.ownerKey, ownerKey))
      );
  } catch (error) {
    if (isMissingNotificationsTableError(error)) {
      return;
    }

    throw error;
  }
}

export async function hideNotification(
  id: string,
  ownerKey?: string
) {
  ownerKey = await resolveOwnerKey(ownerKey);
  if (ownerKey === "default") return;
  const db = getDb();

  try {
    await db
      .update(notifications)
      .set({
        isHidden: true,
        hiddenAt: new Date(),
      })
      .where(
        and(eq(notifications.id, id), eq(notifications.ownerKey, ownerKey))
      );
  } catch (error) {
    if (isMissingNotificationsTableError(error)) {
      return;
    }

    throw error;
  }
}
