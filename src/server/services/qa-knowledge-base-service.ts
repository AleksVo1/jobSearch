import { createHash } from "node:crypto";

import { and, asc, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";

import { getAiEnv } from "@/env";
import type { QaAiAnswer } from "@/features/qa-knowledge-base/schemas";
import type {
  QaKnowledgeBaseCategory,
  QaKnowledgeBaseLanguage,
  QaKnowledgeBaseLevel,
  QaKnowledgeBaseStatus,
} from "@/features/qa-knowledge-base/types";
import { getDb } from "@/lib/db";
import { qaAiRuns, qaAnswers, qaQuestions } from "@/lib/db/schema";
import { generateQaKnowledgeBaseAnswer } from "@/server/services/openai-service";

const QA_PROMPT_VERSION = "v4";
const PROCESS_BATCH_SIZE = 20;
const QA_SHARED_OWNER_KEY = "default";

function getQaSharedOwnerKey() {
  return QA_SHARED_OWNER_KEY;
}

type QaQuestionServiceRecord = {
  id: string;
  question: string;
  normalizedQuestion: string;
  questionHash: string;
  category: QaKnowledgeBaseCategory;
  language: QaKnowledgeBaseLanguage;
  level: QaKnowledgeBaseLevel;
  status: QaKnowledgeBaseStatus;
  createdAt: Date;
  updatedAt: Date;
  processedAt: Date | null;
  latestAiError: string | null;
  answer: null | {
    id: string;
    shortAnswer: string;
    detailedAnswer: string;
    practicalExample: string | null;
    commonMistakes: string[];
    interviewAnswer: string | null;
    fullAnswer?: string;
    model?: string;
    promptVersion: string;
    inputHash: string;
    tokensUsed: number | null;
    createdAt?: Date;
    updatedAt?: Date;
  };
};

function trimQuestionPrefix(value: string) {
  return value
    .replace(/^\s*\d+[\.)]\s*/u, "")
    .replace(/^\s*[-*•]\s*/u, "")
    .trim();
}

export function normalizeQaQuestion(value: string) {
  return trimQuestionPrefix(value)
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function cleanupQaQuestion(value: string) {
  return trimQuestionPrefix(
    value
      .replace(/[“”]/g, '"')
      .replace(/[‘’]/g, "'")
      .replace(/\s+/g, " ")
      .trim()
  );
}

function buildQuestionHash(input: {
  normalizedQuestion: string;
  language: QaKnowledgeBaseLanguage;
  level: QaKnowledgeBaseLevel;
  promptVersion?: string;
}) {
  return createHash("sha256")
    .update(
      `${input.normalizedQuestion}|${input.language}|${input.level}|${input.promptVersion ?? QA_PROMPT_VERSION}`
    )
    .digest("hex");
}

function buildAnswerInputHash(input: {
  questionHash: string;
  language: QaKnowledgeBaseLanguage;
  promptVersion?: string;
}) {
  return createHash("sha256")
    .update(
      `${input.questionHash}|${input.language}|${input.promptVersion ?? QA_PROMPT_VERSION}`
    )
    .digest("hex");
}

export function splitBulkQuestions(text: string) {
  const lines = text
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter(Boolean);

  const explicitlySeparated = lines.filter((line) => /^\s*(?:\d+[.)]|[-*•])\s+/u.test(line));
  if (explicitlySeparated.length > 1 && explicitlySeparated.length === lines.length) {
    return lines.map((line) => trimQuestionPrefix(line)).filter(Boolean);
  }

  const paragraphs = text
    .split(/\r?\n\s*\r?\n/u)
    .map((paragraph) => cleanupQaQuestion(paragraph))
    .filter(Boolean);
  if (paragraphs.length > 1) {
    return paragraphs;
  }

  if (lines.length > 1 && lines.every((line) => /[?？]\s*$/u.test(line))) {
    return lines.map((line) => cleanupQaQuestion(line));
  }

  if (lines.length > 1) {
    return [cleanupQaQuestion(lines.join(" "))];
  }

  return text
    .split(/\?(?:\s+|$)/u)
    .map((part) => cleanupQaQuestion(part))
    .filter(Boolean)
    .map((part) => (part.endsWith("?") ? part : `${part}?`));
}

export class QaQuestionNotRelevantError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "QaQuestionNotRelevantError";
  }
}

function formatFullAnswer(answer: QaAiAnswer) {
  const mistakes = answer.commonMistakes.length
    ? answer.commonMistakes.map((item) => `- ${item}`).join("\n")
    : "- None specified";

  return [
    "1. Short answer",
    answer.shortAnswer,
    "",
    "2. Detailed explanation",
    answer.detailedAnswer,
    "",
    "3. Practical example",
    answer.practicalExample ?? "—",
    "",
    "4. Common mistakes",
    mistakes,
    "",
    "5. Interview answer",
    answer.interviewAnswer ?? "—",
  ].join("\n");
}

export async function bulkCreateQaQuestions(input: {
  text: string;
  category: QaKnowledgeBaseCategory;
  language: QaKnowledgeBaseLanguage;
  level: QaKnowledgeBaseLevel;
  ownerKey?: string;
}) {
  const ownerKey = getQaSharedOwnerKey();
  const db = getDb();
  const parts = splitBulkQuestions(input.text);

  let duplicates = 0;
  let invalid = 0;
  const seenHashes = new Set<string>();
  const now = new Date();
  const rowsToInsert: Array<{
    ownerKey: string;
    question: string;
    normalizedQuestion: string;
    questionHash: string;
    category: QaKnowledgeBaseCategory;
    language: QaKnowledgeBaseLanguage;
    level: QaKnowledgeBaseLevel;
    status: "new";
    updatedAt: Date;
  }> = [];

  for (const part of parts) {
    const question = cleanupQaQuestion(part);
    const normalizedQuestion = normalizeQaQuestion(question);

    if (!question || !normalizedQuestion) {
      invalid += 1;
      continue;
    }

    const questionHash = buildQuestionHash({
      normalizedQuestion,
      language: input.language,
      level: input.level,
    });

    if (seenHashes.has(questionHash)) {
      duplicates += 1;
      continue;
    }
    seenHashes.add(questionHash);

    rowsToInsert.push({
      ownerKey,
      question,
      normalizedQuestion,
      questionHash,
      category: input.category,
      language: input.language,
      level: input.level,
      status: "new",
      updatedAt: now,
    });
  }

  let added = 0;
  if (rowsToInsert.length > 0) {
    const inserted = await db
      .insert(qaQuestions)
      .values(rowsToInsert)
      .onConflictDoNothing()
      .returning({ id: qaQuestions.id });
    added = inserted.length;
    duplicates += rowsToInsert.length - inserted.length;
  }

  return {
    added,
    duplicates,
    invalid: invalid + Math.max(0, parts.length === 0 ? 1 : 0),
    pendingProcessing: added,
  };
}

export async function listQaQuestions(filters?: {
  search?: string;
  status?: QaKnowledgeBaseStatus | "all";
  category?: QaKnowledgeBaseCategory | "all";
  level?: QaKnowledgeBaseLevel | "all";
  ownerKey?: string;
  limit?: number;
  offset?: number;
  summary?: boolean;
}) {
  const ownerKey = getQaSharedOwnerKey();
  const db = getDb();
  const latestAiError = sql<string | null>`(
    select ${qaAiRuns.errorMessage}
    from ${qaAiRuns}
    where ${qaAiRuns.questionId} = ${qaQuestions.id}
    order by ${qaAiRuns.startedAt} desc
    limit 1
  )`;
  const conditions = [eq(qaQuestions.ownerKey, ownerKey)];

  if (filters?.status && filters.status !== "all") {
    conditions.push(eq(qaQuestions.status, filters.status));
  }

  if (filters?.category && filters.category !== "all") {
    conditions.push(eq(qaQuestions.category, filters.category));
  }

  if (filters?.search?.trim()) {
    const search = `%${filters.search.trim()}%`;
    conditions.push(
      or(
        ilike(qaQuestions.question, search),
        ilike(qaQuestions.normalizedQuestion, search),
        ilike(sql<string>`coalesce(${qaAnswers.fullAnswer}, '')`, search)
      )!
    );
  }

  if (filters?.level && filters.level !== "all") {
    conditions.push(eq(qaQuestions.level, filters.level));
  }

  const includeAnswerBody = filters?.summary !== true;
  const rows = await db
    .select({
      id: qaQuestions.id,
      question: qaQuestions.question,
      normalizedQuestion: qaQuestions.normalizedQuestion,
      questionHash: qaQuestions.questionHash,
      category: qaQuestions.category,
      language: qaQuestions.language,
      level: qaQuestions.level,
      status: qaQuestions.status,
      totalCount: sql<number>`count(*) over()::int`,
      answeredCount: sql<number>`count(*) filter (where ${qaQuestions.status} = 'answered') over()::int`,
      pendingCount: sql<number>`count(*) filter (where ${qaQuestions.status} in ('new', 'pending')) over()::int`,
      failedCount: sql<number>`count(*) filter (where ${qaQuestions.status} = 'failed') over()::int`,
      createdAt: qaQuestions.createdAt,
      updatedAt: qaQuestions.updatedAt,
      processedAt: qaQuestions.processedAt,
      latestAiError,
      answerId: qaAnswers.id,
      shortAnswer: includeAnswerBody ? qaAnswers.shortAnswer : sql<string | null>`null`,
      detailedAnswer: includeAnswerBody ? qaAnswers.detailedAnswer : sql<string | null>`null`,
      practicalExample: includeAnswerBody ? qaAnswers.practicalExample : sql<string | null>`null`,
      commonMistakes: includeAnswerBody ? qaAnswers.commonMistakes : sql<string[] | null>`null`,
      interviewAnswer: includeAnswerBody ? qaAnswers.interviewAnswer : sql<string | null>`null`,
    })
    .from(qaQuestions)
    .leftJoin(qaAnswers, eq(qaAnswers.questionId, qaQuestions.id))
    .where(and(...conditions))
    .orderBy(desc(qaQuestions.createdAt), asc(qaQuestions.question))
    .limit(Math.max(1, Math.min(filters?.limit ?? 50, 100)))
    .offset(Math.max(0, filters?.offset ?? 0));

  return {
    total: rows[0]?.totalCount ?? 0,
    counts: {
      all: rows[0]?.totalCount ?? 0,
      answered: rows[0]?.answeredCount ?? 0,
      pending: rows[0]?.pendingCount ?? 0,
      failed: rows[0]?.failedCount ?? 0,
    },
    questions: rows.map((row) => {
      const { totalCount, answeredCount, pendingCount, failedCount, ...question } = row;
      void totalCount;
      void answeredCount;
      void pendingCount;
      void failedCount;
      return {
        ...question,
        hasAnswer: Boolean(row.answerId),
        answer: includeAnswerBody && row.answerId
          ? {
              id: row.answerId,
              shortAnswer: row.shortAnswer!,
              detailedAnswer: row.detailedAnswer!,
              practicalExample: row.practicalExample,
              commonMistakes: row.commonMistakes ?? [],
              interviewAnswer: row.interviewAnswer,
            }
          : null,
      };
    }),
  };
}

export async function getQaQuestionById(
  id: string,
  ownerKey?: string
): Promise<QaQuestionServiceRecord | null> {
  ownerKey = getQaSharedOwnerKey();
  const db = getDb();
  const latestAiError = sql<string | null>`(
    select ${qaAiRuns.errorMessage}
    from ${qaAiRuns}
    where ${qaAiRuns.questionId} = ${qaQuestions.id}
    order by ${qaAiRuns.startedAt} desc
    limit 1
  )`;
  const [row] = await db
    .select({
      id: qaQuestions.id,
      question: qaQuestions.question,
      normalizedQuestion: qaQuestions.normalizedQuestion,
      questionHash: qaQuestions.questionHash,
      category: qaQuestions.category,
      language: qaQuestions.language,
      level: qaQuestions.level,
      status: qaQuestions.status,
      createdAt: qaQuestions.createdAt,
      updatedAt: qaQuestions.updatedAt,
      processedAt: qaQuestions.processedAt,
      latestAiError,
      answerId: qaAnswers.id,
      shortAnswer: qaAnswers.shortAnswer,
      detailedAnswer: qaAnswers.detailedAnswer,
      practicalExample: qaAnswers.practicalExample,
      commonMistakes: qaAnswers.commonMistakes,
      interviewAnswer: qaAnswers.interviewAnswer,
      fullAnswer: qaAnswers.fullAnswer,
      model: qaAnswers.model,
      promptVersion: qaAnswers.promptVersion,
      inputHash: qaAnswers.inputHash,
      tokensUsed: qaAnswers.tokensUsed,
      answerCreatedAt: qaAnswers.createdAt,
      answerUpdatedAt: qaAnswers.updatedAt,
    })
    .from(qaQuestions)
    .leftJoin(qaAnswers, eq(qaAnswers.questionId, qaQuestions.id))
    .where(and(eq(qaQuestions.id, id), eq(qaQuestions.ownerKey, ownerKey)))
    .limit(1);

  if (!row) {
    return null;
  }

  return {
    ...row,
    answer: row.answerId
      ? {
          id: row.answerId,
          shortAnswer: row.shortAnswer!,
          detailedAnswer: row.detailedAnswer!,
          practicalExample: row.practicalExample,
          commonMistakes: row.commonMistakes ?? [],
          interviewAnswer: row.interviewAnswer,
          fullAnswer: row.fullAnswer!,
          model: row.model!,
          promptVersion: row.promptVersion!,
          inputHash: row.inputHash!,
          tokensUsed: row.tokensUsed,
          createdAt: row.answerCreatedAt!,
          updatedAt: row.answerUpdatedAt!,
        }
      : null,
  } as QaQuestionServiceRecord;
}

export async function updateQaQuestion(
  id: string,
  input: {
    question?: string;
    category?: QaKnowledgeBaseCategory;
    language?: QaKnowledgeBaseLanguage;
    level?: QaKnowledgeBaseLevel;
    status?: QaKnowledgeBaseStatus;
  },
  ownerKey?: string
) {
  ownerKey = getQaSharedOwnerKey();
  const current = await getQaQuestionById(id, ownerKey);

  if (!current) {
    return null;
  }

  const nextQuestion = input.question ? cleanupQaQuestion(input.question) : current.question;
  const nextLanguage = input.language ?? current.language;
  const nextLevel = input.level ?? current.level;
  const nextNormalized = normalizeQaQuestion(nextQuestion);
  const nextHash = buildQuestionHash({
    normalizedQuestion: nextNormalized,
    language: nextLanguage,
    level: nextLevel,
  });
  const answerInputChanged =
    nextHash !== current.questionHash ||
    (input.category !== undefined && input.category !== current.category);

  const db = getDb();
  const [updated] = await db
    .update(qaQuestions)
    .set({
      question: nextQuestion,
      normalizedQuestion: nextNormalized,
      questionHash: nextHash,
      category: input.category ?? current.category,
      language: nextLanguage,
      level: nextLevel,
      status: answerInputChanged ? "new" : (input.status ?? current.status),
      updatedAt: new Date(),
      processedAt: answerInputChanged
        ? null
        : input.status === "answered"
          ? new Date()
          : current.processedAt,
    })
    .where(and(eq(qaQuestions.id, id), eq(qaQuestions.ownerKey, ownerKey)))
    .returning({ id: qaQuestions.id });

  if (updated && answerInputChanged) {
    await db.delete(qaAnswers).where(eq(qaAnswers.questionId, id));
  }

  return updated ?? null;
}

export async function deleteQaQuestion(id: string, ownerKey?: string) {
  ownerKey = getQaSharedOwnerKey();
  const db = getDb();
  await db
    .delete(qaQuestions)
    .where(and(eq(qaQuestions.id, id), eq(qaQuestions.ownerKey, ownerKey)));
}

async function saveQaAnswer(input: {
  questionId: string;
  ownerKey: string;
  answer: QaAiAnswer;
  questionHash: string;
  language: QaKnowledgeBaseLanguage;
  model: string;
  tokensUsed: number | null;
}) {
  const db = getDb();
  const inputHash = buildAnswerInputHash({
    questionHash: input.questionHash,
    language: input.language,
  });
  const fullAnswer = formatFullAnswer(input.answer);

  await db
    .insert(qaAnswers)
    .values({
      questionId: input.questionId,
      ownerKey: input.ownerKey,
      shortAnswer: input.answer.shortAnswer,
      detailedAnswer: input.answer.detailedAnswer,
      practicalExample: input.answer.practicalExample,
      commonMistakes: input.answer.commonMistakes,
      interviewAnswer: input.answer.interviewAnswer,
      fullAnswer,
      model: input.model,
      promptVersion: QA_PROMPT_VERSION,
      inputHash,
      tokensUsed: input.tokensUsed,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: qaAnswers.questionId,
      set: {
        shortAnswer: input.answer.shortAnswer,
        detailedAnswer: input.answer.detailedAnswer,
        practicalExample: input.answer.practicalExample,
        commonMistakes: input.answer.commonMistakes,
        interviewAnswer: input.answer.interviewAnswer,
        fullAnswer,
        model: input.model,
        promptVersion: QA_PROMPT_VERSION,
        inputHash,
        tokensUsed: input.tokensUsed,
        updatedAt: new Date(),
      },
    });

  await db
    .update(qaQuestions)
    .set({
      status: "answered",
      processedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(qaQuestions.id, input.questionId));
}

async function markQaRun(input: {
  questionId: string;
  ownerKey: string;
  model: string;
  status: "started" | "success" | "failed";
  errorMessage?: string | null;
}) {
  const db = getDb();
  const [run] = await db
    .insert(qaAiRuns)
    .values({
      questionId: input.questionId,
      ownerKey: input.ownerKey,
      model: input.model,
      promptVersion: QA_PROMPT_VERSION,
      status: input.status,
      errorMessage: input.errorMessage ?? null,
      finishedAt: input.status === "started" ? null : new Date(),
    })
    .returning({ id: qaAiRuns.id });

  return run?.id ?? null;
}

async function updateLatestRun(
  questionId: string,
  status: "success" | "failed",
  errorMessage?: string | null,
  model?: string
) {
  const db = getDb();
  const [latest] = await db
    .select({ id: qaAiRuns.id })
    .from(qaAiRuns)
    .where(eq(qaAiRuns.questionId, questionId))
    .orderBy(desc(qaAiRuns.startedAt))
    .limit(1);

  if (!latest) {
    return;
  }

  await db
    .update(qaAiRuns)
    .set({
      status,
      errorMessage: errorMessage ?? null,
      ...(model ? { model } : {}),
      finishedAt: new Date(),
    })
    .where(eq(qaAiRuns.id, latest.id));
}

export async function processQaQuestion(
  id: string,
  options?: { regenerate?: boolean; ownerKey?: string }
) {
  const ownerKey = getQaSharedOwnerKey();
  const record = await getQaQuestionById(id, ownerKey);

  if (!record) {
    throw new Error("Question not found.");
  }

  if (record.status === "processing") {
    throw new Error("Question is already processing.");
  }

  if (record.answer?.promptVersion === QA_PROMPT_VERSION && !options?.regenerate) {
    return { skipped: true, reason: "already_answered" as const };
  }

  // Validate configuration before changing the persisted state to processing.
  // A local or deployment misconfiguration must leave the question retryable.
  const aiEnv = getAiEnv();
  const db = getDb();

  await db
    .update(qaQuestions)
    .set({ status: "processing", updatedAt: new Date() })
    .where(eq(qaQuestions.id, record.id));

  await markQaRun({
    questionId: record.id,
    ownerKey,
    model: aiEnv.OPENAI_MODEL,
    status: "started",
  });

  try {
    const completion = await generateQaKnowledgeBaseAnswer({
      question: record.question,
      category: record.category,
      language: record.language,
      level: record.level,
    });

    if (!completion.result.isQaRelevant || !completion.result.answer) {
      throw new QaQuestionNotRelevantError(
        completion.result.relevanceReason ??
          "This question is unrelated to software QA or lacks enough context."
      );
    }

    await saveQaAnswer({
      questionId: record.id,
      ownerKey,
      answer: completion.result.answer,
      questionHash: record.questionHash,
      language: record.language,
      model: completion.model,
      tokensUsed: completion.tokensUsed,
    });

    await updateLatestRun(record.id, "success", null, completion.model);
    return { skipped: false, id: record.id };
  } catch (error) {
    await db
      .update(qaQuestions)
      .set({
        status: error instanceof QaQuestionNotRelevantError ? "archived" : "failed",
        updatedAt: new Date(),
      })
      .where(eq(qaQuestions.id, record.id));
    await updateLatestRun(
      record.id,
      "failed",
      error instanceof Error ? error.message : "AI processing failed."
    );
    throw error;
  }
}

export async function processNewQaQuestions(ownerKey?: string) {
  ownerKey = getQaSharedOwnerKey();
  const db = getDb();
  const candidates = await db
    .select({ id: qaQuestions.id })
    .from(qaQuestions)
    .where(
      and(
        eq(qaQuestions.ownerKey, ownerKey),
        inArray(qaQuestions.status, ["new", "pending", "failed"])
      )
    )
    .orderBy(asc(qaQuestions.createdAt))
    .limit(PROCESS_BATCH_SIZE);

  const results = {
    processed: 0,
    failed: 0,
    skipped: 0,
    processedIds: [] as string[],
  };

  for (const candidate of candidates) {
    try {
      const result = await processQaQuestion(candidate.id, { ownerKey });
      if (result.skipped) {
        results.skipped += 1;
      } else {
        results.processed += 1;
        results.processedIds.push(candidate.id);
      }
    } catch {
      results.failed += 1;
    }
  }

  return results;
}
