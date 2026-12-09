import { guardApiRoute } from "@/lib/security/api-guard";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { translateCoverLetter } from "@/server/services/cover-letter-translation-service";

const requestSchema = z.object({
  subject: z.string().trim().min(1).max(140),
  content: z.string().trim().min(1),
});

export async function POST(request: NextRequest) {
  const guardResponse = await guardApiRoute(request, { bucket: "ai:cover-letter-translation", limit: 20, windowMs: 60000, requireAuthIfConfigured: true });
  if (guardResponse) return guardResponse;

  const body = await request.json().catch(() => null);
  const parsed = requestSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  try {
    const result = await translateCoverLetter(parsed.data);
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not translate cover letter.",
      },
      { status: 500 }
    );
  }
}
