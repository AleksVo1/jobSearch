import crypto from "node:crypto";

import {
  resumeBuilderDataSchema,
  resumeBuilderDocumentRecordSchema,
  resumeBuilderDocumentSummarySchema,
  resumeBuilderExportRecordSchema,
  resumeBuilderImportRecordSchema,
  resumeBuilderVersionRecordSchema,
} from "@/features/resume-builder/schemas";
import {
  emptyResumeBuilderData,
  type ResumeBuilderData,
  type ResumeBuilderTemplateId,
  type ResumeBuilderVersionSource,
} from "@/features/resume-builder/types";

const DEFAULT_OWNER_KEY = "default";
const DEFAULT_TEMPLATE_ID = "ats-classic";

const documents = new Map<string, ReturnType<typeof resumeBuilderDocumentSummarySchema.parse>>();
const versions = new Map<string, ReturnType<typeof resumeBuilderVersionRecordSchema.parse>>();
const imports = new Map<string, ReturnType<typeof resumeBuilderImportRecordSchema.parse>>();
const exports = new Map<string, ReturnType<typeof resumeBuilderExportRecordSchema.parse>>();

function nowIso() {
  return new Date().toISOString();
}

function createDocumentRecord(input?: {
  ownerKey?: string;
  title?: string;
  targetRole?: string | null;
  templateId?: ResumeBuilderTemplateId;
  data?: ResumeBuilderData;
  versionName?: string;
  source?: ResumeBuilderVersionSource;
}) {
  const ownerKey = input?.ownerKey ?? DEFAULT_OWNER_KEY;
  const data = resumeBuilderDataSchema.parse(input?.data ?? emptyResumeBuilderData);
  const createdAt = nowIso();
  const documentId = crypto.randomUUID();
  const versionId = crypto.randomUUID();
  const targetRole =
    input?.targetRole?.trim() || data.personalInfo.jobTitle.trim() || "Manual QA Engineer";

  const version = resumeBuilderVersionRecordSchema.parse({
    id: versionId,
    documentId,
    ownerKey,
    versionName: input?.versionName?.trim() || "Initial draft",
    data,
    source: input?.source ?? "manual",
    vacancyId: null,
    createdAt,
    updatedAt: createdAt,
  });

  const document = resumeBuilderDocumentSummarySchema.parse({
    id: documentId,
    ownerKey,
    title: input?.title?.trim() || "My Resume",
    targetRole,
    status: "draft",
    templateId: input?.templateId ?? DEFAULT_TEMPLATE_ID,
    atsScore: null,
    activeVersionId: versionId,
    lastAtsCheckId: null,
    createdAt,
    updatedAt: createdAt,
  });

  documents.set(documentId, document);
  versions.set(versionId, version);

  return resumeBuilderDocumentRecordSchema.parse({
    document,
    activeVersion: version,
  });
}

function getDocumentRecord(documentId: string) {
  const document = documents.get(documentId);

  if (!document) {
    return null;
  }

  const activeVersion = document.activeVersionId
    ? versions.get(document.activeVersionId) ?? null
    : null;

  return resumeBuilderDocumentRecordSchema.parse({
    document,
    activeVersion,
  });
}

export function listFallbackResumeBuilderDocuments(ownerKey = DEFAULT_OWNER_KEY) {
  return Array.from(documents.values())
    .filter((document) => document.ownerKey === ownerKey)
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
    .map((document) => resumeBuilderDocumentSummarySchema.parse(document));
}

export function getFallbackResumeBuilderDocumentById(
  documentId: string,
  ownerKey = DEFAULT_OWNER_KEY
) {
  const record = getDocumentRecord(documentId);
  return record?.document.ownerKey === ownerKey ? record : null;
}

export function createFallbackResumeBuilderDraft(input?: {
  ownerKey?: string;
  title?: string;
  targetRole?: string | null;
  templateId?: ResumeBuilderTemplateId;
  data?: ResumeBuilderData;
  versionName?: string;
  source?: ResumeBuilderVersionSource;
}) {
  return createDocumentRecord(input);
}

export function getOrCreateFallbackResumeBuilderDraft(ownerKey = DEFAULT_OWNER_KEY) {
  const latest = listFallbackResumeBuilderDocuments(ownerKey).find(
    (document) => document.status === "draft"
  );

  const active = latest
    ? null
    : listFallbackResumeBuilderDocuments(ownerKey).find(
        (document) => document.status === "active"
      );

  return latest || active
    ? getDocumentRecord((latest ?? active)!.id)
    : createDocumentRecord({ ownerKey });
}

export function saveFallbackResumeBuilderDraft(input: {
  documentId: string;
  data: ResumeBuilderData;
  ownerKey?: string;
  versionName?: string;
  source?: ResumeBuilderVersionSource;
  title?: string;
  targetRole?: string | null;
  templateId?: ResumeBuilderTemplateId;
}) {
  const existing = documents.get(input.documentId);
  const ownerKey = input.ownerKey ?? DEFAULT_OWNER_KEY;

  if (!existing || existing.ownerKey !== ownerKey) {
    throw new Error("Resume builder document not found.");
  }

  const updatedAt = nowIso();
  const data = resumeBuilderDataSchema.parse(input.data);
  const version = resumeBuilderVersionRecordSchema.parse({
    id: crypto.randomUUID(),
    documentId: input.documentId,
    ownerKey,
    versionName: input.versionName?.trim() || "Draft save",
    data,
    source: input.source ?? "manual",
    vacancyId: null,
    createdAt: updatedAt,
    updatedAt,
  });
  const document = resumeBuilderDocumentSummarySchema.parse({
    ...existing,
    title: input.title?.trim() || existing.title,
    targetRole:
      input.targetRole?.trim() || data.personalInfo.jobTitle.trim() || existing.targetRole,
    templateId: input.templateId ?? existing.templateId,
    activeVersionId: version.id,
    updatedAt,
  });

  versions.set(version.id, version);
  documents.set(document.id, document);

  return resumeBuilderDocumentRecordSchema.parse({
    document,
    activeVersion: version,
  });
}

export function deleteFallbackResumeBuilderDocument(
  documentId: string,
  ownerKey = DEFAULT_OWNER_KEY
) {
  const existing = documents.get(documentId);

  if (!existing || existing.ownerKey !== ownerKey) {
    return null;
  }

  documents.delete(documentId);

  for (const [versionId, version] of versions.entries()) {
    if (version.documentId === documentId && version.ownerKey === ownerKey) {
      versions.delete(versionId);
    }
  }

  return resumeBuilderDocumentSummarySchema.parse(existing);
}

export function duplicateFallbackResumeBuilderDocument(
  documentId: string,
  ownerKey = DEFAULT_OWNER_KEY
) {
  const source = getDocumentRecord(documentId);

  if (!source || source.document.ownerKey !== ownerKey) {
    throw new Error("Resume builder document not found.");
  }

  return createDocumentRecord({
    ownerKey,
    title: `${source.document.title} Copy`,
    targetRole: source.document.targetRole,
    data: source.activeVersion?.data ?? emptyResumeBuilderData,
    versionName: "Duplicated draft",
    source: "manual",
  });
}

export function setActiveFallbackResumeBuilderDocument(
  documentId: string,
  ownerKey = DEFAULT_OWNER_KEY
) {
  const target = documents.get(documentId);

  if (!target || target.ownerKey !== ownerKey) {
    throw new Error("Resume builder document not found.");
  }

  for (const [id, document] of documents.entries()) {
    if (document.ownerKey !== ownerKey) {
      continue;
    }

    documents.set(
      id,
      resumeBuilderDocumentSummarySchema.parse({
        ...document,
        status: id === documentId ? "active" : document.status === "active" ? "draft" : document.status,
        updatedAt: nowIso(),
      })
    );
  }

  return getDocumentRecord(documentId);
}

export function createFallbackResumeBuilderImport(input: {
  ownerKey?: string;
  documentId: string;
  fileName: string;
  fileUrl: string;
  fileSizeBytes: number;
  extractedText: string;
  parsedJson: ResumeBuilderData | null;
}) {
  const createdAt = nowIso();
  const record = resumeBuilderImportRecordSchema.parse({
    id: crypto.randomUUID(),
    ownerKey: input.ownerKey ?? DEFAULT_OWNER_KEY,
    documentId: input.documentId,
    fileName: input.fileName,
    fileUrl: input.fileUrl,
    fileSizeBytes: input.fileSizeBytes,
    extractedText: input.extractedText,
    parsedJson: input.parsedJson ? resumeBuilderDataSchema.parse(input.parsedJson) : null,
    status: input.parsedJson ? "parsed" : "text_extracted",
    errorMessage: null,
    createdAt,
    updatedAt: createdAt,
  });

  imports.set(record.id, record);

  return record;
}

export function getFallbackResumeBuilderImport(
  importId: string,
  ownerKey = DEFAULT_OWNER_KEY
) {
  const record = imports.get(importId);
  return record?.ownerKey === ownerKey ? resumeBuilderImportRecordSchema.parse(record) : null;
}

export function updateFallbackResumeBuilderImport(input: {
  importId: string;
  ownerKey?: string;
  status: "text_extracted" | "parsed" | "failed" | "applied";
  parsedJson?: ResumeBuilderData | null;
  errorMessage?: string | null;
}) {
  const existing = imports.get(input.importId);

  if (!existing || existing.ownerKey !== (input.ownerKey ?? DEFAULT_OWNER_KEY)) {
    return null;
  }

  // A late parser response must not reset a confirmed import.
  if (existing.status === "applied" || existing.status === "parsed") {
    return existing;
  }

  const updated = resumeBuilderImportRecordSchema.parse({
    ...existing,
    status: input.status,
    parsedJson:
      input.parsedJson === undefined ? existing.parsedJson : input.parsedJson,
    errorMessage:
      input.errorMessage === undefined ? existing.errorMessage : input.errorMessage,
    updatedAt: nowIso(),
  });

  imports.set(input.importId, updated);

  return updated;
}

export function markFallbackResumeBuilderImportApplied(
  importId: string,
  ownerKey = DEFAULT_OWNER_KEY
) {
  const existing = imports.get(importId);

  if (!existing || existing.ownerKey !== ownerKey) {
    return null;
  }

  const updated = resumeBuilderImportRecordSchema.parse({
    ...existing,
    status: "applied",
    updatedAt: nowIso(),
  });

  imports.set(importId, updated);

  return updated;
}

export function getFallbackResumeBuilderExport(input: {
  ownerKey?: string;
  versionId: string;
  inputHash: string;
}) {
  const ownerKey = input.ownerKey ?? DEFAULT_OWNER_KEY;

  for (const record of exports.values()) {
    if (
      record.ownerKey === ownerKey &&
      record.versionId === input.versionId &&
      record.inputHash === input.inputHash
    ) {
      return resumeBuilderExportRecordSchema.parse(record);
    }
  }

  return null;
}

export function createFallbackResumeBuilderExport(input: {
  ownerKey?: string;
  documentId: string;
  versionId: string;
  fileUrl: string;
  fileName: string;
  fileSizeBytes: number;
  atsScore: number | null;
  inputHash: string;
}) {
  const createdAt = nowIso();
  const record = resumeBuilderExportRecordSchema.parse({
    id: crypto.randomUUID(),
    ownerKey: input.ownerKey ?? DEFAULT_OWNER_KEY,
    documentId: input.documentId,
    versionId: input.versionId,
    fileUrl: input.fileUrl,
    fileName: input.fileName,
    fileSizeBytes: input.fileSizeBytes,
    format: "pdf",
    atsScore: input.atsScore,
    inputHash: input.inputHash,
    createdAt,
  });

  exports.set(record.id, record);

  return record;
}
