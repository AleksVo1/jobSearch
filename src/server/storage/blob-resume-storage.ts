import { put } from "@vercel/blob";

import { getStorageEnv } from "@/env";

function sanitizeFileName(fileName: string) {
  const normalized = fileName
    .toLowerCase()
    .replace(/[^a-z0-9.-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  return normalized.endsWith(".pdf") ? normalized : `${normalized || "resume"}.pdf`;
}

export async function uploadResumePdf(file: File) {
  const { BLOB_READ_WRITE_TOKEN } = getStorageEnv();
  const pathname = `resumes/default/${Date.now()}-${sanitizeFileName(file.name)}`;

  return put(pathname, file, {
    access: "public",
    contentType: "application/pdf",
    addRandomSuffix: false,
    token: BLOB_READ_WRITE_TOKEN,
  });
}
