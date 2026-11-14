import { and, desc, eq } from "drizzle-orm";

import { getDb } from "@/lib/db";
import { notifications } from "@/lib/db/schema";
import { resolveOwnerKey } from "@/lib/auth/identity";

function isMissingNotificationsTableError(error: unknown) {
  if (!(error instanceof Error)) {
    return false;
  }

  return (
    error.message.includes('relation "notifications" does not exist') ||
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
    await db
      .insert(notifications)
      .values({
        ownerKey: await resolveOwnerKey(input.ownerKey),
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

export async function listNotifications(ownerKey?: string) {
  ownerKey = await resolveOwnerKey(ownerKey);
  const db = getDb();

  try {
    return await db
      .select()
      .from(notifications)
      .where(
        and(
          eq(notifications.ownerKey, ownerKey),
          eq(notifications.isHidden, false)
        )
      )
      .orderBy(desc(notifications.createdAt))
      .limit(50);
  } catch (error) {
    if (isMissingNotificationsTableError(error)) {
      return [];
    }

    throw error;
  }
}

export async function getUnreadNotificationsCount(ownerKey?: string) {
  const items = await listNotifications(ownerKey);
  return items.filter((item) => !item.isRead).length;
}

export async function markNotificationRead(
  id: string,
  ownerKey?: string
) {
  ownerKey = await resolveOwnerKey(ownerKey);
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
