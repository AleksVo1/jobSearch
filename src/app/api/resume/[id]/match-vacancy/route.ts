import { guardApiRoute } from "@/lib/security/api-guard";
import { NextResponse } from "next/server";
import { z } from "zod";

import { getResumeVacancyMatch } from "@/server/services/resume-vacancy-match-service";

const requestSchema = z.object({
  vacancyId: z.string().uuid(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guardResponse = await guardApiRoute(request, { bucket: "ai:resume-match-vacancy", limit: 15, windowMs: 60000, requireAuthIfConfigured: true });
  if (guardResponse) return guardResponse;

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = requestSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  try {
    const result = await getResumeVacancyMatch({
      resumeId: id,
      vacancyId: parsed.data.vacancyId,
    });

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
