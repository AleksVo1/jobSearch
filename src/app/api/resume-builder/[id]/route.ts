import { NextRequest, NextResponse } from "next/server";

import {
  resumeBuilderDataSchema,
  resumeBuilderTemplateIdSchema,
} from "@/features/resume-builder/schemas";
import {
  deleteResumeBuilderDocument,
  getResumeBuilderDocumentById,
  saveResumeBuilderDraft,
} from "@/server/services/resume-builder-service";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const document = await getResumeBuilderDocumentById(id);

    if (!document) {
      return NextResponse.json({ error: "Resume builder document not found." }, { status: 404 });
    }

    return NextResponse.json({ document });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to load resume builder document.",
      },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const body = (await request.json()) as {
      title?: string;
      templateId?: unknown;
      data?: unknown;
    };

    const data = resumeBuilderDataSchema.parse(body.data);
    const templateId =
      body.templateId === undefined
        ? undefined
        : resumeBuilderTemplateIdSchema.parse(body.templateId);
    const document = await saveResumeBuilderDraft({
      documentId: id,
      title: body.title,
      templateId,
      data,
    });

    return NextResponse.json({ document });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to save resume builder draft.",
      },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const document = await deleteResumeBuilderDocument(id);

    if (!document) {
      return NextResponse.json(
        { error: "Resume builder document not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({ document });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to delete resume builder document.",
      },
      { status: 400 }
    );
  }
}
