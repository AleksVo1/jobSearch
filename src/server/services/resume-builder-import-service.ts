import { and, desc, eq } from "drizzle-orm";

import { resumeBuilderImportRecordSchema } from "@/features/resume-builder/schemas";
import type { ResumeBuilderData } from "@/features/resume-builder/types";
import { getDb } from "@/lib/db";
import { resumeBuilderImports } from "@/lib/db/schema";
import { resolveOwnerKey } from "@/server/services/owner-key-service";
import {
  createFallbackResumeBuilderImport,
  getFallbackResumeBuilderImport,
  markFallbackResumeBuilderImportApplied,
  updateFallbackResumeBuilderImport,
} from "@/server/services/resume-builder-fallback-store";
import { generateResumeBuilderImportParse } from "@/server/services/openai-service";
import { saveResumeBuilderDraft } from "@/server/services/resume-builder-service";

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

function isMissingResumeBuilderImportsTableError(error: unknown) {
  return getErrorChain(error).some((item) => {
    if (!(item instanceof Error)) {
      return false;
    }

    const errorWithCode = item as Error & { code?: unknown };
    const pgCode =
      typeof errorWithCode.code === "string" ? errorWithCode.code : null;

    return (
      item.message.includes("DATABASE_URL is not configured") ||
      item.message.includes('relation "resume_builder_imports" does not exist') ||
      pgCode === "42P01"
    );
  });
}

function mapImport(row: typeof resumeBuilderImports.$inferSelect) {
  return resumeBuilderImportRecordSchema.parse({
    id: row.id,
    ownerKey: row.ownerKey,
    documentId: row.documentId,
    fileName: row.fileName,
    fileUrl: row.fileUrl,
    fileSizeBytes: row.fileSizeBytes,
    extractedText: row.extractedText,
    parsedJson: row.parsedJson,
    status: row.status,
    errorMessage: row.errorMessage,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  });
}

function ensureTextBasedPdf(extractedText: string) {
  const normalized = extractedText.trim();
  const words = normalized.split(/\s+/).filter(Boolean).length;

  if (normalized.length < 200 || words < 40) {
    throw new Error(
      "This looks like a scanned or image-based PDF. Upload a text-based PDF."
    );
  }

  return normalized;
}

export async function createResumeBuilderImport(input: {
  documentId: string;
  fileName: string;
  fileUrl: string;
  fileSizeBytes: number;
  extractedText: string;
  ownerKey?: string;
}) {
  const resolvedOwnerKey = await resolveOwnerKey(input.ownerKey);
  const normalizedText = ensureTextBasedPdf(input.extractedText);
  const db = getDb();

  try {
    const [created] = await db
      .insert(resumeBuilderImports)
      .values({
        ownerKey: resolvedOwnerKey,
        documentId: input.documentId,
        fileName: input.fileName,
        fileUrl: input.fileUrl,
        fileSizeBytes: input.fileSizeBytes,
        extractedText: normalizedText,
        parsedJson: null,
        status: "text_extracted",
        errorMessage: null,
      })
      .returning();

    return mapImport(created);
  } catch (error) {
    if (isMissingResumeBuilderImportsTableError(error)) {
      return createFallbackResumeBuilderImport({
        ownerKey: resolvedOwnerKey,
        documentId: input.documentId,
        fileName: input.fileName,
        fileUrl: input.fileUrl,
        fileSizeBytes: input.fileSizeBytes,
        extractedText: normalizedText,
        parsedJson: null,
      });
    }

    throw error;
  }
}

export async function parseResumeBuilderImport(
  importId: string,
  ownerKey?: string
) {
  const resolvedOwnerKey = await resolveOwnerKey(ownerKey);
  const importRecord = await getResumeBuilderImportById(importId, resolvedOwnerKey);

  if (!importRecord) {
    throw new Error("Import record not found.");
  }

  if (importRecord.parsedJson && importRecord.status === "parsed") {
    return importRecord;
  }

  try {
    const parsed = await generateResumeBuilderImportParse({
      resumeText: ensureTextBasedPdf(importRecord.extractedText),
    });
    const db = getDb();

    try {
      const [updated] = await db
        .update(resumeBuilderImports)
        .set({
          parsedJson: parsed.result,
          status: "parsed",
          errorMessage: null,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(resumeBuilderImports.id, importId),
            eq(resumeBuilderImports.ownerKey, resolvedOwnerKey)
          )
        )
        .returning();

      return updated ? mapImport(updated) : importRecord;
    } catch (error) {
      if (isMissingResumeBuilderImportsTableError(error)) {
        const updated = updateFallbackResumeBuilderImport({
          importId,
          status: "parsed",
          parsedJson: parsed.result,
          errorMessage: null,
        });

        if (!updated) {
          throw new Error("Import record not found.");
        }

        return updated;
      }

      throw error;
    }
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to parse builder import.";

    try {
      const db = getDb();
      await db
        .update(resumeBuilderImports)
        .set({
          status: "failed",
          errorMessage: message,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(resumeBuilderImports.id, importId),
            eq(resumeBuilderImports.ownerKey, resolvedOwnerKey)
          )
        );
    } catch (updateError) {
      if (
        isMissingResumeBuilderImportsTableError(updateError) ||
        (updateError instanceof Error &&
          updateError.message.includes("DATABASE_URL is not configured"))
      ) {
        updateFallbackResumeBuilderImport({
          importId,
          status: "failed",
          errorMessage: message,
        });
      } else {
        throw updateError;
      }
    }

    throw error;
  }
}

export async function getResumeBuilderImportById(
  id: string,
  ownerKey?: string
) {
  const db = getDb();
  const resolvedOwnerKey = await resolveOwnerKey(ownerKey);

  try {
    const [row] = await db
      .select()
      .from(resumeBuilderImports)
      .where(
        and(
          eq(resumeBuilderImports.id, id),
          eq(resumeBuilderImports.ownerKey, resolvedOwnerKey)
        )
      )
      .orderBy(desc(resumeBuilderImports.createdAt))
      .limit(1);

    return row ? mapImport(row) : null;
  } catch (error) {
    if (isMissingResumeBuilderImportsTableError(error)) {
      return getFallbackResumeBuilderImport(id);
    }

    throw error;
  }
}

export async function applyResumeBuilderImport(
  importId: string,
  ownerKey?: string
) {
  const resolvedOwnerKey = await resolveOwnerKey(ownerKey);
  const importRecord = await getResumeBuilderImportById(importId, resolvedOwnerKey);

  if (!importRecord?.documentId || !importRecord.parsedJson) {
    throw new Error("Parsed import data is not available.");
  }

  const document = await saveResumeBuilderDraft({
    documentId: importRecord.documentId,
    ownerKey: resolvedOwnerKey,
    data: importRecord.parsedJson,
    source: "imported_pdf",
    versionName: "Imported from PDF",
  });

  const db = getDb();

  try {
    await db
      .update(resumeBuilderImports)
      .set({
        status: "applied",
        updatedAt: new Date(),
      })
      .where(eq(resumeBuilderImports.id, importId));
  } catch (error) {
    if (isMissingResumeBuilderImportsTableError(error)) {
      markFallbackResumeBuilderImportApplied(importId);
    } else {
      throw error;
    }
  }

  return {
    importRecord,
    document,
  };
}

export async function applyParsedResumeBuilderImport(input: {
  documentId: string;
  parsedJson: ResumeBuilderData;
  ownerKey?: string;
}) {
  const resolvedOwnerKey = await resolveOwnerKey(input.ownerKey);

  return saveResumeBuilderDraft({
    documentId: input.documentId,
    ownerKey: resolvedOwnerKey,
    data: input.parsedJson,
    source: "imported_pdf",
    versionName: "Imported from PDF",
  });
}
