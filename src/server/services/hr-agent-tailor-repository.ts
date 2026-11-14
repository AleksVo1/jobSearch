import { createHash } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { applyHrTailorItems, HR_TAILOR_VERSION, type StoredHrTailorPreview } from "@/features/hr-agent/tailoring";
import { resumeBuilderDataSchema } from "@/features/resume-builder/schemas";
import { getDb } from "@/lib/db";
import { resolveOwnerKey } from "@/lib/auth/identity";
import { hrResumeTailorPreviews, resumeBuilderDocuments, resumeBuilderVersions } from "@/lib/db/schema";

let schemaReady: Promise<void> | undefined;
async function ensureSchema() {
  if (!schemaReady) schemaReady = (async () => {
    await getDb().execute(sql`CREATE TABLE IF NOT EXISTS "hr_resume_tailor_previews" (
      "id" uuid PRIMARY KEY NOT NULL,
      "owner_key" text DEFAULT 'default' NOT NULL,
      "input_hash" text NOT NULL,
      "source_document_id" uuid REFERENCES "resume_builder_documents"("id") ON DELETE set null,
      "preview" jsonb NOT NULL,
      "saved_document_id" uuid REFERENCES "resume_builder_documents"("id") ON DELETE set null,
      "saved_version_id" uuid REFERENCES "resume_builder_versions"("id") ON DELETE set null,
      "applied_item_ids" jsonb,
      "expires_at" timestamp with time zone NOT NULL,
      "created_at" timestamp with time zone DEFAULT now() NOT NULL
    )`);
    await getDb().execute(sql`CREATE INDEX IF NOT EXISTS "hr_resume_tailor_previews_owner_hash_idx" ON "hr_resume_tailor_previews" ("owner_key", "input_hash", "expires_at")`);
  })().catch(error => { schemaReady = undefined; throw error; });
  await schemaReady;
}
function validStored(value: unknown): value is StoredHrTailorPreview {
  if (!value || typeof value !== "object" || !("preview" in value)) return false;
  const stored = value as StoredHrTailorPreview;
  return !!stored.preview && typeof stored.preview.id === "string" && typeof stored.preview.inputHash === "string" && Array.isArray(stored.preview.items) && Array.isArray(stored.caseSnapshots);
}
export async function storeHrTailorPreview(stored: StoredHrTailorPreview): Promise<void> {
  if (!validStored(stored) || stored.preview.version !== HR_TAILOR_VERSION || !z.string().uuid().safeParse(stored.preview.id).success || !/^[a-f0-9]{64}$/.test(stored.preview.inputHash) || !Number.isFinite(Date.parse(stored.preview.expiresAt)) || Date.parse(stored.preview.expiresAt) <= Date.now()) throw new Error("HR_TAILOR_INVALID_ITEMS");
  await ensureSchema();
  const ownerKey = await resolveOwnerKey();
  await getDb().insert(hrResumeTailorPreviews).values({ id: stored.preview.id, ownerKey, inputHash: stored.preview.inputHash, sourceDocumentId: stored.base?.documentId ?? null, preview: stored, expiresAt: new Date(stored.preview.expiresAt) });
}
export async function getHrTailorPreviewByHash(inputHash: string): Promise<StoredHrTailorPreview | null> {
  if (!/^[a-f0-9]{64}$/.test(inputHash)) return null;
  await ensureSchema();
  const ownerKey = await resolveOwnerKey();
  const rows = await getDb().execute(sql`SELECT "preview" FROM "hr_resume_tailor_previews" WHERE "owner_key" = ${ownerKey} AND "input_hash" = ${inputHash} AND "expires_at" > now() ORDER BY "created_at" DESC LIMIT 5`);
  for (const row of rows) {
    const stored = (row as { preview: unknown }).preview;
    if (validStored(stored) && stored.preview.inputHash === inputHash && stored.preview.version === HR_TAILOR_VERSION && Date.parse(stored.preview.expiresAt) > Date.now()) return stored;
  }
  return null;
}

export async function applyStoredHrTailorPreview(previewId: string, itemIds: string[]): Promise<{ documentId: string; versionId: string; replayed: boolean }> {
  if (!z.string().uuid().safeParse(previewId).success || !itemIds.length || itemIds.length > 4 || new Set(itemIds).size !== itemIds.length || itemIds.some(id => !/^(?:summary|bullet_\d+)$/.test(id))) throw new Error("HR_TAILOR_INVALID_ITEMS");
  await ensureSchema();
  const ownerKey = await resolveOwnerKey();
  const ids = [...itemIds].sort();
  return getDb().transaction(async tx => {
    const rows = await tx.execute(sql`SELECT "preview", "saved_document_id" AS "savedDocumentId", "saved_version_id" AS "savedVersionId", "applied_item_ids" AS "appliedItemIds", "expires_at" AS "expiresAt" FROM "hr_resume_tailor_previews" WHERE "id" = ${previewId} AND "owner_key" = ${ownerKey} FOR UPDATE`);
    const row = rows[0] as { preview: unknown; savedDocumentId: string | null; savedVersionId: string | null; appliedItemIds: string[] | null; expiresAt: Date | string } | undefined;
    if (!row || !validStored(row.preview)) throw new Error("HR_TAILOR_NOT_FOUND");
    const stored = row.preview;
    if (stored.preview.id !== previewId || itemIds.some(id => !stored.preview.items.some(item => item.id === id))) throw new Error("HR_TAILOR_INVALID_ITEMS");
    if (row.appliedItemIds !== null) {
      if (!row.savedDocumentId || !row.savedVersionId || JSON.stringify([...row.appliedItemIds].sort()) !== JSON.stringify(ids)) throw new Error("HR_TAILOR_CONFLICT");
      const saved = await tx.execute(sql`SELECT d."id" FROM "resume_builder_documents" d INNER JOIN "resume_builder_versions" v ON v."document_id" = d."id" AND v."id" = ${row.savedVersionId} AND v."owner_key" = ${ownerKey} WHERE d."id" = ${row.savedDocumentId} AND d."owner_key" = ${ownerKey} LIMIT 1`);
      if (!saved.length) throw new Error("HR_TAILOR_CONFLICT");
      return { documentId: row.savedDocumentId, versionId: row.savedVersionId, replayed: true };
    }
    if (new Date(row.expiresAt).getTime() <= Date.now() || Date.parse(stored.preview.expiresAt) <= Date.now()) throw new Error("HR_TAILOR_EXPIRED");
    if (stored.preview.version !== HR_TAILOR_VERSION) throw new Error("HR_TAILOR_STALE");
    const base = stored.base;
    if (!base || stored.preview.source.resume.source !== "builder") throw new Error("HR_TAILOR_PDF_REQUIRES_IMPORT");
    if (stored.preview.source.resume.id !== base.documentId) throw new Error("HR_TAILOR_STALE");
    const sourceRows = await tx.execute(sql`SELECT "id", "active_version_id" AS "activeVersionId", "title", "target_role" AS "targetRole", "template_id" AS "templateId" FROM "resume_builder_documents" WHERE "id" = ${base.documentId} AND "owner_key" = ${ownerKey} FOR UPDATE`);
    const source = sourceRows[0] as { id: string; activeVersionId: string | null; title: string; targetRole: string | null; templateId: string } | undefined;
    if (!source || source.activeVersionId !== base.versionId || source.templateId !== base.templateId || source.title !== base.title || source.targetRole !== base.targetRole) throw new Error("HR_TAILOR_STALE");
    const versionRows = await tx.execute(sql`SELECT "data" FROM "resume_builder_versions" WHERE "id" = ${base.versionId} AND "document_id" = ${base.documentId} AND "owner_key" = ${ownerKey} FOR SHARE`);
    if (!versionRows[0]) throw new Error("HR_TAILOR_STALE");
    const original = resumeBuilderDataSchema.parse((versionRows[0] as { data: unknown }).data);
    if (createHash("sha256").update(JSON.stringify(original)).digest("hex") !== base.dataHash) throw new Error("HR_TAILOR_STALE");
    for (const snapshot of [...stored.caseSnapshots].sort((a, b) => a.id.localeCompare(b.id))) {
      const caseRows = await tx.execute(sql`SELECT "updated_at" AS "updatedAt" FROM "hr_user_cases" WHERE "id" = ${snapshot.id} AND "owner_key" = ${ownerKey} FOR SHARE`);
      const item = caseRows[0] as { updatedAt: Date | string } | undefined;
      if (!item || new Date(item.updatedAt).toISOString() !== snapshot.updatedAt) throw new Error("HR_TAILOR_STALE");
    }
    const data = resumeBuilderDataSchema.parse(applyHrTailorItems(original, stored.preview.items, itemIds));
    const company = stored.preview.source.vacancy.company || stored.preview.source.vacancy.title;
    const title = `${base.title} — ${company}`.slice(0, 200);
    const [document] = await tx.insert(resumeBuilderDocuments).values({ ownerKey, title, targetRole: base.targetRole, templateId: base.templateId, status: "draft", atsScore: null, lastAtsCheckId: null, activeVersionId: null }).returning({ id: resumeBuilderDocuments.id });
    const [version] = await tx.insert(resumeBuilderVersions).values({ documentId: document.id, ownerKey, versionName: `HR Agent: ${company}`.slice(0, 200), data, source: "tailored_to_vacancy", vacancyId: stored.preview.source.vacancy.id }).returning({ id: resumeBuilderVersions.id });
    await tx.update(resumeBuilderDocuments).set({ activeVersionId: version.id, updatedAt: new Date() }).where(and(eq(resumeBuilderDocuments.id, document.id), eq(resumeBuilderDocuments.ownerKey, ownerKey)));
    await tx.update(hrResumeTailorPreviews).set({ savedDocumentId: document.id, savedVersionId: version.id, appliedItemIds: ids }).where(and(eq(hrResumeTailorPreviews.id, previewId), eq(hrResumeTailorPreviews.ownerKey, ownerKey)));
    return { documentId: document.id, versionId: version.id, replayed: false };
  });
}
