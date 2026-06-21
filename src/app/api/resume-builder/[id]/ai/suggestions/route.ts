import { NextResponse } from "next/server";

import { atsCheckResultSchema } from "@/features/ats/schemas";
import { resumeBuilderDataSchema } from "@/features/resume-builder/schemas";
import { getResumeBuilderAiSuggestions } from "@/server/services/resume-builder-ai-service";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const body = (await request.json()) as { data?: unknown; atsCheck?: unknown };
    const data = resumeBuilderDataSchema.parse(body.data);
    const atsCheckResult = atsCheckResultSchema.safeParse(body.atsCheck);
    const suggestions = await getResumeBuilderAiSuggestions({
      documentId: id,
      builderData: data,
      atsCheck: atsCheckResult.success ? atsCheckResult.data : null,
    });

    return NextResponse.json({ suggestions });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to generate builder AI suggestions.",
      },
      { status: 400 }
    );
  }
}
