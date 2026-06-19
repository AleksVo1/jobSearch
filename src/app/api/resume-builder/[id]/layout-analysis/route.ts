import { NextResponse } from "next/server";

import {
  resumeBuilderDataSchema,
  resumeBuilderTemplateIdSchema,
} from "@/features/resume-builder/schemas";
import { getResumeBuilderLayoutAnalysis } from "@/server/services/resume-builder-pdf-service";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { data?: unknown; templateId?: unknown };
    const data = resumeBuilderDataSchema.parse(body.data);
    const templateId = resumeBuilderTemplateIdSchema.parse(body.templateId);
    const analysis = await getResumeBuilderLayoutAnalysis({
      resume: data,
      templateId,
    });

    return NextResponse.json({ analysis });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to analyze resume layout.",
      },
      { status: 400 }
    );
  }
}
