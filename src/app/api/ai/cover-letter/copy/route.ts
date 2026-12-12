import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { guardApiRoute } from "@/lib/security/api-guard";
import { markCoverLetterCopied } from "@/server/services/cover-letter-service";

const requestSchema = z.object({
  coverLetterId: z.string().uuid(),
});

export async function POST(request: NextRequest) {
  const guardResponse = await guardApiRoute(request, {
    bucket: "ai:cover-letter:copy",
    limit: 60,
    windowMs: 60_000,
    requireAuthIfConfigured: false,
  });
  if (guardResponse) return guardResponse;

  const body = await request.json().catch(() => null);
  const parsed = requestSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  try {
    const updated = await markCoverLetterCopied(parsed.data.coverLetterId);
    if (!updated) {
      return NextResponse.json({ error: "Cover letter not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Could not update cover letter state." },
      { status: 500 }
    );
  }
}
