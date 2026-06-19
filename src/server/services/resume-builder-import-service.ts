import { and, desc, eq } from "drizzle-orm";

import { resumeBuilderImportRecordSchema } from "@/features/resume-builder/schemas";
import type { ResumeBuilderData } from "@/features/resume-builder/types";
import { getDb } from "@/lib/db";
import { resumeBuilderImports } from "@/lib/db/schema";
import { generateResumeBuilderImportParse } from "@/server/services/openai-service";
import { saveResumeBuilderDraft } from "@/server/services/resume-builder-service";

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

function createFallbackImportRecord(input: {
  documentId: string;
  fileName: string;
  fileUrl: string;
  fileSizeBytes: number;
  extractedText: string;
  parsedJson: ResumeBuilderData;
}) {
  return resumeBuilderImportRecordSchema.parse({
    id: "00000000-0000-0000-0000-000000000000",
    ownerKey: DEFAULT_OWNER_KEY,
    documentId: input.documentId,
    fileName: input.fileName,
    fileUrl: input.fileUrl,
    fileSizeBytes: input.fileSizeBytes,
    extractedText: input.extractedText,
    parsedJson: input.parsedJson,
    status: "parsed",
    errorMessage: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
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
  const ownerKey = input.ownerKey ?? DEFAULT_OWNER_KEY;
  const normalizedText = ensureTextBasedPdf(input.extractedText);
  const parsed = await generateResumeBuilderImportParse({
    resumeText: normalizedText,
  });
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
        parsedJson: parsed.result,
        status: "parsed",
        errorMessage: null,
      })
      .returning();

    return mapImport(created);
  } catch (error) {
    if (isMissingResumeBuilderImportsTableError(error)) {
      return createFallbackImportRecord({
        documentId: input.documentId,
        fileName: input.fileName,
        fileUrl: input.fileUrl,
        fileSizeBytes: input.fileSizeBytes,
        extractedText: normalizedText,
        parsedJson: parsed.result,
      });
    }

    throw error;
  }
}

export async function getResumeBuilderImportById(
  id: string,
  ownerKey = DEFAULT_OWNER_KEY
) {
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
      return null;
    }

    throw error;
  }
}

export async function applyResumeBuilderImport(
  importId: string,
  ownerKey = DEFAULT_OWNER_KEY
) {
  const importRecord = await getResumeBuilderImportById(importId, ownerKey);

  if (!importRecord?.documentId || !importRecord.parsedJson) {
    throw new Error("Parsed import data is not available.");
  }

  const document = await saveResumeBuilderDraft({
    documentId: importRecord.documentId,
    ownerKey,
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
    if (!isMissingResumeBuilderImportsTableError(error)) {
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
  const ownerKey = input.ownerKey ?? DEFAULT_OWNER_KEY;

  return saveResumeBuilderDraft({
    documentId: input.documentId,
    ownerKey,
    data: input.parsedJson,
    source: "imported_pdf",
    versionName: "Imported from PDF",
  });
}
