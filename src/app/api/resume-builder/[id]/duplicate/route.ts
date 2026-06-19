import { NextResponse } from "next/server";

import { duplicateResumeBuilderDocument } from "@/server/services/resume-builder-service";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const document = await duplicateResumeBuilderDocument(id);
    return NextResponse.json({ document }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to duplicate resume builder document.",
      },
      { status: 400 }
    );
  }
}
