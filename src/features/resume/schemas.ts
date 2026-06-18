import { z } from "zod";

export const MAX_RESUME_FILE_SIZE_BYTES = 5 * 1024 * 1024;
export const PDF_MIME_TYPES = ["application/pdf"] as const;

export const resumeMetadataSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  fileSizeBytes: z
    .number()
    .int()
    .positive()
    .max(MAX_RESUME_FILE_SIZE_BYTES),
  fileType: z.literal("pdf"),
  fileUrl: z.string().url(),
});

export function validatePdfResumeFile(file: File) {
  if (file.size <= 0) {
    throw new Error("Resume file is empty.");
  }

  if (file.size > MAX_RESUME_FILE_SIZE_BYTES) {
    throw new Error("PDF file must be 5 MB or smaller.");
  }

  const isPdfByType = PDF_MIME_TYPES.includes(file.type as (typeof PDF_MIME_TYPES)[number]);
  const isPdfByName = file.name.toLowerCase().endsWith(".pdf");

  if (!isPdfByType && !isPdfByName) {
    throw new Error("Only PDF resumes are supported.");
  }
}
