import { createHash } from "node:crypto";

import { and, eq, sql } from "drizzle-orm";

import {
  evaluateGrammarAnswer,
  getGrammarExercisesForTopic,
  grammarTopics,
  normalizeGrammarAnswer,
} from "@/features/english-learning/grammar";
import type {
  EnglishAttemptInput,
  EnglishProgressImportInput,
} from "@/features/english-learning/schemas";
import { getDb } from "@/lib/db";
import { resolveOwnerKey } from "@/lib/auth/identity";
import {
  englishGrammarTopics,
  englishMistakeBank,
  englishUserProgress,
} from "@/lib/db/schema";


export class EnglishLearningError extends Error {
  constructor(
    public readonly code: "topic_not_found" | "exercise_not_found",
    message: string
  ) {
    super(message);
    this.name = "EnglishLearningError";
  }
}

export type EnglishLearningProgress = {
  topicId: string;
  status: "not_started" | "in_progress" | "completed";
  completedExerciseIds: string[];
  completedCount: number;
  totalExerciseCount: number;
  correctFirstAttemptCount: number;
  attemptCount: number;
  lastScore: number | null;
  lastPracticedAt: string | null;
};

function serializeProgress(
  topicId: string,
  row?: typeof englishUserProgress.$inferSelect
): EnglishLearningProgress {
  const exerciseIds = new Set(
    getGrammarExercisesForTopic(topicId).map((exercise) => exercise.id)
  );
  const completedExerciseIds = (row?.completedExerciseIds ?? []).filter((id) =>
    exerciseIds.has(id)
  );
  const completedCount = completedExerciseIds.length;
  const totalExerciseCount = exerciseIds.size;
  const status = completedCount === 0
    ? "not_started"
    : completedCount === totalExerciseCount
      ? "completed"
      : "in_progress";

  return {
    topicId,
    status,
    completedExerciseIds,
    completedCount,
    totalExerciseCount,
    correctFirstAttemptCount: Math.min(
      row?.correctFirstAttemptCount ?? 0,
      completedCount
    ),
    attemptCount: row?.attemptCount ?? 0,
    lastScore: row
      ? Math.round((completedCount / totalExerciseCount) * 100)
      : null,
    lastPracticedAt: row?.lastPracticedAt?.toISOString() ?? null,
  };
}

function ensureCatalogTopic(topicId: string) {
  const topic = grammarTopics.find((item) => item.id === topicId);
  if (!topic) {
    throw new EnglishLearningError("topic_not_found", "Grammar topic was not found.");
  }
  return topic;
}

function evaluateAttempt(input: EnglishAttemptInput) {
  const topicExercises = getGrammarExercisesForTopic(input.topicId);
  const exercise = topicExercises.find((item) => item.id === input.exerciseId);
  if (!exercise) {
    throw new EnglishLearningError("exercise_not_found", "Grammar exercise was not found.");
  }

  const normalizedAnswer = normalizeGrammarAnswer(input.answer);
  return {
    exercise,
    topicExercises,
    normalizedAnswer,
    isCorrect: evaluateGrammarAnswer(exercise, input.answer, input.selectedSegment),
  };
}

async function ensureTopicExists(
  db: ReturnType<typeof getDb>,
  topicId: string
) {
  const [topic] = await db
    .select({ id: englishGrammarTopics.id })
    .from(englishGrammarTopics)
    .where(and(eq(englishGrammarTopics.id, topicId), eq(englishGrammarTopics.isActive, true)))
    .limit(1);

  if (!topic) {
    throw new EnglishLearningError("topic_not_found", "Grammar topic was not found.");
  }
}

export async function getEnglishProgress(
  topicId: string,
  ownerKey?: string
) {
  ownerKey = await resolveOwnerKey(ownerKey);
  ensureCatalogTopic(topicId);
  const db = getDb();
  await ensureTopicExists(db, topicId);

  const [progress] = await db
    .select()
    .from(englishUserProgress)
    .where(
      and(
        eq(englishUserProgress.ownerKey, ownerKey),
        eq(englishUserProgress.topicId, topicId)
      )
    )
    .limit(1);

  return serializeProgress(topicId, progress);
}

export async function getEnglishProgressOverview(ownerKey?: string) {
  ownerKey = await resolveOwnerKey(ownerKey);
  const knownTopicIds = new Set(grammarTopics.map((topic) => topic.id));
  const rows = await getDb()
    .select()
    .from(englishUserProgress)
    .where(eq(englishUserProgress.ownerKey, ownerKey));

  return rows
    .filter((row) => knownTopicIds.has(row.topicId))
    .map((row) => serializeProgress(row.topicId, row));
}

export async function saveEnglishAttempt(
  input: EnglishAttemptInput,
  ownerKey?: string
) {
  ownerKey = await resolveOwnerKey(ownerKey);
  ensureCatalogTopic(input.topicId);

  const evaluation = evaluateAttempt(input);
  const db = getDb();

  return db.transaction(async (tx) => {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext(${ownerKey}), hashtext(${input.topicId}))`
    );

    const [topic] = await tx
      .select({ id: englishGrammarTopics.id })
      .from(englishGrammarTopics)
      .where(
        and(
          eq(englishGrammarTopics.id, input.topicId),
          eq(englishGrammarTopics.isActive, true)
        )
      )
      .limit(1);

    if (!topic) {
      throw new EnglishLearningError("topic_not_found", "Grammar topic was not found.");
    }

    const [existing] = await tx
      .select()
      .from(englishUserProgress)
      .where(
        and(
          eq(englishUserProgress.ownerKey, ownerKey),
          eq(englishUserProgress.topicId, input.topicId)
        )
      )
      .limit(1);

    const now = new Date();
    const contextKey = `${input.topicId}:${evaluation.exercise.id}`;
    const [previousMistake] = await tx
      .select({ id: englishMistakeBank.id })
      .from(englishMistakeBank)
      .where(
        and(
          eq(englishMistakeBank.ownerKey, ownerKey),
          eq(englishMistakeBank.source, "grammar_exercise"),
          eq(englishMistakeBank.contextKey, contextKey)
        )
      )
      .limit(1);

    if (!evaluation.isCorrect) {
      const mistakeHash = createHash("sha256")
        .update(
          JSON.stringify({
            answer: evaluation.normalizedAnswer,
            selectedSegment: input.selectedSegment ?? null,
          })
        )
        .digest("hex");

      await tx
        .insert(englishMistakeBank)
        .values({
          ownerKey,
          topicId: input.topicId,
          source: "grammar_exercise",
          contextKey,
          exerciseId: evaluation.exercise.id,
          mistakeHash,
          errorCategory: input.topicId,
          originalText: input.answer,
          correctedText: evaluation.exercise.answers[0],
          explanationUk: evaluation.exercise.explanation.uk,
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
            originalText: input.answer,
            status: "active",
            masteredAt: null,
            lastSeenAt: now,
            updatedAt: now,
          },
        });
    } else {
      await tx
        .update(englishMistakeBank)
        .set({ status: "mastered", masteredAt: now, updatedAt: now })
        .where(
          and(
            eq(englishMistakeBank.ownerKey, ownerKey),
            eq(englishMistakeBank.source, "grammar_exercise"),
            eq(englishMistakeBank.contextKey, contextKey)
          )
        );
    }

    const alreadyCompleted = existing?.completedExerciseIds.includes(evaluation.exercise.id) ?? false;
    const allowedExerciseIds = new Set(
      evaluation.topicExercises.map((exercise) => exercise.id)
    );
    const completedExerciseIds = new Set(
      (existing?.completedExerciseIds ?? []).filter((id) => allowedExerciseIds.has(id))
    );
    if (evaluation.isCorrect) completedExerciseIds.add(evaluation.exercise.id);

    const completedIds = Array.from(completedExerciseIds);
    const completedCount = completedIds.length;
    const totalExerciseCount = evaluation.topicExercises.length;
    const status = completedCount === totalExerciseCount ? "completed" : "in_progress";
    const completedAt = status === "completed" ? existing?.completedAt ?? now : null;
    const correctFirstAttemptCount = Math.min(
      (existing?.correctFirstAttemptCount ?? 0) +
        (evaluation.isCorrect && !alreadyCompleted && !previousMistake ? 1 : 0),
      completedCount
    );
    const progressValues = {
      status,
      completedExerciseIds: completedIds,
      completedCount,
      totalExerciseCount,
      correctFirstAttemptCount,
      attemptCount: (existing?.attemptCount ?? 0) + 1,
      lastScore: Math.round((completedCount / totalExerciseCount) * 100),
      startedAt: existing?.startedAt ?? now,
      completedAt,
      lastPracticedAt: now,
      updatedAt: now,
    } as const;

    let progress: typeof englishUserProgress.$inferSelect;
    if (existing) {
      const [updated] = await tx
        .update(englishUserProgress)
        .set(progressValues)
        .where(eq(englishUserProgress.id, existing.id))
        .returning();
      progress = updated;
    } else {
      const [created] = await tx
        .insert(englishUserProgress)
        .values({
          ownerKey,
          topicId: input.topicId,
          ...progressValues,
        })
        .returning();
      progress = created;
    }

    return {
      isCorrect: evaluation.isCorrect,
      progress: serializeProgress(input.topicId, progress),
    };
  });
}

export async function importEnglishProgress(
  input: EnglishProgressImportInput,
  ownerKey?: string
) {
  ownerKey = await resolveOwnerKey(ownerKey);
  ensureCatalogTopic(input.topicId);
  const topicExercises = getGrammarExercisesForTopic(input.topicId);
  const allowedExerciseIds = new Set(topicExercises.map((exercise) => exercise.id));
  const importedIds = Array.from(
    new Set(input.completedExerciseIds.filter((id) => allowedExerciseIds.has(id)))
  );
  if (importedIds.length === 0) {
    throw new EnglishLearningError("exercise_not_found", "Grammar exercises were not found.");
  }

  const db = getDb();
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext(${ownerKey}), hashtext(${input.topicId}))`
    );

    const [topic] = await tx
      .select({ id: englishGrammarTopics.id })
      .from(englishGrammarTopics)
      .where(
        and(
          eq(englishGrammarTopics.id, input.topicId),
          eq(englishGrammarTopics.isActive, true)
        )
      )
      .limit(1);
    if (!topic) {
      throw new EnglishLearningError("topic_not_found", "Grammar topic was not found.");
    }

    const [existing] = await tx
      .select()
      .from(englishUserProgress)
      .where(
        and(
          eq(englishUserProgress.ownerKey, ownerKey),
          eq(englishUserProgress.topicId, input.topicId)
        )
      )
      .limit(1);

    const completedIds = Array.from(
      new Set([
        ...(existing?.completedExerciseIds ?? []).filter((id) =>
          allowedExerciseIds.has(id)
        ),
        ...importedIds,
      ])
    );
    const now = new Date();
    const completedCount = completedIds.length;
    const totalExerciseCount = topicExercises.length;
    const status = completedCount === totalExerciseCount ? "completed" : "in_progress";
    const progressValues = {
      status,
      completedExerciseIds: completedIds,
      completedCount,
      totalExerciseCount,
      correctFirstAttemptCount: Math.min(
        existing?.correctFirstAttemptCount ?? 0,
        completedCount
      ),
      attemptCount: Math.max(existing?.attemptCount ?? 0, completedCount),
      lastScore: Math.round((completedCount / totalExerciseCount) * 100),
      startedAt: existing?.startedAt ?? now,
      completedAt: status === "completed" ? existing?.completedAt ?? now : null,
      lastPracticedAt: existing?.lastPracticedAt ?? now,
      updatedAt: now,
    } as const;

    let progress: typeof englishUserProgress.$inferSelect;
    if (existing) {
      const [updated] = await tx
        .update(englishUserProgress)
        .set(progressValues)
        .where(eq(englishUserProgress.id, existing.id))
        .returning();
      progress = updated;
    } else {
      const [created] = await tx
        .insert(englishUserProgress)
        .values({ ownerKey, topicId: input.topicId, ...progressValues })
        .returning();
      progress = created;
    }

    return serializeProgress(input.topicId, progress);
  });
}

export async function resetEnglishProgress(
  topicId: string,
  ownerKey?: string
) {
  ownerKey = await resolveOwnerKey(ownerKey);
  ensureCatalogTopic(topicId);
  const db = getDb();
  await db.transaction(async (tx) => {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext(${ownerKey}), hashtext(${topicId}))`
    );

    const [topic] = await tx
      .select({ id: englishGrammarTopics.id })
      .from(englishGrammarTopics)
      .where(
        and(
          eq(englishGrammarTopics.id, topicId),
          eq(englishGrammarTopics.isActive, true)
        )
      )
      .limit(1);
    if (!topic) {
      throw new EnglishLearningError("topic_not_found", "Grammar topic was not found.");
    }

    await tx
      .delete(englishUserProgress)
      .where(
        and(
          eq(englishUserProgress.ownerKey, ownerKey),
          eq(englishUserProgress.topicId, topicId)
        )
      );
  });
}
