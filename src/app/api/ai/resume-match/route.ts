import { guardApiRoute } from "@/lib/security/api-guard";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getResumeMatchForVacancy } from "@/server/services/resume-match-service";

const requestSchema = z.object({
  vacancyId: z.string().uuid(),
});

export async function POST(request: NextRequest) {
  const guardResponse = await guardApiRoute(request, { bucket: "ai:resume-match", limit: 15, windowMs: 60000, requireAuthIfConfigured: true });
  if (guardResponse) return guardResponse;

  const body = await request.json().catch(() => null);
  const parsed = requestSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  try {
    const result = await getResumeMatchForVacancy(parsed.data.vacancyId);
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not compare vacancy with resume.",
      },
      { status: 500 }
    );
  }
}
