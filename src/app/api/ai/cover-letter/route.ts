import { guardApiRoute } from "@/lib/security/api-guard";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getCoverLetterForVacancy } from "@/server/services/cover-letter-service";

const requestSchema = z.object({
  vacancyId: z.string().uuid(),
  force: z.boolean().optional(),
  variationHint: z.string().trim().min(1).max(120).optional(),
});

export async function POST(request: NextRequest) {
  const guardResponse = await guardApiRoute(request, { bucket: "ai:cover-letter", limit: 15, windowMs: 60000, requireAuthIfConfigured: true });
  if (guardResponse) return guardResponse;

  const body = await request.json().catch(() => null);
  const parsed = requestSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  try {
    const result = await getCoverLetterForVacancy(parsed.data.vacancyId, {
      force: parsed.data.force ?? false,
      variationHint: parsed.data.variationHint,
    });
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not generate cover letter.",
      },
      { status: 500 }
    );
  }
}
