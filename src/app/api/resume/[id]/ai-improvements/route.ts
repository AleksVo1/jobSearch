import { NextResponse } from "next/server";

import { getResumeAtsImprovements } from "@/server/services/ats-ai-improvement-service";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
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
