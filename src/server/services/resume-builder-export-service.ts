import crypto from "node:crypto";
import { and, eq } from "drizzle-orm";

import { resumeBuilderExportRecordSchema } from "@/features/resume-builder/schemas";
import { getDb } from "@/lib/db";
import { resumeBuilderExports } from "@/lib/db/schema";
import { resolveOwnerKey } from "@/server/services/owner-key-service";
import {
  createFallbackResumeBuilderExport,
  getFallbackResumeBuilderExport,
} from "@/server/services/resume-builder-fallback-store";
import { renderResumeBuilderPdfBuffer } from "@/server/services/resume-builder-pdf-service";
import { getResumeBuilderDocumentById } from "@/server/services/resume-builder-service";
import { uploadResumeBuilderPdf } from "@/server/storage/blob-resume-builder-storage";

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

function mapExportRecord(row: typeof resumeBuilderExports.$inferSelect) {
  return resumeBuilderExportRecordSchema.parse({
    id: row.id,
    ownerKey: row.ownerKey,
    documentId: row.documentId,
    versionId: row.versionId,
    fileUrl: row.fileUrl,
    fileName: row.fileName,
    fileSizeBytes: row.fileSizeBytes,
    format: row.format,
    atsScore: row.atsScore,
    inputHash: row.inputHash,
    createdAt: row.createdAt.toISOString(),
  });
}

export async function exportResumeBuilderPdf(input: {
  documentId: string;
  ownerKey?: string;
}) {
  const resolvedOwnerKey = await resolveOwnerKey(input.ownerKey);
  const document = await getResumeBuilderDocumentById(input.documentId, resolvedOwnerKey);

  if (!document?.activeVersion) {
    throw new Error("Resume builder document not found.");
  }

  const inputHash = crypto
    .createHash("sha256")
    .update(
      JSON.stringify({
        documentId: document.document.id,
        versionId: document.activeVersion.id,
        title: document.document.title,
        templateId: document.document.templateId,
        data: document.activeVersion.data,
      })
    )
    .digest("hex");
  const fileName = `${sanitizeExportName(document.document.title)}.pdf`;

  const db = getDb();

  try {
    const [existing] = await db
      .select()
      .from(resumeBuilderExports)
      .where(
        and(
          eq(resumeBuilderExports.ownerKey, resolvedOwnerKey),
          eq(resumeBuilderExports.versionId, document.activeVersion.id),
          eq(resumeBuilderExports.inputHash, inputHash)
        )
      )
      .limit(1);

    if (existing) {
      return mapExportRecord(existing);
    }

    const pdfBuffer = await renderResumeBuilderPdfBuffer({
      resume: document.activeVersion.data,
      templateId: document.document.templateId as "ats-classic" | "modern-two-column",
    });
    const blob = await uploadResumeBuilderPdf({
      documentId: document.document.id,
      fileName,
      inputHash,
      ownerKey: resolvedOwnerKey,
      content: pdfBuffer,
    });

    const [created] = await db
      .insert(resumeBuilderExports)
      .values({
        ownerKey: resolvedOwnerKey,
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

    return mapExportRecord(created);
  } catch (error) {
    if (isMissingResumeBuilderExportsTableError(error)) {
      const existing = getFallbackResumeBuilderExport({
        ownerKey: resolvedOwnerKey,
        versionId: document.activeVersion.id,
        inputHash,
      });

      if (existing) {
        return existing;
      }

      const pdfBuffer = await renderResumeBuilderPdfBuffer({
        resume: document.activeVersion.data,
        templateId: document.document.templateId as "ats-classic" | "modern-two-column",
      });
      const blob = await uploadResumeBuilderPdf({
        documentId: document.document.id,
        fileName,
        inputHash,
        ownerKey: resolvedOwnerKey,
        content: pdfBuffer,
      });

      return createFallbackResumeBuilderExport({
        ownerKey: resolvedOwnerKey,
        documentId: document.document.id,
        versionId: document.activeVersion.id,
        fileUrl: blob.url,
        fileName,
        fileSizeBytes: pdfBuffer.byteLength,
        atsScore: document.document.atsScore,
        inputHash,
      });
    }

    throw error;
  }
}
