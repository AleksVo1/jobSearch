import { put } from "@vercel/blob";

import { getStorageEnv } from "@/env";
import type { ResumeFileType } from "@/features/resume/types";
import { resolveOwnerKey } from "@/lib/auth/identity";
import { sanitizeBlobSegment, sanitizeOwnerSegment } from "@/server/storage/blob-utils";

function ensureFileExtension(fileName: string, fileType: ResumeFileType) {
  return fileName.endsWith(`.${fileType}`) ? fileName : `${fileName}.${fileType}`;
}

function getResumeContentType(fileType: ResumeFileType) {
  switch (fileType) {
    case "pdf":
      return "application/pdf";
    case "docx":
      return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    case "txt":
      return "text/plain; charset=utf-8";
  }
}

export async function uploadResumeFile(
  file: File,
  fileType: ResumeFileType,
  ownerKey?: string
) {
  const { BLOB_READ_WRITE_TOKEN } = getStorageEnv();
  const resolvedOwnerKey = await resolveOwnerKey(ownerKey).catch(() => "default");
  const ownerSegment = sanitizeOwnerSegment(resolvedOwnerKey);
  const pathname = `resumes/${ownerSegment}/${Date.now()}-${ensureFileExtension(
    sanitizeBlobSegment(file.name, "resume"),
    fileType
  )}`;

  return put(pathname, file, {
    access: "public",
    contentType: getResumeContentType(fileType),
    addRandomSuffix: true,
    token: BLOB_READ_WRITE_TOKEN,
  });
}
