import { z } from "zod";
import {
  getResumeFileTypeFromName,
  resumeFileTypes,
  type ResumeFileType,
} from "@/features/resume/types";

export const MAX_RESUME_FILE_SIZE_BYTES = Math.round(2.5 * 1024 * 1024);
export const RESUME_MIME_TYPES: Record<ResumeFileType, readonly string[]> = {
  pdf: ["application/pdf"],
  docx: [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ],
  txt: ["text/plain"],
};

export const resumeMetadataSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  fileSizeBytes: z
    .number()
    .int()
    .positive()
    .max(MAX_RESUME_FILE_SIZE_BYTES),
  fileType: z.enum(resumeFileTypes),
  fileUrl: z.string().url(),
});

export function inferResumeFileType(file: File) {
  const byName = getResumeFileTypeFromName(file.name);

  if (byName) {
    return byName;
  }

  const match = Object.entries(RESUME_MIME_TYPES).find(([, mimeTypes]) =>
    mimeTypes.includes(file.type)
  );

  return (match?.[0] as ResumeFileType | undefined) ?? null;
}

export function validateResumeFile(file: File) {
  if (file.size <= 0) {
    throw new Error("Resume file is empty.");
  }

  if (file.size > MAX_RESUME_FILE_SIZE_BYTES) {
    throw new Error("Resume file must be 2.5 MB or smaller.");
  }

  const fileType = inferResumeFileType(file);

  if (!fileType) {
    throw new Error("Supported resume formats: PDF, DOCX, TXT.");
  }

  return fileType;
}
