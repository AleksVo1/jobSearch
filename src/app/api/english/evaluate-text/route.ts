import { NextResponse } from "next/server";
import { z } from "zod";

import { speakingRoles } from "@/features/english-learning/speaking";
import { getCurrentIdentity } from "@/lib/auth/identity";
import { guardApiRoute } from "@/lib/security/api-guard";
import { evaluateSpeakingText, SpeakingEvaluationError } from "@/server/services/speaking-evaluation-service";
import { saveSpeakingMistakes, saveSpeakingSession } from "@/server/services/speaking-session-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const requestSchema = z.object({
  roleId: z.string().trim().min(1).max(40),
  questionIndex: z.number().int().min(0).max(20),
  question: z.string().trim().max(400).optional(),
  answer: z.string().trim().min(1).max(2500),
});

function jsonError(code: string, error: string, status: number) {
  return NextResponse.json({ code, error }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const guardResponse = await guardApiRoute(request, {
    bucket: "ai:evaluate-text",
    limit: 15,
    windowMs: 60_000,
    requireAuthIfConfigured: true,
  });
  if (guardResponse) return guardResponse;

  const identity = await getCurrentIdentity();
  if (!identity.authenticated) {
    return jsonError("auth_required", "Увійдіть у профіль, щоб аналізувати письмові відповіді.", 401);
  }

  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return jsonError("invalid_input", "Перевірте відповідь і сценарій для аналізу.", 400);
  }

  const { roleId, questionIndex, question, answer } = parsed.data;
  const selectedRole = speakingRoles.find((item) => item.id === roleId);
  if (!selectedRole || questionIndex < 0 || questionIndex >= selectedRole.questions.length) {
    return jsonError("invalid_scenario", "Невідомий сценарій Speaking Studio.", 400);
  }

  try {
    const evaluated = await evaluateSpeakingText({
      answer,
      roleId,
      questionIndex,
      question: question || undefined,
    });
    const { model, ...result } = evaluated;
    let saved = false;
    let mistakesSaved = 0;

    try {
      saved = await saveSpeakingSession({
        ownerKey: identity.ownerKey,
        roleId,
        questionIndex,
        question: question || selectedRole.questions[questionIndex],
        grammarTarget: selectedRole.grammarTarget,
        result,
        model,
      });
    } catch {
      console.error("Written speaking session persistence failed");
    }

    try {
      mistakesSaved = await saveSpeakingMistakes({ ownerKey: identity.ownerKey, result });
    } catch {
      console.error("Written speaking mistakes persistence failed");
    }

    return NextResponse.json(
      { result, saved, mistakesSaved },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    if (error instanceof SpeakingEvaluationError) {
      const status = error.code === "invalid_scenario" ? 400 : 422;
      return jsonError(error.code, error.message, status);
    }
    console.error("Written speaking evaluation failed");
    return jsonError("evaluation_failed", "Не вдалося проаналізувати відповідь. Спробуйте ще раз пізніше.", 502);
  }
}
