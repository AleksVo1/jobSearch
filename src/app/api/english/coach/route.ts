import { NextResponse } from "next/server";

import { englishCoachRequestSchema } from "@/features/english-learning/coach";
import { getCurrentIdentity } from "@/lib/auth/identity";
import { guardApiRoute } from "@/lib/security/api-guard";
import { generateEnglishCoachReply } from "@/server/services/openai-service";
import { saveCoachMistakes } from "@/server/services/english-mistake-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function jsonError(code: string, error: string, status: number) {
  return NextResponse.json(
    { code, error },
    { status, headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: Request) {
  const guardResponse = await guardApiRoute(request, {
    bucket: "ai:english-coach",
    limit: 20,
    windowMs: 60_000,
    requireAuthIfConfigured: true,
  });
  if (guardResponse) return guardResponse;

  const identity = await getCurrentIdentity();
  if (!identity.authenticated) {
    return jsonError(
      "auth_required",
      "Увійдіть у профіль, щоб користуватися English Coach.",
      401
    );
  }

  const rawBody = await request.json().catch(() => null);
  const parsed = englishCoachRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonError(
      "invalid_input",
      "Перевірте повідомлення для English Coach (1–2000 символів).",
      400
    );
  }

  try {
    const output = await generateEnglishCoachReply(parsed.data);
    let mistakesSaved = 0;
    if (output.result.hasErrors && output.result.corrections.length > 0) {
      try {
        mistakesSaved = await saveCoachMistakes({
          ownerKey: identity.ownerKey,
          corrections: output.result.corrections,
        });
      } catch {
        console.error("Coach mistakes persistence failed");
      }
    }
    return NextResponse.json(
      { reply: output.result, model: output.model, mistakesSaved },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("English Coach reply failed", error instanceof Error ? error.name : "UnknownError");
    return jsonError(
      "coach_failed",
      "Не вдалося отримати відповідь від English Coach. Спробуйте ще раз.",
      502
    );
  }
}
