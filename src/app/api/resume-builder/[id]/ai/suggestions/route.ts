import { NextResponse } from "next/server";

import { resumeBuilderDataSchema } from "@/features/resume-builder/schemas";
import { getResumeBuilderAiSuggestions } from "@/server/services/resume-builder-ai-service";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const body = (await request.json()) as { data?: unknown };
    const data = resumeBuilderDataSchema.parse(body.data);
    const suggestions = await getResumeBuilderAiSuggestions({
      documentId: id,
      builderData: data,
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
