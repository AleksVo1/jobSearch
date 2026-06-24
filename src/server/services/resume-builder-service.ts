import { and, desc, eq } from "drizzle-orm";

import {
  resumeBuilderDataSchema,
  resumeBuilderDocumentRecordSchema,
  resumeBuilderDocumentSummarySchema,
  resumeBuilderVersionRecordSchema,
} from "@/features/resume-builder/schemas";
import { emptyResumeBuilderData } from "@/features/resume-builder/types";
import type {
  ResumeBuilderData,
  ResumeBuilderTemplateId,
  ResumeBuilderVersionSource,
} from "@/features/resume-builder/types";
import { getDb } from "@/lib/db";
import {
  resumeBuilderDocuments,
  resumeBuilderVersions,
} from "@/lib/db/schema";
import { resolveOwnerKey } from "@/server/services/owner-key-service";
import {
  createFallbackResumeBuilderDraft,
  deleteFallbackResumeBuilderDocument,
  duplicateFallbackResumeBuilderDocument,
  getFallbackResumeBuilderDocumentById,
  getOrCreateFallbackResumeBuilderDraft,
  listFallbackResumeBuilderDocuments,
  saveFallbackResumeBuilderDraft,
  setActiveFallbackResumeBuilderDocument,
} from "@/server/services/resume-builder-fallback-store";

const DEFAULT_TEMPLATE_ID = "ats-classic";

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

function isMissingResumeBuilderTablesError(error: unknown) {
  return getErrorChain(error).some((item) => {
    if (!(item instanceof Error)) {
      return false;
    }

    const errorWithCode = item as Error & { code?: unknown };
    const pgCode =
      typeof errorWithCode.code === "string" ? errorWithCode.code : null;

    return (
      item.message.includes("DATABASE_URL is not configured") ||
      item.message.includes('relation "resume_builder_documents" does not exist') ||
      item.message.includes('relation "resume_builder_versions" does not exist') ||
      pgCode === "42P01"
    );
  });
}

function mapDocumentSummary(
  row: typeof resumeBuilderDocuments.$inferSelect
) {
  return resumeBuilderDocumentSummarySchema.parse({
    id: row.id,
    ownerKey: row.ownerKey,
    title: row.title,
    targetRole: row.targetRole,
    status: row.status,
    templateId: row.templateId,
    atsScore: row.atsScore,
    activeVersionId: row.activeVersionId,
    lastAtsCheckId: row.lastAtsCheckId,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  });
}

function mapVersion(row: typeof resumeBuilderVersions.$inferSelect) {
  return resumeBuilderVersionRecordSchema.parse({
    id: row.id,
    documentId: row.documentId,
    ownerKey: row.ownerKey,
    versionName: row.versionName,
    data: resumeBuilderDataSchema.parse(row.data),
    source: row.source,
    vacancyId: row.vacancyId,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  });
}

export async function listResumeBuilderDocuments(ownerKey?: string) {
  const db = getDb();
  const resolvedOwnerKey = await resolveOwnerKey(ownerKey);

  try {
    const rows = await db
      .select()
      .from(resumeBuilderDocuments)
      .where(eq(resumeBuilderDocuments.ownerKey, resolvedOwnerKey))
      .orderBy(desc(resumeBuilderDocuments.updatedAt))
      .limit(20);

    return rows.map((row) => mapDocumentSummary(row));
  } catch (error) {
    if (isMissingResumeBuilderTablesError(error)) {
      return listFallbackResumeBuilderDocuments(resolvedOwnerKey);
    }

    throw error;
  }
}

export async function getResumeBuilderDocumentById(
  id: string,
  ownerKey?: string
) {
  const db = getDb();
  const resolvedOwnerKey = await resolveOwnerKey(ownerKey);

  try {
    const [documentRow] = await db
      .select()
      .from(resumeBuilderDocuments)
      .where(
        and(
          eq(resumeBuilderDocuments.id, id),
          eq(resumeBuilderDocuments.ownerKey, resolvedOwnerKey)
        )
      )
      .limit(1);

    if (!documentRow) {
      return null;
    }

    const [versionRow] = documentRow.activeVersionId
      ? await db
          .select()
          .from(resumeBuilderVersions)
          .where(
            and(
              eq(resumeBuilderVersions.id, documentRow.activeVersionId),
              eq(resumeBuilderVersions.ownerKey, resolvedOwnerKey)
            )
          )
          .limit(1)
      : [];

    return resumeBuilderDocumentRecordSchema.parse({
      document: mapDocumentSummary(documentRow),
      activeVersion: versionRow ? mapVersion(versionRow) : null,
    });
  } catch (error) {
    if (isMissingResumeBuilderTablesError(error)) {
      return getFallbackResumeBuilderDocumentById(id, resolvedOwnerKey);
    }

    throw error;
  }
}

export async function createResumeBuilderDraft(input?: {
  ownerKey?: string;
  title?: string;
  targetRole?: string | null;
  templateId?: ResumeBuilderTemplateId;
  data?: ResumeBuilderData;
  versionName?: string;
  source?: ResumeBuilderVersionSource;
}) {
  const db = getDb();
  const resolvedOwnerKey = await resolveOwnerKey(input?.ownerKey);
  const data = resumeBuilderDataSchema.parse(input?.data ?? emptyResumeBuilderData);

  try {
    return await db.transaction(async (tx) => {
      const [documentRow] = await tx
        .insert(resumeBuilderDocuments)
        .values({
          ownerKey: resolvedOwnerKey,
          title: input?.title?.trim() || "My Resume",
          targetRole: input?.targetRole?.trim() || data.personalInfo.jobTitle || null,
          status: "draft",
          templateId: input?.templateId ?? DEFAULT_TEMPLATE_ID,
          atsScore: null,
          lastAtsCheckId: null,
          activeVersionId: null,
        })
        .returning();

      const [versionRow] = await tx
        .insert(resumeBuilderVersions)
        .values({
          documentId: documentRow.id,
          ownerKey: resolvedOwnerKey,
          versionName: input?.versionName?.trim() || "Initial draft",
          data,
          source: input?.source ?? "manual",
          vacancyId: null,
        })
        .returning();

      const [updatedDocumentRow] = await tx
        .update(resumeBuilderDocuments)
        .set({
          activeVersionId: versionRow.id,
          updatedAt: new Date(),
        })
        .where(eq(resumeBuilderDocuments.id, documentRow.id))
        .returning();

      return resumeBuilderDocumentRecordSchema.parse({
        document: mapDocumentSummary(updatedDocumentRow),
        activeVersion: mapVersion(versionRow),
      });
    });
  } catch (error) {
    if (isMissingResumeBuilderTablesError(error)) {
      return createFallbackResumeBuilderDraft({
        ...input,
        ownerKey: resolvedOwnerKey,
      });
    }

    throw error;
  }
}

export async function getOrCreateLatestResumeBuilderDraft(
  ownerKey?: string
) {
  const db = getDb();
  const resolvedOwnerKey = await resolveOwnerKey(ownerKey);

  try {
    const [documentRow] = await db
      .select()
      .from(resumeBuilderDocuments)
      .where(
        and(
          eq(resumeBuilderDocuments.ownerKey, resolvedOwnerKey),
          eq(resumeBuilderDocuments.status, "draft")
        )
      )
      .orderBy(desc(resumeBuilderDocuments.updatedAt))
      .limit(1);

    if (!documentRow) {
      return createResumeBuilderDraft({ ownerKey: resolvedOwnerKey });
    }

    const [versionRow] = documentRow.activeVersionId
      ? await db
          .select()
          .from(resumeBuilderVersions)
          .where(eq(resumeBuilderVersions.id, documentRow.activeVersionId))
          .limit(1)
      : [];

    return resumeBuilderDocumentRecordSchema.parse({
      document: mapDocumentSummary(documentRow),
      activeVersion: versionRow ? mapVersion(versionRow) : null,
    });
  } catch (error) {
    if (isMissingResumeBuilderTablesError(error)) {
      return getOrCreateFallbackResumeBuilderDraft(resolvedOwnerKey);
    }

    throw error;
  }
}

export async function saveResumeBuilderDraft(input: {
  documentId: string;
  data: ResumeBuilderData;
  ownerKey?: string;
  versionName?: string;
  source?: ResumeBuilderVersionSource;
  title?: string;
  targetRole?: string | null;
  templateId?: ResumeBuilderTemplateId;
}) {
  const db = getDb();
  const resolvedOwnerKey = await resolveOwnerKey(input.ownerKey);
  const data = resumeBuilderDataSchema.parse(input.data);

  try {
    return await db.transaction(async (tx) => {
      const [documentRow] = await tx
        .select()
        .from(resumeBuilderDocuments)
        .where(
          and(
            eq(resumeBuilderDocuments.id, input.documentId),
            eq(resumeBuilderDocuments.ownerKey, resolvedOwnerKey)
          )
        )
        .limit(1);

      if (!documentRow) {
        throw new Error("Resume builder document not found.");
      }

      const [versionRow] = await tx
        .insert(resumeBuilderVersions)
        .values({
          documentId: input.documentId,
          ownerKey: resolvedOwnerKey,
          versionName: input.versionName?.trim() || "Draft save",
          data,
          source: input.source ?? "manual",
          vacancyId: null,
        })
        .returning();

      const [updatedDocumentRow] = await tx
        .update(resumeBuilderDocuments)
        .set({
          title: input.title?.trim() || documentRow.title,
          targetRole:
            input.targetRole?.trim() ||
            data.personalInfo.jobTitle ||
            documentRow.targetRole,
          templateId: input.templateId ?? documentRow.templateId,
          activeVersionId: versionRow.id,
          updatedAt: new Date(),
        })
        .where(eq(resumeBuilderDocuments.id, input.documentId))
        .returning();

      return resumeBuilderDocumentRecordSchema.parse({
        document: mapDocumentSummary(updatedDocumentRow),
        activeVersion: mapVersion(versionRow),
      });
    });
  } catch (error) {
    if (isMissingResumeBuilderTablesError(error)) {
      return saveFallbackResumeBuilderDraft({
        ...input,
        ownerKey: resolvedOwnerKey,
      });
    }

    throw error;
  }
}

export async function deleteResumeBuilderDocument(
  documentId: string,
  ownerKey?: string
) {
  const db = getDb();
  const resolvedOwnerKey = await resolveOwnerKey(ownerKey);

  try {
    const [deleted] = await db
      .delete(resumeBuilderDocuments)
      .where(
        and(
          eq(resumeBuilderDocuments.id, documentId),
          eq(resumeBuilderDocuments.ownerKey, resolvedOwnerKey)
        )
      )
      .returning();

    return deleted ? mapDocumentSummary(deleted) : null;
  } catch (error) {
    if (isMissingResumeBuilderTablesError(error)) {
      return deleteFallbackResumeBuilderDocument(documentId, resolvedOwnerKey);
    }

    throw error;
  }
}

export async function duplicateResumeBuilderDocument(
  documentId: string,
  ownerKey?: string
) {
  const resolvedOwnerKey = await resolveOwnerKey(ownerKey);

  try {
    const source = await getResumeBuilderDocumentById(documentId, resolvedOwnerKey);

    if (!source) {
      throw new Error("Resume builder document not found.");
    }

    return createResumeBuilderDraft({
      ownerKey: resolvedOwnerKey,
      title: `${source.document.title} Copy`,
      targetRole: source.document.targetRole,
      templateId: source.document.templateId as ResumeBuilderTemplateId,
      data: source.activeVersion?.data ?? emptyResumeBuilderData,
      versionName: "Duplicated draft",
      source: "manual",
    });
  } catch (error) {
    if (isMissingResumeBuilderTablesError(error)) {
      return duplicateFallbackResumeBuilderDocument(documentId, resolvedOwnerKey);
    }

    throw error;
  }
}

export async function setActiveResumeBuilderDocument(
  documentId: string,
  ownerKey?: string
) {
  const db = getDb();
  const resolvedOwnerKey = await resolveOwnerKey(ownerKey);

  try {
    return await db.transaction(async (tx) => {
      const [documentRow] = await tx
        .select()
        .from(resumeBuilderDocuments)
        .where(
          and(
            eq(resumeBuilderDocuments.id, documentId),
            eq(resumeBuilderDocuments.ownerKey, resolvedOwnerKey)
          )
        )
        .limit(1);

      if (!documentRow) {
        throw new Error("Resume builder document not found.");
      }

      await tx
        .update(resumeBuilderDocuments)
        .set({
          status: "draft",
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(resumeBuilderDocuments.ownerKey, resolvedOwnerKey),
            eq(resumeBuilderDocuments.status, "active")
          )
        );

      const [updatedRow] = await tx
        .update(resumeBuilderDocuments)
        .set({
          status: "active",
          updatedAt: new Date(),
        })
        .where(eq(resumeBuilderDocuments.id, documentId))
        .returning();

      const [versionRow] = updatedRow.activeVersionId
        ? await tx
            .select()
            .from(resumeBuilderVersions)
            .where(eq(resumeBuilderVersions.id, updatedRow.activeVersionId))
            .limit(1)
        : [];

      return resumeBuilderDocumentRecordSchema.parse({
        document: mapDocumentSummary(updatedRow),
        activeVersion: versionRow ? mapVersion(versionRow) : null,
      });
    });
  } catch (error) {
    if (isMissingResumeBuilderTablesError(error)) {
      return setActiveFallbackResumeBuilderDocument(documentId, resolvedOwnerKey);
    }

    throw error;
  }
}
