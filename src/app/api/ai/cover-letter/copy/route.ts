import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { markCoverLetterCopied } from "@/server/services/cover-letter-service";

const requestSchema = z.object({
  coverLetterId: z.string().uuid(),
});

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = requestSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  try {
    await markCoverLetterCopied(parsed.data.coverLetterId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not update cover letter state.",
      },
      { status: 500 }
    );
  }
}
