import { guardApiRoute } from "@/lib/security/api-guard";
import { NextResponse } from "next/server";

import { getResumeAtsImprovements } from "@/server/services/ats-ai-improvement-service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guardResponse = await guardApiRoute(request, { bucket: "ai:resume-improvements", limit: 10, windowMs: 60000, requireAuthIfConfigured: true });
  if (guardResponse) return guardResponse;

  const { id } = await context.params;

  try {
    const improvements = await getResumeAtsImprovements(id);
    return NextResponse.json({ improvements });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not generate AI improvements.",
      },
      { status: 500 }
    );
  }
}
