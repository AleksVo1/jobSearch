import { guardApiRoute } from "@/lib/security/api-guard";
import { NextResponse } from "next/server";

import { speakingRoles, speakingAudioExtension, SPEAKING_UPLOAD_LIMIT_BYTES, SPEAKING_UPLOAD_LIMIT_SECONDS } from "@/features/english-learning/speaking";
import { getCurrentIdentity } from "@/lib/auth/identity";
import { evaluateSpeakingAudio, SpeakingEvaluationError } from "@/server/services/speaking-evaluation-service";
import { saveSpeakingMistakes, saveSpeakingSession } from "@/server/services/speaking-session-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function jsonError(code: string, error: string, status: number) {
  return NextResponse.json({ code, error }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const guardResponse = await guardApiRoute(request, { bucket: "ai:evaluate-speech", limit: 10, windowMs: 60000, requireAuthIfConfigured: true });
  if (guardResponse) return guardResponse;

  const identity = await getCurrentIdentity();
  if (!identity.authenticated) {
    return jsonError("auth_required", "Увійдіть у профіль, щоб аналізувати голосові відповіді.", 401);
  }

  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > SPEAKING_UPLOAD_LIMIT_BYTES + 16_384) {
    return jsonError("audio_too_large", "Максимальний розмір файлу — 4 МБ.", 413);
  }

  const formData = await request.formData().catch(() => null);
  const audio = formData?.get("audio");
  const roleId = formData?.get("roleId");
  const submittedQuestion = formData?.get("question");
  const submittedIndex = formData?.get("questionIndex");
  const questionIndex = typeof submittedIndex === "string" && /^\d+$/.test(submittedIndex)
    ? Number(submittedIndex) : NaN;
  const submittedDurationSeconds = Number(formData?.get("durationSeconds"));
  if (!(audio instanceof File) || typeof roleId !== "string" || !Number.isInteger(questionIndex)) {
    return jsonError("invalid_input", "Аудіо або сценарій відсутні.", 400);
  }
  const selectedRole = speakingRoles.find((item) => item.id === roleId);
  if (!selectedRole || questionIndex < 0 || questionIndex >= selectedRole.questions.length) {
    return jsonError("invalid_scenario", "Невідомий сценарій Speaking Studio.", 400);
  }
  const question = typeof submittedQuestion === "string" ? submittedQuestion.trim() : "";
  if (question.length > 400) return jsonError("invalid_question", "Запитання надто довге.", 400);
  if (audio.size < 512) return jsonError("empty_audio", "Запис порожній. Спробуйте ще раз.", 422);
  if (audio.size > SPEAKING_UPLOAD_LIMIT_BYTES) return jsonError("audio_too_large", "Максимальний розмір файлу — 4 МБ.", 413);
  const mimeType = audio.type.split(";")[0].toLowerCase();
  const extension = speakingAudioExtension(mimeType);
  if (!extension) {
    return jsonError("unsupported_audio", "Підтримуються WebM, MP4, M4A, MP3, WAV та OGG.", 415);
  }

  if (submittedDurationSeconds > SPEAKING_UPLOAD_LIMIT_SECONDS) {
    return jsonError("too_long", "Максимальна тривалість запису — 3 хвилини.", 422);
  }

  try {
    const evaluated = await evaluateSpeakingAudio({
      bytes: new Uint8Array(await audio.arrayBuffer()),
      fileName: "speaking." + extension,
      mimeType,
      roleId,
      questionIndex,
      question: question || undefined,
      durationSeconds: Number.isFinite(submittedDurationSeconds) && submittedDurationSeconds > 0
        ? submittedDurationSeconds
        : undefined,
    });
    const { model, ...result } = evaluated;
    const role = selectedRole;
    let saved = false;
    let mistakesSaved = 0;
    try {
      saved = await saveSpeakingSession({
        ownerKey: identity.ownerKey,
        roleId,
        questionIndex,
        question: question || role.questions[questionIndex],
        grammarTarget: role.grammarTarget,
        result,
        model,
      });
    } catch {
      console.error("Speaking session persistence failed");
    }
    try {
      mistakesSaved = await saveSpeakingMistakes({ ownerKey: identity.ownerKey, result });
    } catch {
      console.error("Speaking mistakes persistence failed");
    }
    return NextResponse.json({ result, saved, mistakesSaved }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof SpeakingEvaluationError) {
      const status = error.code === "invalid_scenario"
        ? 400
        : error.code === "transcription_unavailable"
          ? 503
          : 422;
      return jsonError(error.code, error.message, status);
    }
    console.error("Speaking evaluation failed");
    return jsonError("evaluation_failed", "Не вдалося проаналізувати запис. Спробуйте ще раз пізніше.", 502);
  }
}
