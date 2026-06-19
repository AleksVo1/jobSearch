import { put } from "@vercel/blob";

import { getStorageEnv } from "@/env";
import type { ResumeFileType } from "@/features/resume/types";

function sanitizeFileName(fileName: string) {
  const normalized = fileName
    .toLowerCase()
    .replace(/[^a-z0-9.-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  return normalized || "resume";
}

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

export async function uploadResumeFile(file: File, fileType: ResumeFileType) {
  const { BLOB_READ_WRITE_TOKEN } = getStorageEnv();
  const pathname = `resumes/default/${Date.now()}-${ensureFileExtension(
    sanitizeFileName(file.name),
    fileType
  )}`;

  return put(pathname, file, {
    access: "public",
    contentType: getResumeContentType(fileType),
    addRandomSuffix: false,
    token: BLOB_READ_WRITE_TOKEN,
  });
}
