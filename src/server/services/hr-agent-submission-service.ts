import { createHash, randomUUID } from "node:crypto";
import { and, desc, eq, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { resolveOwnerKey } from "@/lib/auth/identity";
import { applicationSubmissionSnapshots, applications, resumeBuilderVersions, userVacancies, vacancies } from "@/lib/db/schema";
import { resumeBuilderDataSchema } from "@/features/resume-builder/schemas";
import { builderAuditText } from "@/features/hr-agent/resume-audit";
import { HR_SUBMISSION_VERSION, viewHrSubmission, type CaptureSubmissionInput, type HrSubmissionContext, type HrSubmissionSnapshot, type SubmissionContextInput, type SubmissionResume, type SubmissionVacancy } from "@/features/hr-agent/submissions";
import { getResumeBuilderDocumentById } from "./resume-builder-service";
import { getResumeById, ensureResumeExtractedText } from "./resume-service";
import { getVacancyById } from "./vacancy-query-service";
import { ensureApplicationsSchema } from "./application-service";
import { ensureApplicationHistorySchema, upsertTrackedApplication } from "./application-history-service";

export class HrSubmissionError extends Error { constructor(readonly code: "not_found" | "stale" | "conflict" | "invalid_input" | "source_error") { super(code); } }
const hash = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
let schemaReady: Promise<void> | undefined;
export async function ensureSubmissionSchema() {
  if (!schemaReady) schemaReady = (async () => {
    await ensureApplicationsSchema(); await ensureApplicationHistorySchema();
    await getDb().execute(sql`CREATE TABLE IF NOT EXISTS "application_submission_snapshots" (
      "id" uuid PRIMARY KEY NOT NULL, "owner_key" text DEFAULT 'default' NOT NULL,
      "application_id" uuid NOT NULL REFERENCES "applications"("id") ON DELETE cascade,
      "request_id" uuid NOT NULL, "request_hash" text NOT NULL, "snapshot" jsonb NOT NULL,
      "created_at" timestamp with time zone DEFAULT now() NOT NULL
    )`);
    await getDb().execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS "application_submission_snapshots_owner_request_uq" ON "application_submission_snapshots" ("owner_key", "request_id")`);
    await getDb().execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS "application_submission_snapshots_owner_hash_uq" ON "application_submission_snapshots" ("owner_key", "request_hash")`);
    await getDb().execute(sql`CREATE INDEX IF NOT EXISTS "application_submission_snapshots_app_idx" ON "application_submission_snapshots" ("owner_key", "application_id", "created_at")`);
  })().catch(error => { schemaReady = undefined; throw error; });
  await schemaReady;
}
export async function loadHrSubmissionContext(input: SubmissionContextInput) {
  const ownerKey = await resolveOwnerKey();
  let resume: SubmissionResume;
  if (input.resumeBuilderDocumentId) {
    const record = await getResumeBuilderDocumentById(input.resumeBuilderDocumentId);
    if (!record) throw new HrSubmissionError("not_found");
    let version = record.activeVersion;
    if (input.resumeBuilderVersionId) {
      const rows = await getDb().select().from(resumeBuilderVersions).where(and(eq(resumeBuilderVersions.id, input.resumeBuilderVersionId), eq(resumeBuilderVersions.documentId, input.resumeBuilderDocumentId), eq(resumeBuilderVersions.ownerKey, ownerKey))).limit(1);
      if (!rows[0]) throw new HrSubmissionError("not_found");
      const row = rows[0];
      if (input.selectedVacancyId && row.vacancyId && row.vacancyId !== input.selectedVacancyId) throw new HrSubmissionError("invalid_input");
      version = { ...row, createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString(), data: resumeBuilderDataSchema.parse(row.data) };
    }
    if (!version) throw new HrSubmissionError("not_found");
    const data = resumeBuilderDataSchema.parse(version.data);
    if (input.selectedVacancyId && version.vacancyId && version.vacancyId !== input.selectedVacancyId) throw new HrSubmissionError("invalid_input");
    resume = { kind: "builder", id: record.document.id, title: record.document.title, versionId: version.id, hash: hash({ data, templateId: record.document.templateId }), text: builderAuditText(data), data, fileUrl: null, templateId: record.document.templateId };
  } else {
    const source = await getResumeById(input.resumeId!);
    if (!source) throw new HrSubmissionError("not_found");
    const text = source.extractedText?.trim() ? source.extractedText : await ensureResumeExtractedText(source);
    resume = { kind: "uploaded", id: source.id, title: source.fileName, versionId: null, text, hash: hash({ text, fileUrl: source.fileUrl, fileSizeBytes: source.fileSizeBytes }), fileUrl: source.fileUrl, data: null, templateId: null };
  }
  if (resume.text.trim().length < 20 || resume.text.length > 200_000) throw new HrSubmissionError("invalid_input");
  let vacancy: SubmissionVacancy;
  if (input.selectedVacancyId) {
    const selected = await getVacancyById(input.selectedVacancyId);
    if (!selected) throw new HrSubmissionError("not_found");
    const manual = !!selected.sourcePayload && typeof selected.sourcePayload === "object" && "kind" in selected.sourcePayload && selected.sourcePayload.kind === "manual_application";
    vacancy = { id: selected.id, title: selected.title, companyName: selected.companyName, description: selected.description, url: manual && selected.vacancyUrl.startsWith("https://manual.local/") ? null : selected.vacancyUrl, manual };
  } else {
    const source = input.externalVacancy!;
    vacancy = { id: null, title: source.title, companyName: source.companyName, description: source.description, url: source.url ?? null, manual: true };
  }
  const reviewHash = hash({ version: HR_SUBMISSION_VERSION, resume, vacancy });
  const { data: _data, ...displayResume } = resume; void _data;
  return { resume, vacancy, context: { reviewHash, resume: displayResume, vacancy } satisfies HrSubmissionContext };
}
export async function captureHrSubmission(input: CaptureSubmissionInput) {
  const ownerKey = await resolveOwnerKey();
  await ensureSubmissionSchema();
  const { language: _language, requestId: _requestId, ...semanticInput } = input; void _language; void _requestId;
  const requestHash = hash({ ...semanticInput, sentAt: new Date(input.sentAt).toISOString() });
  const prior = await getDb().select().from(applicationSubmissionSnapshots).where(and(eq(applicationSubmissionSnapshots.ownerKey, ownerKey), eq(applicationSubmissionSnapshots.requestId, input.requestId))).limit(1);
  if (prior[0]) {
    if (prior[0].requestHash !== requestHash) throw new HrSubmissionError("conflict");
    const snapshot = prior[0].snapshot as HrSubmissionSnapshot;
    return { snapshot: viewHrSubmission(snapshot), replayed: true };
  }
  const duplicate = await getDb().select().from(applicationSubmissionSnapshots).where(and(eq(applicationSubmissionSnapshots.ownerKey, ownerKey), eq(applicationSubmissionSnapshots.requestHash, requestHash))).limit(1);
  if (duplicate[0]) return { snapshot: viewHrSubmission(duplicate[0].snapshot as HrSubmissionSnapshot), replayed: true };
  const loaded = await loadHrSubmissionContext(input);
  if (loaded.context.reviewHash !== input.reviewHash) throw new HrSubmissionError("stale");
  return getDb().transaction(async tx => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${`submission:${ownerKey}:${input.requestId}`}, 0))`);
    const repeated = await tx.select().from(applicationSubmissionSnapshots).where(and(eq(applicationSubmissionSnapshots.ownerKey, ownerKey), eq(applicationSubmissionSnapshots.requestId, input.requestId))).limit(1);
    if (repeated[0]) {
      if (repeated[0].requestHash !== requestHash) throw new HrSubmissionError("conflict");
      return { snapshot: viewHrSubmission(repeated[0].snapshot as HrSubmissionSnapshot), replayed: true };
    }
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${`submission-payload:${ownerKey}:${requestHash}`}, 0))`);
    const duplicate = await tx.select().from(applicationSubmissionSnapshots).where(and(eq(applicationSubmissionSnapshots.ownerKey, ownerKey), eq(applicationSubmissionSnapshots.requestHash, requestHash))).limit(1);
    if (duplicate[0]) return { snapshot: viewHrSubmission(duplicate[0].snapshot as HrSubmissionSnapshot), replayed: true };
    let vacancyId = loaded.vacancy.id;
    if (!vacancyId) {
      const contentHash = hash(["manual_submission_vacancy", ownerKey, loaded.vacancy]);
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${`submission-job:${ownerKey}:${contentHash}`}, 0))`);
      const [existing] = await tx.select({ id: vacancies.id }).from(vacancies).where(eq(vacancies.contentHash, contentHash)).limit(1);
      if (existing) vacancyId = existing.id;
      else {
        const externalId = `manual-hr-${contentHash}`;
        const [created] = await tx.insert(vacancies).values({ source: "manual", externalId, title: loaded.vacancy.title, companyName: loaded.vacancy.companyName, description: loaded.vacancy.description, vacancyUrl: loaded.vacancy.url ?? `https://manual.local/vacancies/${externalId}`, sourcePayload: { kind: "manual_application" }, qaType: "unknown", experienceLevel: "unknown", workFormat: "unknown", technologies: [], relevanceScore: 0, isRelevant: false, contentHash }).returning({ id: vacancies.id });
        vacancyId = created.id;
      }
    }
    if (ownerKey === "default") throw new HrSubmissionError("invalid_input");
    await tx.insert(userVacancies).values({ ownerKey, vacancyId }).onConflictDoNothing();
    const application = await upsertTrackedApplication(tx, { vacancyId, applicationDate: new Date(input.sentAt), responseStatus: "no_response", preserveExisting: true }, ownerKey);
    const snapshot: HrSubmissionSnapshot = { id: randomUUID(), applicationId: application.id, version: HR_SUBMISSION_VERSION, sentAt: input.sentAt, createdAt: new Date().toISOString(), vacancy: { ...loaded.vacancy, id: vacancyId }, resume: loaded.resume, answers: input.answers };
    await tx.insert(applicationSubmissionSnapshots).values({ id: snapshot.id, ownerKey, applicationId: application.id, requestId: input.requestId, requestHash, snapshot, createdAt: new Date(snapshot.createdAt) });
    return { snapshot: viewHrSubmission(snapshot), replayed: false };
  });
}
export async function listHrSubmissionSnapshots(applicationId: string) {
  const ownerKey = await resolveOwnerKey();
  await ensureSubmissionSchema();
  const [application] = await getDb().select({ id: applications.id }).from(applications).where(and(eq(applications.id, applicationId), eq(applications.ownerKey, ownerKey))).limit(1);
  if (!application) throw new HrSubmissionError("not_found");
  const rows = await getDb().select().from(applicationSubmissionSnapshots).where(and(eq(applicationSubmissionSnapshots.ownerKey, ownerKey), eq(applicationSubmissionSnapshots.applicationId, applicationId))).orderBy(desc(applicationSubmissionSnapshots.createdAt)).limit(10);
  return rows.map(row => viewHrSubmission(row.snapshot as HrSubmissionSnapshot));
}
