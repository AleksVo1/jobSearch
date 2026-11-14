import { randomUUID } from "node:crypto";

import type { SpeakingEvaluationResult } from "@/features/english-learning/schemas";
import { speakingRoles } from "@/features/english-learning/speaking";
import {
  evaluateSpeakingTranscript,
  transcribeSpeakingAudio,
} from "@/server/services/openai-service";

const MIN_WORDS = 5;
const MAX_DURATION_SECONDS = 180;
const FILLER_PATTERN = /\b(?:um+|uh+|erm+|like|actually|basically)\b|\byou know\b/giu;

export class SpeakingEvaluationError extends Error {
  constructor(public readonly code: "too_short" | "too_long" | "invalid_scenario", message: string) {
    super(message);
    this.name = "SpeakingEvaluationError";
  }
}

function countWords(value: string) {
  return value.match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu)?.length ?? 0;
}

function calculateFluencyScore(input: {
  wordsPerMinute: number;
  pauseCount: number;
  fillerWordCount: number;
  wordCount: number;
}) {
  const { wordsPerMinute } = input;
  let paceScore = 90;
  if (wordsPerMinute < 60 || wordsPerMinute > 200) paceScore = 48;
  else if (wordsPerMinute < 80 || wordsPerMinute > 180) paceScore = 65;
  else if (wordsPerMinute < 100 || wordsPerMinute > 160) paceScore = 78;

  const pausePenalty = Math.min(20, input.pauseCount * 3);
  const fillerRate = input.wordCount ? input.fillerWordCount / input.wordCount : 0;
  const fillerPenalty = Math.min(18, Math.round(fillerRate * 180));
  return Math.max(20, Math.min(100, paceScore - pausePenalty - fillerPenalty));
}

function cefrFromScore(score: number): SpeakingEvaluationResult["overallCefr"] {
  if (score < 45) return "A2";
  if (score < 58) return "B1";
  if (score < 68) return "B1+";
  if (score < 78) return "B2";
  if (score < 88) return "B2+";
  return "C1";
}

function normalizeForEvidence(value: string) {
  return value.toLowerCase().replace(/[^\p{L}\p{N}'’]+/gu, " ").trim();
}

export async function evaluateSpeakingAudio(input: {
  bytes: Uint8Array;
  fileName: string;
  mimeType: string;
  roleId: string;
  questionIndex: number;
}) {
  const role = speakingRoles.find((item) => item.id === input.roleId);
  const question = role?.questions[input.questionIndex];
  if (!role || !question) {
    throw new SpeakingEvaluationError("invalid_scenario", "Speaking scenario is invalid.");
  }

  const transcription = await transcribeSpeakingAudio({
    bytes: input.bytes,
    fileName: input.fileName,
    mimeType: input.mimeType,
  });
  const wordCount = countWords(transcription.text);
  if (wordCount < MIN_WORDS) {
    throw new SpeakingEvaluationError("too_short", "Запишіть щонайменше 5 англійських слів для надійного аналізу.");
  }
  if (transcription.durationSeconds > MAX_DURATION_SECONDS) {
    throw new SpeakingEvaluationError("too_long", "Запис має бути коротшим за 3 хвилини.");
  }

  const durationSeconds = Math.max(1, transcription.durationSeconds);
  const wordsPerMinute = Math.round((wordCount / durationSeconds) * 60);
  const pauseCount = transcription.words.reduce((count, word, index, words) => {
    if (!index) return count;
    return count + (word.start - words[index - 1].end > 1.5 ? 1 : 0);
  }, 0);
  const fillerWordCount = transcription.text.match(FILLER_PATTERN)?.length ?? 0;
  const fluencyScore = calculateFluencyScore({ wordsPerMinute, pauseCount, fillerWordCount, wordCount });
  const metrics = {
    durationSeconds: Math.round(durationSeconds * 10) / 10,
    wordCount,
    wordsPerMinute,
    pauseCount,
    fillerWordCount,
    fluencyScore,
  };
  const evaluation = await evaluateSpeakingTranscript({
    transcript: transcription.text,
    question,
    role: role.title,
    grammarTarget: role.grammarTarget,
    metrics,
  });
  const transcriptEvidence = normalizeForEvidence(transcription.text);
  const sentenceComparisons = evaluation.result.sentenceComparisons.filter((item) => {
    const evidence = normalizeForEvidence(item.original);
    return evidence.length >= 3 && transcriptEvidence.includes(evidence);
  });
  const scores = {
    grammar: evaluation.result.grammarScore,
    fluency: fluencyScore,
    vocabulary: evaluation.result.vocabularyScore,
    relevance: evaluation.result.relevanceScore,
  };
  const overallScore = Math.round((scores.grammar + scores.fluency + scores.vocabulary + scores.relevance) / 4);

  return {
    sessionId: randomUUID(),
    overallCefr: cefrFromScore(overallScore),
    transcript: transcription.text,
    scores,
    metrics: {
      durationSeconds: metrics.durationSeconds,
      wordCount,
      wordsPerMinute,
      pauseCount,
      fillerWordCount,
    },
    summaryUk: evaluation.result.summaryUk,
    strengths: evaluation.result.strengths,
    improvements: evaluation.result.improvements,
    sentenceComparisons,
    vocabularyBooster: evaluation.result.vocabularyBooster,
    model: evaluation.model,
  } satisfies SpeakingEvaluationResult & { model: string };
}
