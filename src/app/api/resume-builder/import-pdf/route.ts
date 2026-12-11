import { NextResponse } from "next/server";

import { extractTextFromResumeFile } from "@/server/services/resume-text-extractor-service";
import { createResumeBuilderImport } from "@/server/services/resume-builder-import-service";
import { uploadResumeFile } from "@/server/storage/blob-resume-storage";
import { validateResumeFile } from "@/features/resume/schemas";

import { guardApiRoute } from "@/lib/security/api-guard";

export async function POST(request: Request) {
  const guardResponse = await guardApiRoute(request, { bucket: "resume-builder/import-pdf", limit: 10, windowMs: 60000, requireAuthIfConfigured: true });
  if (guardResponse) return guardResponse;
  const formData = await request.formData().catch(() => null);
  const maybeFile = formData?.get("resume");
  const documentId = formData?.get("documentId");

  if (!(maybeFile instanceof File)) {
    return NextResponse.json({ error: "No file selected." }, { status: 400 });
  }

  if (typeof documentId !== "string" || !documentId.trim()) {
    return NextResponse.json({ error: "Document id is required." }, { status: 400 });
  }

  try {
    const fileType = validateResumeFile(maybeFile);

    if (fileType !== "pdf") {
      throw new Error("Only PDF is supported for builder import.");
    }

    const extractedText = await extractTextFromResumeFile(maybeFile, fileType);
    const blob = await uploadResumeFile(maybeFile, fileType);
    const importRecord = await createResumeBuilderImport({
      documentId,
      fileName: maybeFile.name,
      fileUrl: blob.url,
      fileSizeBytes: maybeFile.size,
      extractedText,
    });

    return NextResponse.json({ importRecord });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Resume builder import failed.",
      },
      { status: 400 }
    );
  }
}
