import { put } from "@vercel/blob";

import { getStorageEnv } from "@/env";
import { sanitizeBlobSegment, sanitizeOwnerSegment } from "@/server/storage/blob-utils";

function ensurePdfExtension(fileName: string) {
  return fileName.endsWith(".pdf") ? fileName : `${fileName}.pdf`;
}

export async function uploadResumeBuilderPdf(input: {
  documentId: string;
  fileName: string;
  inputHash: string;
  ownerKey?: string;
  content: Buffer;
}) {
  const { BLOB_READ_WRITE_TOKEN } = getStorageEnv();
  const ownerSegment = sanitizeOwnerSegment(input.ownerKey);
  const documentId = sanitizeBlobSegment(input.documentId, "document");
  const fileName = ensurePdfExtension(
    sanitizeBlobSegment(input.fileName, "resume-builder-export")
  );
  const pathname = `resume-builder/${ownerSegment}/${documentId}/${input.inputHash.slice(0, 16)}-${fileName}`;

  return put(pathname, input.content, {
    access: "public",
    contentType: "application/pdf",
    addRandomSuffix: true,
    token: BLOB_READ_WRITE_TOKEN,
  });
}
