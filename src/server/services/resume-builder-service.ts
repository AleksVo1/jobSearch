import { and, desc, eq } from "drizzle-orm";
import { cache } from "react";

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
import { resolveOwnerKey } from "@/lib/auth/identity";
import {
  resumeBuilderDocuments,
  resumeBuilderVersions,
} from "@/lib/db/schema";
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
import { getErrorChain } from "@/lib/db/errors";

const DEFAULT_TEMPLATE_ID = "ats-classic";
type BuilderTransaction = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];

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
  ownerKey = await resolveOwnerKey(ownerKey);
  const db = getDb();

  try {
    const rows = await db
      .select()
      .from(resumeBuilderDocuments)
      .where(eq(resumeBuilderDocuments.ownerKey, ownerKey))
      .orderBy(desc(resumeBuilderDocuments.updatedAt))
      .limit(20);

    return rows.map((row) => mapDocumentSummary(row));
  } catch (error) {
    if (isMissingResumeBuilderTablesError(error)) {
      return listFallbackResumeBuilderDocuments(ownerKey);
    }

    throw error;
  }
}

export const getActiveResumeBuilderSummary = cache(async (requestedOwnerKey?: string) => {
  const ownerKey = await resolveOwnerKey(requestedOwnerKey);
  try {
    const [row] = await getDb().select().from(resumeBuilderDocuments)
      .where(and(eq(resumeBuilderDocuments.ownerKey, ownerKey), eq(resumeBuilderDocuments.status, "active")))
      .orderBy(desc(resumeBuilderDocuments.updatedAt)).limit(1);
    if (row) return mapDocumentSummary(row);
    const fallback = await listFallbackResumeBuilderDocuments(ownerKey);
    return fallback.find((document) => document.status === "active") ?? null;
  } catch (error) {
    if (isMissingResumeBuilderTablesError(error)) {
      const fallback = await listFallbackResumeBuilderDocuments(ownerKey);
      return fallback.find((document) => document.status === "active") ?? null;
    }
    throw error;
  }
});

export async function getResumeBuilderDocumentById(
  id: string,
  ownerKey?: string,
  transaction?: BuilderTransaction
) {
  ownerKey = await resolveOwnerKey(ownerKey);
  const db = transaction ?? getDb();

  try {
    const [documentRow] = await db
      .select()
      .from(resumeBuilderDocuments)
      .where(
        and(
          eq(resumeBuilderDocuments.id, id),
          eq(resumeBuilderDocuments.ownerKey, ownerKey)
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
              eq(resumeBuilderVersions.documentId, id),
              eq(resumeBuilderVersions.ownerKey, ownerKey)
            )
          )
          .limit(1)
      : [];

    return resumeBuilderDocumentRecordSchema.parse({
      document: mapDocumentSummary(documentRow),
      activeVersion: versionRow ? mapVersion(versionRow) : null,
    });
  } catch (error) {
    if (!transaction && isMissingResumeBuilderTablesError(error)) {
      return getFallbackResumeBuilderDocumentById(id, ownerKey);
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
  const ownerKey = await resolveOwnerKey(input?.ownerKey);
  const data = resumeBuilderDataSchema.parse(input?.data ?? emptyResumeBuilderData);

  try {
    return await db.transaction(async (tx) => {
      const [documentRow] = await tx
        .insert(resumeBuilderDocuments)
        .values({
          ownerKey,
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
          ownerKey,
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
      return createFallbackResumeBuilderDraft({ ...input, ownerKey });
    }

    throw error;
  }
}

export async function getOrCreateLatestResumeBuilderDraft(
  ownerKey?: string
) {
  ownerKey = await resolveOwnerKey(ownerKey);
  const db = getDb();

  try {
    const [documentRow] = await db
      .select()
      .from(resumeBuilderDocuments)
      .where(
        and(
          eq(resumeBuilderDocuments.ownerKey, ownerKey),
          eq(resumeBuilderDocuments.status, "draft")
        )
      )
      .orderBy(desc(resumeBuilderDocuments.updatedAt))
      .limit(1);

    const activeDocumentRow = documentRow
      ? null
      : (
          await db
            .select()
            .from(resumeBuilderDocuments)
            .where(
              and(
                eq(resumeBuilderDocuments.ownerKey, ownerKey),
                eq(resumeBuilderDocuments.status, "active")
              )
            )
            .orderBy(desc(resumeBuilderDocuments.updatedAt))
            .limit(1)
        )[0];
    const selectedDocumentRow = documentRow ?? activeDocumentRow;

    if (!selectedDocumentRow) {
      return createResumeBuilderDraft({ ownerKey });
    }

    const [versionRow] = selectedDocumentRow.activeVersionId
      ? await db
          .select()
          .from(resumeBuilderVersions)
          .where(eq(resumeBuilderVersions.id, selectedDocumentRow.activeVersionId))
          .limit(1)
      : [];

    return resumeBuilderDocumentRecordSchema.parse({
      document: mapDocumentSummary(selectedDocumentRow),
      activeVersion: versionRow ? mapVersion(versionRow) : null,
    });
  } catch (error) {
    if (isMissingResumeBuilderTablesError(error)) {
      return getOrCreateFallbackResumeBuilderDraft(ownerKey);
    }

    throw error;
  }
}

export const getActiveResumeBuilderDocument = cache(async (requestedOwnerKey?: string) => {
  const ownerKey = await resolveOwnerKey(requestedOwnerKey);
  const db = getDb();
  try {
    const [documentRow] = await db.select().from(resumeBuilderDocuments).where(and(eq(resumeBuilderDocuments.ownerKey, ownerKey), eq(resumeBuilderDocuments.status, "active"))).orderBy(desc(resumeBuilderDocuments.updatedAt)).limit(1);
    if (!documentRow) return null;
    const [versionRow] = documentRow.activeVersionId
      ? await db.select().from(resumeBuilderVersions).where(and(eq(resumeBuilderVersions.id, documentRow.activeVersionId), eq(resumeBuilderVersions.ownerKey, ownerKey))).limit(1)
      : [];
    return resumeBuilderDocumentRecordSchema.parse({ document: mapDocumentSummary(documentRow), activeVersion: versionRow ? mapVersion(versionRow) : null });
  } catch (error) {
    if (isMissingResumeBuilderTablesError(error)) {
      const fallbackDocuments = await listFallbackResumeBuilderDocuments(ownerKey);
      const activeDocument = fallbackDocuments.find((document) => document.status === "active");
      return activeDocument ? getFallbackResumeBuilderDocumentById(activeDocument.id, ownerKey) : null;
    }
    throw error;
  }
});

export async function saveResumeBuilderDraft(input: {
  documentId: string;
  data: ResumeBuilderData;
  ownerKey?: string;
  versionName?: string;
  source?: ResumeBuilderVersionSource;
  title?: string;
  targetRole?: string | null;
  templateId?: ResumeBuilderTemplateId;
}, transaction?: BuilderTransaction) {
  const db = transaction ?? getDb();
  const ownerKey = await resolveOwnerKey(input.ownerKey);
  const data = resumeBuilderDataSchema.parse(input.data);

  try {
    const save = async (tx: BuilderTransaction) => {
      const [documentRow] = await tx
        .select()
        .from(resumeBuilderDocuments)
        .where(
          and(
            eq(resumeBuilderDocuments.id, input.documentId),
            eq(resumeBuilderDocuments.ownerKey, ownerKey)
          )
        )
        .limit(1);

      if (!documentRow) {
        throw new Error("Resume builder document not found.");
      }

      const versionName = input.versionName?.trim() || "Draft save";
      const source = input.source ?? "manual";
      const now = new Date();
      let versionRow: typeof resumeBuilderVersions.$inferSelect | undefined;

      if (
        source === "manual" &&
        versionName === "Draft save" &&
        documentRow.activeVersionId
      ) {
        const [existingVersion] = await tx
          .select()
          .from(resumeBuilderVersions)
          .where(
            and(
              eq(resumeBuilderVersions.id, documentRow.activeVersionId),
              eq(resumeBuilderVersions.ownerKey, ownerKey)
            )
          )
          .limit(1);

        if (
          existingVersion &&
          existingVersion.source === "manual" &&
          existingVersion.versionName === "Draft save" &&
          now.getTime() - existingVersion.createdAt.getTime() < 5 * 60 * 1000
        ) {
          [versionRow] = await tx
            .update(resumeBuilderVersions)
            .set({ data })
            .where(eq(resumeBuilderVersions.id, existingVersion.id))
            .returning();
        }
      }

      if (!versionRow) {
        [versionRow] = await tx
          .insert(resumeBuilderVersions)
          .values({
            documentId: input.documentId,
            ownerKey,
            versionName,
            data,
            source,
            vacancyId: null,
          })
          .returning();
      }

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
          updatedAt: now,
        })
        .where(and(
          eq(resumeBuilderDocuments.id, input.documentId),
          eq(resumeBuilderDocuments.ownerKey, ownerKey)
        ))
        .returning();

      return resumeBuilderDocumentRecordSchema.parse({
        document: mapDocumentSummary(updatedDocumentRow),
        activeVersion: mapVersion(versionRow),
      });
    };
    return await (transaction ? save(transaction) : db.transaction(save));
  } catch (error) {
    // An import must either commit everything on its connection or fail.
    if (!transaction && isMissingResumeBuilderTablesError(error)) {
      return saveFallbackResumeBuilderDraft({ ...input, ownerKey });
    }

    throw error;
  }
}

export async function deleteResumeBuilderDocument(
  documentId: string,
  ownerKey?: string
) {
  ownerKey = await resolveOwnerKey(ownerKey);
  const db = getDb();

  try {
    const [deleted] = await db
      .delete(resumeBuilderDocuments)
      .where(
        and(
          eq(resumeBuilderDocuments.id, documentId),
          eq(resumeBuilderDocuments.ownerKey, ownerKey)
        )
      )
      .returning();

    return deleted ? mapDocumentSummary(deleted) : null;
  } catch (error) {
    if (isMissingResumeBuilderTablesError(error)) {
      return deleteFallbackResumeBuilderDocument(documentId, ownerKey);
    }

    throw error;
  }
}

export async function duplicateResumeBuilderDocument(
  documentId: string,
  ownerKey?: string
) {
  ownerKey = await resolveOwnerKey(ownerKey);
  try {
    const source = await getResumeBuilderDocumentById(documentId, ownerKey);

    if (!source) {
      throw new Error("Resume builder document not found.");
    }

    return createResumeBuilderDraft({
      ownerKey,
      title: `${source.document.title} Copy`,
      targetRole: source.document.targetRole,
      templateId: source.document.templateId as ResumeBuilderTemplateId,
      data: source.activeVersion?.data ?? emptyResumeBuilderData,
      versionName: "Duplicated draft",
      source: "manual",
    });
  } catch (error) {
    if (isMissingResumeBuilderTablesError(error)) {
      return duplicateFallbackResumeBuilderDocument(documentId, ownerKey);
    }

    throw error;
  }
}

export async function setActiveResumeBuilderDocument(
  documentId: string,
  ownerKey?: string
) {
  ownerKey = await resolveOwnerKey(ownerKey);
  const db = getDb();

  try {
    return await db.transaction(async (tx) => {
      const [documentRow] = await tx
        .select()
        .from(resumeBuilderDocuments)
        .where(
          and(
            eq(resumeBuilderDocuments.id, documentId),
            eq(resumeBuilderDocuments.ownerKey, ownerKey)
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
            eq(resumeBuilderDocuments.ownerKey, ownerKey),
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
      return setActiveFallbackResumeBuilderDocument(documentId, ownerKey);
    }

    throw error;
  }
}
