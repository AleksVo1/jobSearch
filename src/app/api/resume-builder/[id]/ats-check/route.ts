import { NextRequest, NextResponse } from "next/server";

import {
  resumeBuilderDataSchema,
  resumeBuilderTemplateIdSchema,
} from "@/features/resume-builder/schemas";
import { isValidUuid } from "@/lib/utils";
import { getResumeBuilderDocumentById } from "@/server/services/resume-builder-service";
import { runAtsCheckForResumeBuilder } from "@/server/services/resume-builder-ats-service";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid resume builder document id." }, { status: 400 });
  }

  try {
    const document = await getResumeBuilderDocumentById(id);

    if (!document?.activeVersion) {
      return NextResponse.json(
        { error: "Resume builder document not found." },
        { status: 404 }
      );
    }

    const atsCheck = runAtsCheckForResumeBuilder({
      documentId: id,
      data: document.activeVersion.data,
      templateId: resumeBuilderTemplateIdSchema.parse(
        document.document.templateId
      ),
    });

    return NextResponse.json({ atsCheck });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to run builder ATS check.",
      },
      { status: 400 }
    );
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid resume builder document id." }, { status: 400 });
  }

  try {
    const body = (await request.json()) as {
      data?: unknown;
      templateId?: unknown;
    };
    const data = resumeBuilderDataSchema.parse(body.data);
    const atsCheck = runAtsCheckForResumeBuilder({
      documentId: id,
      data,
      templateId: resumeBuilderTemplateIdSchema.parse(
        body.templateId ?? "ats-classic"
      ),
    });

    return NextResponse.json({ atsCheck });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to run builder ATS check.",
      },
      { status: 400 }
    );
  }
}
