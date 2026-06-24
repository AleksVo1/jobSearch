import { createHash } from "node:crypto";

import { and, asc, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";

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

const DEFAULT_OWNER_KEY = "default";
const QA_PROMPT_VERSION = "v1";
const PROCESS_BATCH_SIZE = 20;
const LEGACY_QA_LEVEL: QaKnowledgeBaseLevel = "middle";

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
  answer: null | {
    id: string;
    shortAnswer: string;
    detailedAnswer: string;
    practicalExample: string | null;
    commonMistakes: string[];
    interviewAnswer: string | null;
    fullAnswer: string;
    model: string;
    promptVersion: string;
    inputHash: string;
    tokensUsed: number | null;
    createdAt: Date;
    updatedAt: Date;
  };
};

function getErrorChain(error: unknown) {
  const chain: unknown[] = [];
  let current = error;

  while (current) {
    chain.push(current);

    if (typeof current === "object" && current !== null && "cause" in current) {
      current = (current as { cause?: unknown }).cause;
      continue;
    }

    break;
  }

  return chain;
}

function isMissingQaLevelColumnError(error: unknown) {
  return getErrorChain(error).some((item) => {
    if (!(item instanceof Error)) {
      return false;
    }

    const errorWithCode = item as Error & { code?: unknown };
    const message = item.message.toLowerCase();

    return (
      message.includes('column "level" does not exist') ||
      message.includes('column qa_questions.level does not exist') ||
      errorWithCode.code === "42703"
    );
  });
}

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

  const numberedOrBulleted = lines
    .map((line) => trimQuestionPrefix(line))
    .filter(Boolean);

  if (numberedOrBulleted.length > 1) {
    return numberedOrBulleted;
  }

  return text
    .split(/\?(?:\s+|$)/u)
    .map((part) => cleanupQaQuestion(part))
    .filter(Boolean)
    .map((part) => (part.endsWith("?") ? part : `${part}?`));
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
  const ownerKey = input.ownerKey ?? DEFAULT_OWNER_KEY;
  const db = getDb();
  const parts = splitBulkQuestions(input.text);

  let added = 0;
  let duplicates = 0;
  let invalid = 0;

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

    let existing: { id: string } | undefined;

    try {
      [existing] = await db
        .select({ id: qaQuestions.id })
        .from(qaQuestions)
        .where(
          and(
            eq(qaQuestions.ownerKey, ownerKey),
            eq(qaQuestions.normalizedQuestion, normalizedQuestion),
            eq(qaQuestions.language, input.language),
            eq(qaQuestions.level, input.level)
          )
        )
        .limit(1);
    } catch (error) {
      if (!isMissingQaLevelColumnError(error)) {
        throw error;
      }

      [existing] = await db
        .select({ id: qaQuestions.id })
        .from(qaQuestions)
        .where(
          and(
            eq(qaQuestions.ownerKey, ownerKey),
            eq(qaQuestions.normalizedQuestion, normalizedQuestion),
            eq(qaQuestions.language, input.language)
          )
        )
        .limit(1);
    }

    if (existing) {
      duplicates += 1;
      continue;
    }

    let created: { id: string } | undefined;

    try {
      [created] = await db
        .insert(qaQuestions)
        .values({
          ownerKey,
          question,
          normalizedQuestion,
          questionHash,
          category: input.category,
          language: input.language,
          level: input.level,
          status: "new",
          updatedAt: new Date(),
        })
        .onConflictDoNothing()
        .returning({ id: qaQuestions.id });
    } catch (error) {
      if (!isMissingQaLevelColumnError(error)) {
        throw error;
      }

      [created] = await db
        .insert(qaQuestions)
        .values({
          ownerKey,
          question,
          normalizedQuestion,
          questionHash,
          category: input.category,
          language: input.language,
          status: "new",
          updatedAt: new Date(),
        })
        .onConflictDoNothing()
        .returning({ id: qaQuestions.id });
    }

    if (created) {
      added += 1;
    } else {
      duplicates += 1;
    }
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
}) {
  const ownerKey = filters?.ownerKey ?? DEFAULT_OWNER_KEY;
  const db = getDb();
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

  try {
    if (filters?.level && filters.level !== "all") {
      conditions.push(eq(qaQuestions.level, filters.level));
    }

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
        createdAt: qaQuestions.createdAt,
        updatedAt: qaQuestions.updatedAt,
        processedAt: qaQuestions.processedAt,
        answerId: qaAnswers.id,
        shortAnswer: qaAnswers.shortAnswer,
        detailedAnswer: qaAnswers.detailedAnswer,
        practicalExample: qaAnswers.practicalExample,
        commonMistakes: qaAnswers.commonMistakes,
        interviewAnswer: qaAnswers.interviewAnswer,
        fullAnswer: qaAnswers.fullAnswer,
        model: qaAnswers.model,
        answerCreatedAt: qaAnswers.createdAt,
        answerUpdatedAt: qaAnswers.updatedAt,
      })
      .from(qaQuestions)
      .leftJoin(qaAnswers, eq(qaAnswers.questionId, qaQuestions.id))
      .where(and(...conditions))
      .orderBy(desc(qaQuestions.createdAt), asc(qaQuestions.question));

    return rows.map((row) => ({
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
            createdAt: row.answerCreatedAt!,
            updatedAt: row.answerUpdatedAt!,
          }
        : null,
    }));
  } catch (error) {
    if (!isMissingQaLevelColumnError(error)) {
      throw error;
    }

    const rows = await db
      .select({
        id: qaQuestions.id,
        question: qaQuestions.question,
        normalizedQuestion: qaQuestions.normalizedQuestion,
        questionHash: qaQuestions.questionHash,
        category: qaQuestions.category,
        language: qaQuestions.language,
        level: sql<QaKnowledgeBaseLevel>`${LEGACY_QA_LEVEL}`.as("level"),
        status: qaQuestions.status,
        createdAt: qaQuestions.createdAt,
        updatedAt: qaQuestions.updatedAt,
        processedAt: qaQuestions.processedAt,
        answerId: qaAnswers.id,
        shortAnswer: qaAnswers.shortAnswer,
        detailedAnswer: qaAnswers.detailedAnswer,
        practicalExample: qaAnswers.practicalExample,
        commonMistakes: qaAnswers.commonMistakes,
        interviewAnswer: qaAnswers.interviewAnswer,
        fullAnswer: qaAnswers.fullAnswer,
        model: qaAnswers.model,
        answerCreatedAt: qaAnswers.createdAt,
        answerUpdatedAt: qaAnswers.updatedAt,
      })
      .from(qaQuestions)
      .leftJoin(qaAnswers, eq(qaAnswers.questionId, qaQuestions.id))
      .where(and(...conditions))
      .orderBy(desc(qaQuestions.createdAt), asc(qaQuestions.question));

    const filteredRows =
      filters?.level && filters.level !== "all"
        ? rows.filter((row) => row.level === filters.level)
        : rows;

    return filteredRows.map((row) => ({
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
            createdAt: row.answerCreatedAt!,
            updatedAt: row.answerUpdatedAt!,
          }
        : null,
    }));
  }
}

export async function getQaQuestionById(
  id: string,
  ownerKey = DEFAULT_OWNER_KEY
): Promise<QaQuestionServiceRecord | null> {
  const db = getDb();
  let row: Record<string, unknown> | undefined;

  try {
    [row] = await db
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
  } catch (error) {
    if (!isMissingQaLevelColumnError(error)) {
      throw error;
    }

    [row] = await db
      .select({
        id: qaQuestions.id,
        question: qaQuestions.question,
        normalizedQuestion: qaQuestions.normalizedQuestion,
        questionHash: qaQuestions.questionHash,
        category: qaQuestions.category,
        language: qaQuestions.language,
        level: sql<QaKnowledgeBaseLevel>`${LEGACY_QA_LEVEL}`.as("level"),
        status: qaQuestions.status,
        createdAt: qaQuestions.createdAt,
        updatedAt: qaQuestions.updatedAt,
        processedAt: qaQuestions.processedAt,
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
  }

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
  ownerKey = DEFAULT_OWNER_KEY
) {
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

  const db = getDb();
  let updated: { id: string } | undefined;

  try {
    [updated] = await db
      .update(qaQuestions)
      .set({
        question: nextQuestion,
        normalizedQuestion: nextNormalized,
        questionHash: nextHash,
        category: input.category ?? current.category,
        language: nextLanguage,
        level: nextLevel,
        status: input.status ?? current.status,
        updatedAt: new Date(),
        processedAt: input.status === "answered" ? new Date() : current.processedAt,
      })
      .where(and(eq(qaQuestions.id, id), eq(qaQuestions.ownerKey, ownerKey)))
      .returning({ id: qaQuestions.id });
  } catch (error) {
    if (!isMissingQaLevelColumnError(error)) {
      throw error;
    }

    [updated] = await db
      .update(qaQuestions)
      .set({
        question: nextQuestion,
        normalizedQuestion: nextNormalized,
        questionHash: nextHash,
        category: input.category ?? current.category,
        language: nextLanguage,
        status: input.status ?? current.status,
        updatedAt: new Date(),
        processedAt: input.status === "answered" ? new Date() : current.processedAt,
      })
      .where(and(eq(qaQuestions.id, id), eq(qaQuestions.ownerKey, ownerKey)))
      .returning({ id: qaQuestions.id });
  }

  return updated ?? null;
}

export async function deleteQaQuestion(id: string, ownerKey = DEFAULT_OWNER_KEY) {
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
  errorMessage?: string | null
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
      finishedAt: new Date(),
    })
    .where(eq(qaAiRuns.id, latest.id));
}

export async function processQaQuestion(
  id: string,
  options?: { regenerate?: boolean; ownerKey?: string }
) {
  const ownerKey = options?.ownerKey ?? DEFAULT_OWNER_KEY;
  const record = await getQaQuestionById(id, ownerKey);

  if (!record) {
    throw new Error("Question not found.");
  }

  if (record.status === "processing") {
    throw new Error("Question is already processing.");
  }

  if (record.answer && !options?.regenerate) {
    return { skipped: true, reason: "already_answered" as const };
  }

  const db = getDb();

  await db
    .update(qaQuestions)
    .set({ status: "processing", updatedAt: new Date() })
    .where(eq(qaQuestions.id, record.id));

  await markQaRun({
    questionId: record.id,
    ownerKey,
    model: "gpt-4.1-mini",
    status: "started",
  });

  try {
    const completion = await generateQaKnowledgeBaseAnswer({
      question: record.question,
      category: record.category,
      language: record.language,
      level: record.level,
    });

    await saveQaAnswer({
      questionId: record.id,
      ownerKey,
      answer: completion.result,
      questionHash: record.questionHash,
      language: record.language,
      model: completion.model,
      tokensUsed: completion.tokensUsed,
    });

    await updateLatestRun(record.id, "success");
    return { skipped: false, id: record.id };
  } catch (error) {
    await db
      .update(qaQuestions)
      .set({ status: "failed", updatedAt: new Date() })
      .where(eq(qaQuestions.id, record.id));
    await updateLatestRun(
      record.id,
      "failed",
      error instanceof Error ? error.message : "AI processing failed."
    );
    throw error;
  }
}

export async function processNewQaQuestions(ownerKey = DEFAULT_OWNER_KEY) {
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
  };

  for (const candidate of candidates) {
    try {
      const result = await processQaQuestion(candidate.id, { ownerKey });
      if (result.skipped) {
        results.skipped += 1;
      } else {
        results.processed += 1;
      }
    } catch {
      results.failed += 1;
    }
  }

  return results;
}
