import { NextResponse } from "next/server";
import { z } from "zod";

import { resumeBuilderDataSchema } from "@/features/resume-builder/schemas";
import { guardApiRoute } from "@/lib/security/api-guard";
import { isValidUuid } from "@/lib/utils";
import {
  applyResumeBuilderImport,
  ResumeBuilderImportConflict,
} from "@/server/services/resume-builder-import-service";

// Bodyless callers use the stored preview. Never treat a malformed preview
// as an instruction to apply the stored data to some other document.
const applyBody = z.union([
  z.strictObject({}).transform(() => undefined),
  z.strictObject({ documentId: z.uuid(), parsedJson: resumeBuilderDataSchema }),
]);

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const guardResponse = await guardApiRoute(request, {
    bucket: "resume-builder/imports/[id]/apply",
    limit: 20,
    windowMs: 60_000,
    requireAuthIfConfigured: true,
  });
  if (guardResponse) return guardResponse;

  const { id } = await params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid import id." }, { status: 400 });
  }

  let preview: z.output<typeof applyBody>;
  try {
    const text = await request.text();
    preview = applyBody.parse(text ? JSON.parse(text) : {});
  } catch {
    return NextResponse.json({ error: "Invalid import preview." }, { status: 400 });
  }

  try {
    const { document, importRecord } = await applyResumeBuilderImport(id, preview);
    // The editor already has the preview. Don't resend extracted text, the
    // file URL or a second copy of the CV. Preserve the bodyless API shape.
    const receipt = preview ? {
      id: importRecord.id,
      documentId: importRecord.documentId,
      status: importRecord.status,
      updatedAt: importRecord.updatedAt,
    } : importRecord;
    return NextResponse.json(
      { document, importRecord: receipt },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    if (error instanceof ResumeBuilderImportConflict) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    return NextResponse.json({ error: "Failed to apply import." }, { status: 500 });
  }
}
