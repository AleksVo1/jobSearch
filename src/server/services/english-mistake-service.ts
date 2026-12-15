import { createHash } from "node:crypto";

import { and, desc, eq, sql } from "drizzle-orm";

import type { EnglishCoachCorrection } from "@/features/english-learning/coach";
import {
  deriveMistakeOrigin,
  type EnglishMistakeItem,
  type EnglishMistakeSummary,
  type MistakeStatus,
} from "@/features/english-learning/mistakes";
import { resolveOwnerKey } from "@/lib/auth/identity";
import { getDb } from "@/lib/db";
import { englishMistakeBank } from "@/lib/db/schema";

function isMissingMistakeTable(error: unknown): boolean {
  return Boolean(
    error &&
    typeof error === "object" &&
    (("code" in error && error.code === "42P01") ||
      ("message" in error &&
        typeof error.message === "string" &&
        error.message.includes('relation "english_mistake_bank" does not exist')))
  );
}

function serializeMistake(row: typeof englishMistakeBank.$inferSelect): EnglishMistakeItem {
  return {
    id: row.id,
    origin: deriveMistakeOrigin(row.source, row.contextKey),
    topicId: row.topicId,
    errorCategory: row.errorCategory,
    originalText: row.originalText,
    correctedText: row.correctedText,
    explanationUk: row.explanationUk,
    status: row.status,
    occurrenceCount: row.occurrenceCount,
    lastSeenAt: row.lastSeenAt.toISOString(),
    masteredAt: row.masteredAt?.toISOString() ?? null,
  };
}

export async function listEnglishMistakes(
  ownerKey?: string,
  options?: { status?: MistakeStatus | "all"; limit?: number }
): Promise<EnglishMistakeSummary> {
  const resolvedOwner = await resolveOwnerKey(ownerKey);
  const limit = Math.max(1, Math.min(options?.limit ?? 60, 120));
  const statusFilter = options?.status ?? "all";

  try {
    const db = getDb();
    const whereClause =
      statusFilter === "all"
        ? eq(englishMistakeBank.ownerKey, resolvedOwner)
        : and(
            eq(englishMistakeBank.ownerKey, resolvedOwner),
            eq(englishMistakeBank.status, statusFilter)
          );

    const [rows, countsRows] = await Promise.all([
      db
        .select()
        .from(englishMistakeBank)
        .where(whereClause)
        .orderBy(
          desc(sql`case when ${englishMistakeBank.status} = 'active' then 1 else 0 end`),
          desc(englishMistakeBank.occurrenceCount),
          desc(englishMistakeBank.lastSeenAt)
        )
        .limit(limit),
      db
        .select({
          status: englishMistakeBank.status,
          count: sql<number>`count(*)::int`,
        })
        .from(englishMistakeBank)
        .where(eq(englishMistakeBank.ownerKey, resolvedOwner))
        .groupBy(englishMistakeBank.status),
    ]);

    let active = 0;
    let mastered = 0;
    for (const row of countsRows) {
      if (row.status === "active") active = Number(row.count) || 0;
      if (row.status === "mastered") mastered = Number(row.count) || 0;
    }

    return {
      items: rows.map(serializeMistake),
      counts: { active, mastered, total: active + mastered },
    };
  } catch (error) {
    if (isMissingMistakeTable(error)) {
      return { items: [], counts: { active: 0, mastered: 0, total: 0 } };
    }
    throw error;
  }
}

export async function saveCoachMistakes(input: {
  ownerKey: string;
  corrections: EnglishCoachCorrection[];
}): Promise<number> {
  const entries = input.corrections
    .filter((item) => item.original.trim() && item.corrected.trim())
    .slice(0, 5);
  if (!entries.length) return 0;

  const now = new Date();
  try {
    await getDb().transaction(async (tx) => {
      for (const item of entries) {
        const patternSlug = item.patternKey
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "")
          .slice(0, 60) || "general";
        const contextKey = `coach:${patternSlug}`;
        const mistakeHash = createHash("sha256")
          .update(`${item.original.trim().toLowerCase()}\n${item.corrected.trim().toLowerCase()}`)
          .digest("hex");

        await tx
          .insert(englishMistakeBank)
          .values({
            ownerKey: input.ownerKey,
            source: "speaking_session",
            contextKey,
            mistakeHash,
            errorCategory: `coach:${item.category.toLowerCase().replace(/\s+/g, "_")}`,
            originalText: item.original.trim(),
            correctedText: item.corrected.trim(),
            explanationUk: item.explanation.trim(),
            status: "active",
            lastSeenAt: now,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: [
              englishMistakeBank.ownerKey,
              englishMistakeBank.source,
              englishMistakeBank.contextKey,
              englishMistakeBank.mistakeHash,
            ],
            set: {
              occurrenceCount: sql`${englishMistakeBank.occurrenceCount} + 1`,
              correctedText: item.corrected.trim(),
              explanationUk: item.explanation.trim(),
              status: "active",
              masteredAt: null,
              lastSeenAt: now,
              updatedAt: now,
            },
          });
      }
    });
    return entries.length;
  } catch (error) {
    if (isMissingMistakeTable(error)) return 0;
    throw error;
  }
}

export async function saveManualEnglishMistake(input: {
  ownerKey?: string;
  originalText: string;
  correctedText: string;
  explanationUk?: string;
  errorCategory: string;
  origin: "grammar" | "speaking" | "coach";
}): Promise<EnglishMistakeItem | null> {
  const resolvedOwner = await resolveOwnerKey(input.ownerKey);
  const now = new Date();
  const source = input.origin === "grammar" ? "grammar_exercise" : "speaking_session";
  const contextKey =
    input.origin === "coach"
      ? `coach:${input.errorCategory.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 50) || "note"}`
      : `manual:${input.origin}`;
  const mistakeHash = createHash("sha256")
    .update(`${input.originalText.trim().toLowerCase()}\n${input.correctedText.trim().toLowerCase()}`)
    .digest("hex");

  try {
    const [saved] = await getDb()
      .insert(englishMistakeBank)
      .values({
        ownerKey: resolvedOwner,
        source,
        contextKey,
        mistakeHash,
        errorCategory: input.errorCategory,
        originalText: input.originalText.trim(),
        correctedText: input.correctedText.trim(),
        explanationUk: input.explanationUk?.trim() || null,
        status: "active",
        lastSeenAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [
          englishMistakeBank.ownerKey,
          englishMistakeBank.source,
          englishMistakeBank.contextKey,
          englishMistakeBank.mistakeHash,
        ],
        set: {
          occurrenceCount: sql`${englishMistakeBank.occurrenceCount} + 1`,
          correctedText: input.correctedText.trim(),
          explanationUk: input.explanationUk?.trim() || null,
          status: "active",
          masteredAt: null,
          lastSeenAt: now,
          updatedAt: now,
        },
      })
      .returning();

    return saved ? serializeMistake(saved) : null;
  } catch (error) {
    if (isMissingMistakeTable(error)) return null;
    throw error;
  }
}

export async function updateEnglishMistakeStatus(input: {
  ownerKey?: string;
  id: string;
  status: MistakeStatus;
}): Promise<EnglishMistakeItem | null> {
  const resolvedOwner = await resolveOwnerKey(input.ownerKey);
  const now = new Date();

  try {
    const [updated] = await getDb()
      .update(englishMistakeBank)
      .set({
        status: input.status,
        masteredAt: input.status === "mastered" ? now : null,
        updatedAt: now,
      })
      .where(
        and(
          eq(englishMistakeBank.id, input.id),
          eq(englishMistakeBank.ownerKey, resolvedOwner)
        )
      )
      .returning();

    return updated ? serializeMistake(updated) : null;
  } catch (error) {
    if (isMissingMistakeTable(error)) return null;
    throw error;
  }
}
