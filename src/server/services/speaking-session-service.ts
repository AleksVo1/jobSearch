import { desc, eq } from "drizzle-orm";

import type { SpeakingEvaluationResult, SpeakingSessionSummary } from "@/features/english-learning/schemas";
import { getDb } from "@/lib/db";
import { englishSpeakingSessions } from "@/lib/db/schema";

function isMissingSpeakingSessionsTable(error: unknown) {
  return Boolean(
    error &&
    typeof error === "object" &&
    (("code" in error && error.code === "42P01") ||
      ("message" in error && typeof error.message === "string" && error.message.includes('relation "english_speaking_sessions" does not exist')))
  );
}

export async function saveSpeakingSession(input: {
  ownerKey: string;
  roleId: string;
  questionIndex: number;
  question: string;
  grammarTarget: string;
  result: SpeakingEvaluationResult;
  model: string;
}) {
  try {
    await getDb().insert(englishSpeakingSessions).values({
      id: input.result.sessionId,
      ownerKey: input.ownerKey,
      roleId: input.roleId,
      questionIndex: input.questionIndex,
      question: input.question,
      grammarTarget: input.grammarTarget,
      transcript: input.result.transcript,
      overallCefr: input.result.overallCefr,
      grammarScore: input.result.scores.grammar,
      fluencyScore: input.result.scores.fluency,
      vocabularyScore: input.result.scores.vocabulary,
      relevanceScore: input.result.scores.relevance,
      metrics: input.result.metrics,
      feedback: {
        summaryUk: input.result.summaryUk,
        strengths: input.result.strengths,
        improvements: input.result.improvements,
        sentenceComparisons: input.result.sentenceComparisons,
        vocabularyBooster: input.result.vocabularyBooster,
      },
      model: input.model,
    });
    return true;
  } catch (error) {
    if (isMissingSpeakingSessionsTable(error)) return false;
    throw error;
  }
}

export async function listSpeakingSessions(ownerKey: string, limit = 8): Promise<SpeakingSessionSummary[]> {
  try {
    const rows = await getDb()
      .select({
        id: englishSpeakingSessions.id,
        roleId: englishSpeakingSessions.roleId,
        question: englishSpeakingSessions.question,
        overallCefr: englishSpeakingSessions.overallCefr,
        grammar: englishSpeakingSessions.grammarScore,
        fluency: englishSpeakingSessions.fluencyScore,
        vocabulary: englishSpeakingSessions.vocabularyScore,
        relevance: englishSpeakingSessions.relevanceScore,
        metrics: englishSpeakingSessions.metrics,
        createdAt: englishSpeakingSessions.createdAt,
      })
      .from(englishSpeakingSessions)
      .where(eq(englishSpeakingSessions.ownerKey, ownerKey))
      .orderBy(desc(englishSpeakingSessions.createdAt))
      .limit(Math.max(1, Math.min(limit, 20)));

    return rows.map((row) => ({
      id: row.id,
      roleId: row.roleId,
      question: row.question,
      overallCefr: row.overallCefr as SpeakingSessionSummary["overallCefr"],
      scores: {
        grammar: row.grammar,
        fluency: row.fluency,
        vocabulary: row.vocabulary,
        relevance: row.relevance,
      },
      metrics: row.metrics as SpeakingSessionSummary["metrics"],
      createdAt: row.createdAt.toISOString(),
    }));
  } catch (error) {
    if (isMissingSpeakingSessionsTable(error)) return [];
    throw error;
  }
}
