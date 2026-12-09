import { guardApiRoute } from "@/lib/security/api-guard";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { translateVacancyDescription } from "@/server/services/vacancy-translation-service";

const requestSchema = z.object({
  vacancyId: z.string().uuid(),
});

export async function POST(request: NextRequest) {
  const guardResponse = await guardApiRoute(request, { bucket: "ai:vacancy-translation", limit: 25, windowMs: 60000, requireAuthIfConfigured: true });
  if (guardResponse) return guardResponse;

  const body = await request.json().catch(() => null);
  const parsed = requestSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  try {
    const result = await translateVacancyDescription(parsed.data.vacancyId);
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not translate vacancy description.",
      },
      { status: 500 }
    );
  }
}
