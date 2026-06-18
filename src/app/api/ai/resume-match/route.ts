import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getResumeMatchForVacancy } from "@/server/services/resume-match-service";

const requestSchema = z.object({
  vacancyId: z.string().uuid(),
});

export async function POST(request: NextRequest) {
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
