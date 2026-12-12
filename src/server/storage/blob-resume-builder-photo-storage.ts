import { put } from "@vercel/blob";

import { getStorageEnv } from "@/env";
import { resolveOwnerKey } from "@/lib/auth/identity";
import { sanitizeBlobSegment, sanitizeOwnerSegment } from "@/server/storage/blob-utils";

export async function uploadResumeBuilderPhoto(
  file: File,
  options?: { contentType?: string; ownerKey?: string }
) {
  const { BLOB_READ_WRITE_TOKEN } = getStorageEnv();
  const resolvedOwnerKey = await resolveOwnerKey(options?.ownerKey).catch(() => "default");
  const ownerSegment = sanitizeOwnerSegment(resolvedOwnerKey);
  const pathname = `resume-builder/photos/${ownerSegment}/${Date.now()}-${sanitizeBlobSegment(
    file.name,
    "resume-photo"
  )}`;

  return put(pathname, file, {
    access: "public",
    contentType: options?.contentType || file.type || "image/jpeg",
    addRandomSuffix: true,
    token: BLOB_READ_WRITE_TOKEN,
  });
}
