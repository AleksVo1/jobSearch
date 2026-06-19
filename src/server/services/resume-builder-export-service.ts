import crypto from "node:crypto";
import { renderToBuffer } from "@react-pdf/renderer";
import { createElement } from "react";

import { resumeBuilderExportRecordSchema } from "@/features/resume-builder/schemas";
import { getDb } from "@/lib/db";
import { resumeBuilderExports } from "@/lib/db/schema";
import { ResumeBuilderPdfDocument } from "@/components/resume-builder/resume-builder-pdf-document";
import { getResumeBuilderDocumentById } from "@/server/services/resume-builder-service";
import { uploadResumeBuilderPdf } from "@/server/storage/blob-resume-builder-storage";

const DEFAULT_OWNER_KEY = "default";

function getErrorChain(error: unknown) {
  const chain: unknown[] = [];
  let current = error;

  while (current) {
    chain.push(current);

    if (
      typeof current === "object" &&
      current !== null &&
      "cause" in current
    ) {
      current = (current as { cause?: unknown }).cause;
      continue;
    }

    break;
  }

  return chain;
}

function isMissingResumeBuilderExportsTableError(error: unknown) {
  return getErrorChain(error).some((item) => {
    if (!(item instanceof Error)) {
      return false;
    }

    const errorWithCode = item as Error & { code?: unknown };
    const pgCode =
      typeof errorWithCode.code === "string" ? errorWithCode.code : null;

    return (
      item.message.includes("DATABASE_URL is not configured") ||
      item.message.includes('relation "resume_builder_exports" does not exist') ||
      pgCode === "42P01"
    );
  });
}

function sanitizeExportName(value: string) {
  return value.trim().replace(/\s+/g, "-") || "ats-resume";
}

export async function exportResumeBuilderPdf(input: {
  documentId: string;
  ownerKey?: string;
}) {
  const ownerKey = input.ownerKey ?? DEFAULT_OWNER_KEY;
  const document = await getResumeBuilderDocumentById(input.documentId, ownerKey);

  if (!document?.activeVersion) {
    throw new Error("Resume builder document not found.");
  }

  const pdfBuffer = await renderToBuffer(
    createElement(ResumeBuilderPdfDocument, {
      resume: document.activeVersion.data,
    }) as never
  );
  const fileName = `${sanitizeExportName(document.document.title)}.pdf`;
  const blob = await uploadResumeBuilderPdf({
    fileName,
    content: pdfBuffer,
  });
  const inputHash = crypto
    .createHash("sha256")
    .update(
      JSON.stringify({
        documentId: document.document.id,
        versionId: document.activeVersion.id,
        title: document.document.title,
        data: document.activeVersion.data,
      })
    )
    .digest("hex");

  const db = getDb();

  try {
    const [created] = await db
      .insert(resumeBuilderExports)
      .values({
        ownerKey,
        documentId: document.document.id,
        versionId: document.activeVersion.id,
        fileUrl: blob.url,
        fileName,
        fileSizeBytes: pdfBuffer.byteLength,
        format: "pdf",
        atsScore: document.document.atsScore,
        inputHash,
      })
      .returning();

    return resumeBuilderExportRecordSchema.parse({
      id: created.id,
      ownerKey: created.ownerKey,
      documentId: created.documentId,
      versionId: created.versionId,
      fileUrl: created.fileUrl,
      fileName: created.fileName,
      fileSizeBytes: created.fileSizeBytes,
      format: created.format,
      atsScore: created.atsScore,
      inputHash: created.inputHash,
      createdAt: created.createdAt.toISOString(),
    });
  } catch (error) {
    if (isMissingResumeBuilderExportsTableError(error)) {
      return resumeBuilderExportRecordSchema.parse({
        id: "ffffffff-ffff-ffff-ffff-ffffffffffff",
        ownerKey,
        documentId: document.document.id,
        versionId: document.activeVersion.id,
        fileUrl: blob.url,
        fileName,
        fileSizeBytes: pdfBuffer.byteLength,
        format: "pdf",
        atsScore: document.document.atsScore,
        inputHash,
        createdAt: new Date().toISOString(),
      });
    }

    throw error;
  }
}
