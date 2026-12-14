import { createHash, randomUUID } from "node:crypto";
import { and, asc, desc, eq, sql } from "drizzle-orm";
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

export class HrSubmissionError extends Error { constructor(readonly code: "not_found" | "stale" | "conflict" | "ambiguous_posting" | "invalid_input" | "source_error") { super(code); } }
const hash = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const trackingKeys = new Set(["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "utm_id"]);
const postingQueryKeys = new Set(["requisition", "requisitionId", "jobId", "job_id", "gh_jid"]);
const postingId = /^(?:\d+|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/i;

function confirmedPostingUrl(value: string | null) {
  if (!value) return null;
  let url: URL;
  try { url = new URL(value); } catch { return null; }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.hostname === "manual.local") return null;
  const parts = url.pathname.replace(/\/$/, "").split("/");
  const leaf = parts.at(-1) ?? "";
  const container = parts.at(-2) ?? "";
  const directPosting = (["jobs", "vacancies", "positions", "requisitions"].includes(container) || (container === "view" && parts.at(-3) === "jobs"))
    && postingId.test(leaf);
  const queryPosting = ["job", "vacancy", "position", "requisition"].includes(leaf)
    && [...url.searchParams].some(([key, value]) => postingQueryKeys.has(key) && postingId.test(value));
  if (!directPosting && !queryPosting) return null;

  // Only discard known tracking keys. Preserve the raw order and encoding of
  // remaining query parameters, the full tenant/path and hash-based route.
  const query = url.search.slice(1).split("&").filter(part => part && !trackingKeys.has(part.split("=", 1)[0])).join("&");
  return url.origin + url.pathname + (query ? "?" + query : "") + url.hash;
}

const submittedAnswers = (answers: CaptureSubmissionInput["answers"]) => answers.map(({ question, answer }) => [question, answer]);

function sameArchivedAttempt(snapshot: HrSubmissionSnapshot, resume: SubmissionResume, input: CaptureSubmissionInput) {
  return snapshot?.version === HR_SUBMISSION_VERSION
    && Date.parse(snapshot.sentAt) === Date.parse(input.sentAt)
    && snapshot.resume?.kind === resume.kind
    && snapshot.resume.id === resume.id
    && snapshot.resume.versionId === resume.versionId
    && snapshot.resume.hash === resume.hash
    && Array.isArray(snapshot.answers)
    && hash(submittedAnswers(snapshot.answers)) === hash(submittedAnswers(input.answers));
}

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
    if (ownerKey === "default") throw new HrSubmissionError("invalid_input");
    let vacancyId = loaded.vacancy.id;
    const postingUrl = confirmedPostingUrl(loaded.vacancy.url);
    if (postingUrl) {
      // Serialize aliases of the same owner/posting before reading applications.
      const postingKey = hash([ownerKey, postingUrl]);
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${"submission-posting:" + postingKey}, 0))`);
      const tracked = await tx.select({ applicationId: applications.id, vacancyId: vacancies.id, url: vacancies.vacancyUrl })
        .from(applications)
        .innerJoin(vacancies, eq(applications.vacancyId, vacancies.id))
        .where(eq(applications.ownerKey, ownerKey));
      const matches = tracked.filter(item => confirmedPostingUrl(item.url) === postingUrl);
      const selected = matches.find(item => item.vacancyId === vacancyId);
      if (!selected && matches.length > 1) throw new HrSubmissionError("ambiguous_posting");
      const existing = selected ?? matches[0];
      if (existing) {
        vacancyId = existing.vacancyId;
        const attempts = await tx.select({ snapshot: applicationSubmissionSnapshots.snapshot })
          .from(applicationSubmissionSnapshots)
          .where(and(eq(applicationSubmissionSnapshots.ownerKey, ownerKey), eq(applicationSubmissionSnapshots.applicationId, existing.applicationId)))
          .orderBy(asc(applicationSubmissionSnapshots.createdAt), asc(applicationSubmissionSnapshots.id));
        const priorAttempt = attempts.find(item => sameArchivedAttempt(item.snapshot as HrSubmissionSnapshot, loaded.resume, input));
        if (priorAttempt) return { snapshot: viewHrSubmission(priorAttempt.snapshot as HrSubmissionSnapshot), replayed: true };
      }
    }
    if (!vacancyId) {
      const contentHash = postingUrl
        ? hash(["manual_submission_posting_v1", ownerKey, postingUrl])
        : hash(["manual_submission_vacancy", ownerKey, loaded.vacancy]);
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${`submission-job:${ownerKey}:${contentHash}`}, 0))`);
      const [existing] = await tx.select({ id: vacancies.id }).from(vacancies).where(eq(vacancies.contentHash, contentHash)).limit(1);
      if (existing) vacancyId = existing.id;
      else {
        const externalId = `manual-hr-${contentHash}`;
        const [created] = await tx.insert(vacancies).values({ source: "manual", externalId, title: loaded.vacancy.title, companyName: loaded.vacancy.companyName, description: loaded.vacancy.description, vacancyUrl: loaded.vacancy.url ?? `https://manual.local/vacancies/${externalId}`, sourcePayload: { kind: "manual_application" }, qaType: "unknown", experienceLevel: "unknown", workFormat: "unknown", technologies: [], relevanceScore: 0, isRelevant: false, contentHash }).returning({ id: vacancies.id });
        vacancyId = created.id;
      }
    }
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
