import { NextRequest, NextResponse } from "next/server";

import {
  resumeBuilderDataSchema,
  resumeBuilderTemplateIdSchema,
} from "@/features/resume-builder/schemas";
import { guardApiRoute } from "@/lib/security/api-guard";
import { isValidUuid } from "@/lib/utils";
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
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid resume builder document id." }, { status: 400 });
  }

  try {
    const document = await getResumeBuilderDocumentById(id);

    if (!document) {
      return NextResponse.json({ error: "Resume builder document not found." }, { status: 404 });
    }

    return NextResponse.json({ document });
  } catch (error) {
    console.error("Failed to load resume builder document:", error);
    return NextResponse.json(
      { error: "Failed to load resume builder document." },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const guardResponse = await guardApiRoute(request, {
    bucket: "resume-builder/[id]:write",
    limit: 120,
    windowMs: 60_000,
    requireAuthIfConfigured: true,
  });
  if (guardResponse) return guardResponse;

  const { id } = await params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid resume builder document id." }, { status: 400 });
  }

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
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const guardResponse = await guardApiRoute(request, {
    bucket: "resume-builder/[id]:write",
    limit: 60,
    windowMs: 60_000,
    requireAuthIfConfigured: true,
  });
  if (guardResponse) return guardResponse;

  const { id } = await params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid resume builder document id." }, { status: 400 });
  }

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
    console.error("Failed to delete resume builder document:", error);
    return NextResponse.json(
      { error: "Failed to delete resume builder document." },
      { status: 500 }
    );
  }
}
