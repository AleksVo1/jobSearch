import { guardApiRoute } from "@/lib/security/api-guard";
import { NextResponse } from "next/server";

import { resumeBuilderDataSchema, resumeBuilderTemplateIdSchema } from "@/features/resume-builder/schemas";
import { getResumeBuilderAiSuggestions } from "@/server/services/resume-builder-ai-service";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const guardResponse = await guardApiRoute(request, { bucket: "ai:rb-suggestions", limit: 15, windowMs: 60000, requireAuthIfConfigured: true });
  if (guardResponse) return guardResponse;

  const { id } = await params;

  try {
    const body = (await request.json()) as { data?: unknown; templateId?: unknown };
    const data = resumeBuilderDataSchema.parse(body.data);
    const suggestions = await getResumeBuilderAiSuggestions({
      documentId: id,
      builderData: data,
      templateId: resumeBuilderTemplateIdSchema.parse(body.templateId ?? "ats-classic"),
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
