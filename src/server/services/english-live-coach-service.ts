import { createHash } from "node:crypto";

import { sql } from "drizzle-orm";

import { DEFAULT_GEMINI_MODEL, getGeminiEnv, getHrAiAvailability } from "@/env";
import {
  buildLiveCoachInstructions,
  getLiveCoachScenario,
  liveCoachAiReplySchema,
  type LiveCoachMistake,
  type LiveCoachRequest,
  type LiveCoachTurnResponse,
} from "@/features/english-learning/live-coach";
import { speakingAudioExtension } from "@/features/english-learning/speaking";
import { redactPiiForAi } from "@/lib/ai/pii-redaction";
import { getDb } from "@/lib/db";
import { englishMistakeBank } from "@/lib/db/schema";
import { callHrStructuredAi, HrAiClientError } from "@/server/services/hr-ai-client";
import { transcribeSpeakingAudio } from "@/server/services/openai-service";

const GEMINI_AUDIO_MODELS = [DEFAULT_GEMINI_MODEL, "gemini-2.5-flash-lite", "gemini-2.0-flash"] as const;

export class LiveCoachError extends Error {
  constructor(
    public readonly code:
      | "empty_speech"
      | "unsupported_audio"
      | "audio_too_large"
      | "transcription_unavailable",
    message: string
  ) {
    super(message);
    this.name = "LiveCoachError";
  }
}

async function transcribeWithGeminiAudio(input: {
  base64: string;
  mimeType: string;
}): Promise<string> {
  const env = getGeminiEnv();
  const candidates = Array.from(new Set([env.GEMINI_MODEL, ...GEMINI_AUDIO_MODELS]));
  let lastError: unknown;

  for (const model of candidates) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: "POST",
          signal: AbortSignal.timeout(25_000),
          headers: {
            "content-type": "application/json",
            "x-goog-api-key": env.GEMINI_API_KEY,
          },
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: [
                  {
                    text: "Transcribe the spoken English audio verbatim. Keep grammar mistakes and spoken wording exactly as said without correcting them. If there is no intelligible speech, return an empty string.",
                  },
                  {
                    inlineData: {
                      mimeType: input.mimeType,
                      data: input.base64,
                    },
                  },
                ],
              },
            ],
            generationConfig: {
              temperature: 0,
              maxOutputTokens: 512,
            },
          }),
        }
      );

      if (!response.ok) {
        lastError = new Error(`Gemini audio HTTP ${response.status}`);
        if (response.status === 403 || response.status === 404) continue;
        throw lastError;
      }

      const payload = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const transcript = (payload.candidates?.[0]?.content?.parts?.[0]?.text ?? "")
        .replace(/\s+/g, " ")
        .trim();
      return transcript;
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError instanceof Error ? lastError : new Error("Gemini audio transcription failed.");
}

export async function transcribeLiveCoachAudio(input: {
  audioBase64: string;
  audioMimeType?: string;
}): Promise<string> {
  const rawBase64 = input.audioBase64.replace(/^data:[^;]+;base64,/i, "").trim();
  const mimeType = (input.audioMimeType ?? "audio/webm").split(";")[0].trim().toLowerCase();
  const extension = speakingAudioExtension(mimeType);
  if (!extension) {
    throw new LiveCoachError("unsupported_audio", "Підтримуються WebM, MP4, M4A, MP3, WAV та OGG.");
  }

  const buffer = Buffer.from(rawBase64, "base64");
  if (buffer.byteLength < 512) {
    throw new LiveCoachError("empty_speech", "Запис порожній. Спробуйте сказати речення ще раз.");
  }
  if (buffer.byteLength > 3 * 1024 * 1024) {
    throw new LiveCoachError("audio_too_large", "Запис завеликий. Спробуйте відповісти коротше (до 45 секунд).");
  }

  const availability = getHrAiAvailability();
  if (!availability.configured) {
    throw new HrAiClientError("configuration", "Neither OPENAI_API_KEY nor GEMINI_API_KEY is configured.");
  }

  if (availability.providers.includes("openai")) {
    try {
      const result = await transcribeSpeakingAudio({
        bytes: new Uint8Array(buffer),
        fileName: `live-speaking.${extension}`,
        mimeType,
      });
      return result.text.trim();
    } catch (error) {
      console.warn("live-coach-openai-stt-failed", {
        willFallbackToGemini: availability.providers.includes("gemini"),
        error: error instanceof Error ? error.name : "UnknownError",
      });
      if (!availability.providers.includes("gemini")) {
        throw new LiveCoachError(
          "transcription_unavailable",
          "Не вдалося розпізнати голос. Спробуйте ще раз або скористайтеся живим мікрофоном браузера."
        );
      }
    }
  }

  if (availability.providers.includes("gemini")) {
    try {
      return await transcribeWithGeminiAudio({
        base64: buffer.toString("base64"),
        mimeType: mimeType === "audio/x-m4a" ? "audio/mp4" : mimeType,
      });
    } catch (error) {
      console.error("live-coach-gemini-stt-failed", error instanceof Error ? error.name : "UnknownError");
    }
  }

  throw new LiveCoachError(
    "transcription_unavailable",
    "Не вдалося розпізнати голос. Спробуйте ще раз або продиктуйте через мікрофон браузера."
  );
}

export async function saveLiveCoachMistakes(input: {
  ownerKey: string;
  scenarioId: string;
  mistakes: LiveCoachMistake[];
}): Promise<number> {
  const entries = input.mistakes
    .filter((item) => item.original.trim() && item.corrected.trim())
    .slice(0, 3);
  if (!entries.length) return 0;

  const now = new Date();
  try {
    await getDb().transaction(async (tx) => {
      for (const item of entries) {
        const mistakeHash = createHash("sha256")
          .update(`${item.original.trim().toLowerCase()}\n${item.corrected.trim().toLowerCase()}`)
          .digest("hex");

        await tx
          .insert(englishMistakeBank)
          .values({
            ownerKey: input.ownerKey,
            source: "speaking_session",
            contextKey: `live:${input.scenarioId}`,
            mistakeHash,
            errorCategory: `live:${item.category.toLowerCase().replace(/\s+/g, "_")}`,
            originalText: item.original.trim(),
            correctedText: item.corrected.trim(),
            explanationUk: item.explanationUk.trim(),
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
              explanationUk: item.explanationUk.trim(),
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
    console.warn("live-coach-mistakes-save-failed", error instanceof Error ? error.name : "UnknownError");
    return 0;
  }
}

export async function runLiveSpeakingCoachTurn(
  input: LiveCoachRequest,
  ownerKey?: string
): Promise<LiveCoachTurnResponse> {
  let transcript = input.userText?.trim() ?? "";

  if (!transcript && input.audioBase64) {
    transcript = await transcribeLiveCoachAudio({
      audioBase64: input.audioBase64,
      audioMimeType: input.audioMimeType,
    });
  }

  if (!transcript || transcript.length < 2) {
    throw new LiveCoachError(
      "empty_speech",
      "Не вдалося почути слова. Скажіть коротку фразу англійською ще раз."
    );
  }

  const scenario = getLiveCoachScenario(input.scenarioId);
  const instructions = buildLiveCoachInstructions({
    scenario,
    level: input.level,
    correctionStyle: input.correctionStyle,
  });

  const safeTranscript = redactPiiForAi(transcript);
  const safeHistory = input.history.slice(-10).map((turn) => ({
    role: turn.role,
    content: redactPiiForAi(turn.content),
  }));

  const ai = await callHrStructuredAi({
    schema: liveCoachAiReplySchema,
    name: "live_speaking_coach_turn",
    pipeline: "english:live-coach",
    instructions,
    payload: {
      scenario: scenario.titleEn,
      openingQuestion: scenario.openingQuestion,
      conversationHistory: safeHistory,
      latestUserSpokenTurn: safeTranscript,
    },
    maxTokens: 1600,
  });

  let mistakesSaved = 0;
  if (ownerKey && ai.result.hasMistakes && ai.result.mistakes.length > 0) {
    mistakesSaved = await saveLiveCoachMistakes({
      ownerKey,
      scenarioId: scenario.id,
      mistakes: ai.result.mistakes,
    });
  }

  return {
    transcript,
    reply: ai.result.reply,
    hasMistakes: ai.result.hasMistakes,
    correctedUserSentence: ai.result.correctedUserSentence,
    naturalUpgrade: ai.result.naturalUpgrade,
    mistakes: ai.result.mistakes,
    replyHints: ai.result.replyHints,
    encouragementUk: ai.result.encouragementUk,
    encouragementEn: ai.result.encouragementEn,
    mistakesSaved,
    model: `${ai.provider}:${ai.model}`,
  };
}
