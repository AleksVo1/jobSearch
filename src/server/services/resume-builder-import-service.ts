import { and, desc, eq } from "drizzle-orm";

import { resumeBuilderImportRecordSchema } from "@/features/resume-builder/schemas";
import type { ResumeBuilderData, ResumeBuilderDocumentRecord } from "@/features/resume-builder/types";
import { getDb } from "@/lib/db";
import { resolveOwnerKey } from "@/lib/auth/identity";
import { resumeBuilderDocuments, resumeBuilderImports } from "@/lib/db/schema";
import {
  createFallbackResumeBuilderImport,
  getFallbackResumeBuilderDocumentById,
  getFallbackResumeBuilderImport,
  markFallbackResumeBuilderImportApplied,
  saveFallbackResumeBuilderDraft,
  updateFallbackResumeBuilderImport,
} from "@/server/services/resume-builder-fallback-store";
import { generateResumeBuilderImportParse } from "@/server/services/openai-service";
import { getResumeBuilderDocumentById, saveResumeBuilderDraft } from "@/server/services/resume-builder-service";
import { getErrorChain } from "@/lib/db/errors";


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
  const ownerKey = await resolveOwnerKey(input.ownerKey);
  const normalizedText = ensureTextBasedPdf(input.extractedText);
  const db = getDb();

  try {
    const [created] = await db
      .insert(resumeBuilderImports)
      .values({
        ownerKey,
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
        ownerKey,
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
  ownerKey = await resolveOwnerKey(ownerKey);
  const importRecord = await getResumeBuilderImportById(importId, ownerKey);

  if (!importRecord) {
    throw new Error("Import record not found.");
  }

  if (importRecord.status === "applied" || (importRecord.status === "parsed" && importRecord.parsedJson)) {
    return importRecord;
  }

  // Competing parses may finish after review or even after apply.
  const unchanged = and(
    eq(resumeBuilderImports.id, importId),
    eq(resumeBuilderImports.ownerKey, ownerKey),
    eq(resumeBuilderImports.status, importRecord.status)
  );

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
        .where(unchanged)
        .returning();

      if (updated) return mapImport(updated);
      const current = await getResumeBuilderImportById(importId, ownerKey);
      if (!current) throw new Error("Import record not found.");
      return current;
    } catch (error) {
      if (isMissingResumeBuilderImportsTableError(error)) {
        const updated = updateFallbackResumeBuilderImport({
          importId,
          ownerKey,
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
        .where(unchanged);
    } catch (updateError) {
      if (
        isMissingResumeBuilderImportsTableError(updateError) ||
        (updateError instanceof Error &&
          updateError.message.includes("DATABASE_URL is not configured"))
      ) {
        updateFallbackResumeBuilderImport({
          importId,
          ownerKey,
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
  ownerKey = await resolveOwnerKey(ownerKey);
  const db = getDb();

  try {
    const [row] = await db
      .select()
      .from(resumeBuilderImports)
      .where(
        and(
          eq(resumeBuilderImports.id, id),
          eq(resumeBuilderImports.ownerKey, ownerKey)
        )
      )
      .orderBy(desc(resumeBuilderImports.createdAt))
      .limit(1);

    return row ? mapImport(row) : null;
  } catch (error) {
    if (isMissingResumeBuilderImportsTableError(error)) {
      return getFallbackResumeBuilderImport(id, ownerKey);
    }

    throw error;
  }
}

type ReviewedImport = { documentId: string; parsedJson: ResumeBuilderData };
type ImportRecord = ReturnType<typeof mapImport>;

export class ResumeBuilderImportConflict extends Error {
  constructor() {
    super("This import is unavailable or no longer matches the draft.");
  }
}

function reviewedDraft(record: ImportRecord, preview?: ReviewedImport) {
  if (
    !record.documentId || !record.parsedJson ||
    (record.status !== "parsed" && record.status !== "applied") ||
    (preview && (
      preview.documentId.toLowerCase() !== record.documentId ||
      JSON.stringify(preview.parsedJson) !== JSON.stringify(record.parsedJson)
    ))
  ) {
    throw new ResumeBuilderImportConflict();
  }
  return {
    documentId: record.documentId,
    ownerKey: record.ownerKey,
    data: record.parsedJson,
    source: "imported_pdf" as const,
    versionName: "Imported from PDF",
  };
}

function replayImport(importRecord: ImportRecord, document: ResumeBuilderDocumentRecord | null) {
  // A lost response can be retried. Never replace edits made since the import.
  if (
    !document?.activeVersion ||
    document.activeVersion.documentId !== importRecord.documentId ||
    JSON.stringify(document.activeVersion.data) !== JSON.stringify(importRecord.parsedJson)
  ) {
    throw new ResumeBuilderImportConflict();
  }
  return { importRecord, document };
}

export async function applyResumeBuilderImport(importId: string, preview?: ReviewedImport) {
  const ownerKey = await resolveOwnerKey();
  let loadFallback = true;
  try {
    return await getDb().transaction(async (tx) => {
      const ownedImport = and(
        eq(resumeBuilderImports.id, importId),
        eq(resumeBuilderImports.ownerKey, ownerKey)
      );
      // Lock both records before deciding whether this is a first apply or a retry.
      const [row] = await tx.select({ record: resumeBuilderImports })
        .from(resumeBuilderImports)
        .innerJoin(resumeBuilderDocuments, and(
          eq(resumeBuilderDocuments.id, resumeBuilderImports.documentId),
          eq(resumeBuilderDocuments.ownerKey, ownerKey)
        ))
        .where(ownedImport)
        .for("update");

      loadFallback = false;
      if (!row) throw new ResumeBuilderImportConflict();
      const record = mapImport(row.record);
      const draft = reviewedDraft(record, preview);
      if (record.status === "applied") {
        return replayImport(record, await getResumeBuilderDocumentById(draft.documentId, ownerKey, tx));
      }

      const document = await saveResumeBuilderDraft(draft, tx);
      const [applied] = await tx.update(resumeBuilderImports)
        .set({ status: "applied", updatedAt: new Date() })
        .where(and(
          ownedImport,
          eq(resumeBuilderImports.documentId, draft.documentId),
          eq(resumeBuilderImports.status, "parsed")
        ))
        .returning();
      if (!applied) throw new ResumeBuilderImportConflict();
      return { importRecord: mapImport(applied), document };
    });
  } catch (error) {
    if (!loadFallback || !isMissingResumeBuilderImportsTableError(error)) throw error;
    // A local fallback import is usable only with its matching fallback draft.
    // Keep the check, write and status transition synchronous in this store.
    const record = getFallbackResumeBuilderImport(importId, ownerKey);
    if (!record) throw new ResumeBuilderImportConflict();
    const draft = reviewedDraft(record, preview);
    const current = getFallbackResumeBuilderDocumentById(draft.documentId, ownerKey);
    if (!current) throw new ResumeBuilderImportConflict();
    if (record.status === "applied") return replayImport(record, current);
    const document = saveFallbackResumeBuilderDraft(draft);
    const applied = markFallbackResumeBuilderImportApplied(importId, ownerKey);
    if (!applied) throw new ResumeBuilderImportConflict();
    return { importRecord: applied, document };
  }
}
