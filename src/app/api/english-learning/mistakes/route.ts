import { NextRequest, NextResponse } from "next/server";

import { createEnglishMistakeSchema } from "@/features/english-learning/mistakes";
import { getCurrentIdentity } from "@/lib/auth/identity";
import { guardApiRoute } from "@/lib/security/api-guard";
import {
  listEnglishMistakes,
  saveManualEnglishMistake,
} from "@/server/services/english-mistake-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStoreHeaders = { "Cache-Control": "no-store" };

export async function GET(request: NextRequest) {
  const guardResponse = await guardApiRoute(request, {
    bucket: "english:mistakes:list",
    limit: 60,
    windowMs: 60_000,
  });
  if (guardResponse) return guardResponse;

  const identity = await getCurrentIdentity();
  const statusParam = request.nextUrl.searchParams.get("status");
  const status =
    statusParam === "active" || statusParam === "mastered" ? statusParam : "all";
  const limitParam = Number(request.nextUrl.searchParams.get("limit") ?? "60");
  const limit = Number.isFinite(limitParam) ? limitParam : 60;

  try {
    const summary = await listEnglishMistakes(identity.ownerKey, { status, limit });
    return NextResponse.json(summary, { headers: noStoreHeaders });
  } catch (error) {
    console.error("Failed to list English mistakes", error instanceof Error ? error.name : "UnknownError");
    return NextResponse.json(
      { code: "source_unavailable", error: "Банк помилок тимчасово недоступний." },
      { status: 503, headers: noStoreHeaders }
    );
  }
}

export async function POST(request: NextRequest) {
  const guardResponse = await guardApiRoute(request, {
    bucket: "english:mistakes:create",
    limit: 30,
    windowMs: 60_000,
    requireAuthIfConfigured: true,
  });
  if (guardResponse) return guardResponse;

  const identity = await getCurrentIdentity();
  const parsed = createEnglishMistakeSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { code: "invalid_input", error: "Перевірте поля помилки для збереження." },
      { status: 400, headers: noStoreHeaders }
    );
  }

  try {
    const item = await saveManualEnglishMistake({
      ownerKey: identity.ownerKey,
      ...parsed.data,
    });
    if (!item) {
      return NextResponse.json(
        { code: "source_unavailable", error: "Не вдалося зберегти помилку." },
        { status: 503, headers: noStoreHeaders }
      );
    }
    return NextResponse.json({ item }, { status: 201, headers: noStoreHeaders });
  } catch (error) {
    console.error("Failed to save English mistake", error instanceof Error ? error.name : "UnknownError");
    return NextResponse.json(
      { code: "source_unavailable", error: "Не вдалося зберегти помилку." },
      { status: 503, headers: noStoreHeaders }
    );
  }
}
