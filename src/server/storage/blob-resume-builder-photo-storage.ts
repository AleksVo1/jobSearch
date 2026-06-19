import { put } from "@vercel/blob";

import { getStorageEnv } from "@/env";

function sanitizeFileName(fileName: string) {
  const normalized = fileName
    .toLowerCase()
    .replace(/[^a-z0-9.-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  return normalized || "resume-photo";
}

export async function uploadResumeBuilderPhoto(file: File) {
  const { BLOB_READ_WRITE_TOKEN } = getStorageEnv();
  const pathname = `resume-builder/photos/default/${Date.now()}-${sanitizeFileName(file.name)}`;

  return put(pathname, file, {
    access: "public",
    contentType: file.type || "image/jpeg",
    addRandomSuffix: false,
    token: BLOB_READ_WRITE_TOKEN,
  });
}
