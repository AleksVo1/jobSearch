import { NextResponse } from "next/server";

import { exportResumeBuilderPdf } from "@/server/services/resume-builder-export-service";

import { guardApiRoute } from "@/lib/security/api-guard";
import { isValidUuid } from "@/lib/utils";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const guardResponse = await guardApiRoute(_request, { bucket: "resume-builder/[id]/export-pdf", limit: 10, windowMs: 60000, requireAuthIfConfigured: true });
  if (guardResponse) return guardResponse;
  const { id } = await params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid resume builder document id." }, { status: 400 });
  }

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
