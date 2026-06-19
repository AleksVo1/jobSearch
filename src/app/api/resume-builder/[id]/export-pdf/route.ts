import { NextResponse } from "next/server";

import { exportResumeBuilderPdf } from "@/server/services/resume-builder-export-service";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const exportRecord = await exportResumeBuilderPdf({
      documentId: id,
    });

    return NextResponse.json({
      export: exportRecord,
      downloadUrl: exportRecord.fileUrl,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to export builder PDF.",
      },
      { status: 400 }
    );
  }
}
