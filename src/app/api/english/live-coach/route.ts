import { NextResponse } from "next/server";

import { liveCoachRequestSchema } from "@/features/english-learning/live-coach";
import { getCurrentIdentity } from "@/lib/auth/identity";
import { guardApiRoute } from "@/lib/security/api-guard";
import {
  LiveCoachError,
  runLiveSpeakingCoachTurn,
} from "@/server/services/english-live-coach-service";
import { HrAiClientError, hrAiErrorMessage } from "@/server/services/hr-ai-client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const noStoreHeaders = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  const guardResponse = await guardApiRoute(request, {
    bucket: "ai:english-live-coach",
    limit: 25,
    windowMs: 60_000,
    requireAuthIfConfigured: true,
  });
  if (guardResponse) return guardResponse;

  const identity = await getCurrentIdentity();
  const body = await request.json().catch(() => null);
  const parsed = liveCoachRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { code: "invalid_input", error: "Перевірте запит для Live Speaking." },
      { status: 400, headers: noStoreHeaders }
    );
  }

  try {
    const result = await runLiveSpeakingCoachTurn(parsed.data, identity.ownerKey);
    return NextResponse.json(result, { headers: noStoreHeaders });
  } catch (error) {
    if (error instanceof LiveCoachError) {
      const status =
        error.code === "audio_too_large"
          ? 413
          : error.code === "unsupported_audio"
            ? 415
            : error.code === "transcription_unavailable"
              ? 503
              : 422;
      return NextResponse.json(
        { code: error.code, error: error.message },
        { status, headers: noStoreHeaders }
      );
    }
    if (error instanceof HrAiClientError) {
      const status =
        error.code === "configuration" || error.code === "authentication" || error.code === "permission"
          ? 503
          : error.code === "rate_limit" || error.code === "quota"
            ? 429
            : error.code === "timeout"
              ? 504
              : 502;
      return NextResponse.json(
        { code: error.code, error: hrAiErrorMessage(error.code, "uk") },
        { status, headers: noStoreHeaders }
      );
    }
    console.error("Live Speaking Coach turn failed", error instanceof Error ? error.name : "UnknownError");
    return NextResponse.json(
      { code: "live_coach_failed", error: "Не вдалося обробити репліку. Спробуйте ще раз." },
      { status: 502, headers: noStoreHeaders }
    );
  }
}
