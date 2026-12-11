import { NextResponse } from "next/server";

import {
  resumeMetadataSchema,
  validateResumeFile,
} from "@/features/resume/schemas";
import { extractTextFromResumeFile } from "@/server/services/resume-text-extractor-service";
import { saveUploadedResume } from "@/server/services/resume-service";
import { uploadResumeFile } from "@/server/storage/blob-resume-storage";

import { guardApiRoute } from "@/lib/security/api-guard";

export async function POST(request: Request) {
  const guardResponse = await guardApiRoute(request, { bucket: "resume/upload", limit: 10, windowMs: 60000, requireAuthIfConfigured: true });
  if (guardResponse) return guardResponse;
  const formData = await request.formData().catch(() => null);
  const maybeFile = formData?.get("resume");

  if (!(maybeFile instanceof File)) {
    return NextResponse.json({ error: "No file selected." }, { status: 400 });
  }

  try {
    const fileType = validateResumeFile(maybeFile);
    const extractedText = await extractTextFromResumeFile(maybeFile, fileType);
    const blob = await uploadResumeFile(maybeFile, fileType);

    const metadata = resumeMetadataSchema.parse({
      fileName: maybeFile.name,
      fileSizeBytes: maybeFile.size,
      fileType,
      fileUrl: blob.url,
    });

    const savedResume = await saveUploadedResume({
      fileName: metadata.fileName,
      fileType: metadata.fileType,
      fileUrl: metadata.fileUrl,
      fileSizeBytes: metadata.fileSizeBytes,
      extractedText,
    });

    if (!savedResume) {
      throw new Error("Resume was uploaded but could not be saved.");
    }

    return NextResponse.json({
      resume: {
        id: savedResume.id,
        fileName: savedResume.fileName,
        fileType: savedResume.fileType,
        fileSizeBytes: savedResume.fileSizeBytes,
        fileUrl: savedResume.fileUrl,
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Resume upload failed.",
      },
      { status: 400 }
    );
  }
}
