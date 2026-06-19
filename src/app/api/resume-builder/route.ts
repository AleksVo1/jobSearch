import { NextRequest, NextResponse } from "next/server";

import { resumeBuilderDataSchema } from "@/features/resume-builder/schemas";
import { emptyResumeBuilderData } from "@/features/resume-builder/types";
import {
  createResumeBuilderDraft,
  listResumeBuilderDocuments,
} from "@/server/services/resume-builder-service";

export async function GET() {
  try {
    const items = await listResumeBuilderDocuments();
    return NextResponse.json({ items });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to load resume builder documents.",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      title?: string;
      targetRole?: string | null;
      data?: unknown;
    };

    const document = await createResumeBuilderDraft({
      title: body.title,
      targetRole: body.targetRole,
      data: body.data
        ? resumeBuilderDataSchema.parse(body.data)
        : emptyResumeBuilderData,
    });

    return NextResponse.json({ document }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to create resume builder draft.",
      },
      { status: 400 }
    );
  }
}
