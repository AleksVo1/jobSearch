import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getCoverLetterForVacancy } from "@/server/services/cover-letter-service";

const requestSchema = z.object({
  vacancyId: z.string().uuid(),
  force: z.boolean().optional(),
});

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = requestSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  try {
    const result = await getCoverLetterForVacancy(parsed.data.vacancyId, {
      force: parsed.data.force ?? false,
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