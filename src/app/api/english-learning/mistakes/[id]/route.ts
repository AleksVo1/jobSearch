import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { updateEnglishMistakeStatusSchema } from "@/features/english-learning/mistakes";
import { getCurrentIdentity } from "@/lib/auth/identity";
import { guardApiRoute } from "@/lib/security/api-guard";
import { updateEnglishMistakeStatus } from "@/server/services/english-mistake-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStoreHeaders = { "Cache-Control": "no-store" };
const uuidSchema = z.string().uuid();

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const guardResponse = await guardApiRoute(request, {
    bucket: "english:mistakes:update",
    limit: 60,
    windowMs: 60_000,
    requireAuthIfConfigured: true,
  });
  if (guardResponse) return guardResponse;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json(
      { code: "invalid_input", error: "Некоректний ідентифікатор помилки." },
      { status: 400, headers: noStoreHeaders }
    );
  }

  const parsed = updateEnglishMistakeStatusSchema.safeParse(
    await request.json().catch(() => null)
  );
  if (!parsed.success) {
    return NextResponse.json(
      { code: "invalid_input", error: "Некоректний статус помилки." },
      { status: 400, headers: noStoreHeaders }
    );
  }

  const identity = await getCurrentIdentity();
  try {
    const item = await updateEnglishMistakeStatus({
      ownerKey: identity.ownerKey,
      id,
      status: parsed.data.status,
    });
    if (!item) {
      return NextResponse.json(
        { code: "not_found", error: "Помилку не знайдено." },
        { status: 404, headers: noStoreHeaders }
      );
    }
    return NextResponse.json({ item }, { headers: noStoreHeaders });
  } catch (error) {
    console.error("Failed to update English mistake status", error instanceof Error ? error.name : "UnknownError");
    return NextResponse.json(
      { code: "source_unavailable", error: "Не вдалося оновити статус помилки." },
      { status: 503, headers: noStoreHeaders }
    );
  }
}
