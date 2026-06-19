import { put } from "@vercel/blob";

import { getStorageEnv } from "@/env";

function sanitizeFileName(fileName: string) {
  const normalized = fileName
    .toLowerCase()
    .replace(/[^a-z0-9.-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  return normalized || "resume-builder-export";
}

function ensurePdfExtension(fileName: string) {
  return fileName.endsWith(".pdf") ? fileName : `${fileName}.pdf`;
}

export async function uploadResumeBuilderPdf(input: {
  fileName: string;
  content: Buffer;
}) {
  const { BLOB_READ_WRITE_TOKEN } = getStorageEnv();
  const pathname = `resume-builder/default/${Date.now()}-${ensurePdfExtension(
    sanitizeFileName(input.fileName)
  )}`;

  return put(pathname, input.content, {
    access: "public",
    contentType: "application/pdf",
    addRandomSuffix: false,
    token: BLOB_READ_WRITE_TOKEN,
  });
}
