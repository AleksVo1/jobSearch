import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { applicationResponseStatuses, type ApplicationResponseStatus } from "@/features/applications/constants";
import { applicationMilestoneInputSchema, buildApplicationPipelineDiagnostics, type ApplicationMilestoneInput, type ApplicationPipelineEvent } from "@/features/applications/pipeline";
import { getDb } from "@/lib/db";
import { resolveOwnerKey } from "@/lib/auth/identity";
import { applications, applicationPipelineEvents } from "@/lib/db/schema";

export type ApplicationHistoryTransaction = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];
export interface TrackedApplicationInput {
  vacancyId: string; applicationDate: Date; responseStatus: ApplicationResponseStatus;
  responseDate?: Date | null; notes?: string | null; preserveExisting?: boolean;
}
let schemaReady: Promise<void> | undefined;
export async function ensureApplicationHistorySchema() {
  if (!schemaReady) schemaReady = (async () => {
    await getDb().execute(sql`CREATE TABLE IF NOT EXISTS "application_pipeline_events" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "owner_key" text DEFAULT 'default' NOT NULL,
      "application_id" uuid NOT NULL REFERENCES "applications"("id") ON DELETE cascade,
      "kind" text NOT NULL CHECK ("kind" IN ('created','status','baseline','milestone')),
      "stage" text CHECK ("stage" IN ('applied','screening','technical','offer')),
      "from_status" text,
      "to_status" text,
      "request_id" uuid,
      "occurred_at" timestamp with time zone NOT NULL,
      "recorded_at" timestamp with time zone DEFAULT now() NOT NULL
    )`);
    await getDb().execute(sql`CREATE INDEX IF NOT EXISTS "application_pipeline_events_owner_app_idx" ON "application_pipeline_events" ("owner_key", "application_id", "occurred_at")`);
    await getDb().execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS "application_pipeline_events_owner_request_uq" ON "application_pipeline_events" ("owner_key", "request_id")`);
  })().catch(error => { schemaReady = undefined; throw error; });
  await schemaReady;
}
function mapEvent(row: typeof applicationPipelineEvents.$inferSelect): ApplicationPipelineEvent {
  return { id: row.id, applicationId: row.applicationId, kind: row.kind as ApplicationPipelineEvent["kind"], stage: row.stage as ApplicationPipelineEvent["stage"], fromStatus: row.fromStatus as ApplicationResponseStatus | null, toStatus: row.toStatus as ApplicationResponseStatus | null, occurredAt: row.occurredAt.toISOString(), recordedAt: row.recordedAt.toISOString() };
}
export async function upsertTrackedApplication(tx: ApplicationHistoryTransaction, input: TrackedApplicationInput, ownerKey?: string) {
  ownerKey = await resolveOwnerKey(ownerKey);
  if (!z.string().uuid().safeParse(input.vacancyId).success || !applicationResponseStatuses.includes(input.responseStatus) || !Number.isFinite(input.applicationDate.getTime())) throw Error("APPLICATION_HISTORY_INVALID_INPUT");
  await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${ownerKey + ":" + input.vacancyId}, 0))`);
  const find = () => tx.select().from(applications).where(and(eq(applications.ownerKey, ownerKey), eq(applications.vacancyId, input.vacancyId))).limit(1).for("update");
  let [existing] = await find();
  if (!existing) {
    const [created] = await tx.insert(applications).values({ ownerKey, vacancyId: input.vacancyId, applicationDate: input.applicationDate, responseStatus: input.responseStatus, responseDate: input.responseDate ?? null, notes: input.notes?.trim() || null, updatedAt: new Date() }).onConflictDoNothing().returning();
    if (created) {
      await tx.insert(applicationPipelineEvents).values({ ownerKey, applicationId: created.id, kind: "created", stage: "applied", fromStatus: null, toStatus: input.responseStatus, occurredAt: input.applicationDate });
      return created;
    }
    [existing] = await find();
  }
  if (!existing) throw Error("APPLICATION_HISTORY_NOT_FOUND");
  const history = await tx.select({ id: applicationPipelineEvents.id, kind: applicationPipelineEvents.kind, occurredAt: applicationPipelineEvents.occurredAt }).from(applicationPipelineEvents).where(and(eq(applicationPipelineEvents.ownerKey, ownerKey), eq(applicationPipelineEvents.applicationId, existing.id)));
  if (!history.length) await tx.insert(applicationPipelineEvents).values({ ownerKey, applicationId: existing.id, kind: "baseline", stage: null, fromStatus: null, toStatus: existing.responseStatus, occurredAt: new Date() });
  if (input.preserveExisting) return existing;
  if (history.some(event => event.kind === "milestone" && event.occurredAt.getTime() < input.applicationDate.getTime())) throw Error("APPLICATION_HISTORY_INVALID_DATE");
  const [record] = await tx.update(applications).set({ applicationDate: input.applicationDate, responseStatus: input.responseStatus, responseDate: input.responseDate ?? null, notes: input.notes?.trim() || null, updatedAt: new Date() }).where(and(eq(applications.id, existing.id), eq(applications.ownerKey, ownerKey))).returning();
  if (existing.responseStatus !== input.responseStatus) await tx.insert(applicationPipelineEvents).values({ ownerKey, applicationId: existing.id, kind: "status", stage: null, fromStatus: existing.responseStatus, toStatus: input.responseStatus, occurredAt: new Date() });
  if (!record) throw Error("APPLICATION_HISTORY_NOT_FOUND");
  return record;
}
export async function listApplicationPipelineEvents(applicationId: string, ownerKey?: string): Promise<ApplicationPipelineEvent[]> {
  ownerKey = await resolveOwnerKey(ownerKey);
  z.string().uuid().parse(applicationId);
  await ensureApplicationHistorySchema();
  const rows = await getDb().select().from(applicationPipelineEvents).where(and(eq(applicationPipelineEvents.ownerKey, ownerKey), eq(applicationPipelineEvents.applicationId, applicationId))).orderBy(asc(applicationPipelineEvents.occurredAt), asc(applicationPipelineEvents.recordedAt));
  return rows.map(mapEvent);
}
export async function countApplicationTechnicalInterviews(applicationIds: string[], ownerKey?: string) {
  if (!applicationIds.length) return 0;
  ownerKey = await resolveOwnerKey(ownerKey);
  await ensureApplicationHistorySchema();
  const db = getDb();
  const [trackedApplications, interviewEvents] = await Promise.all([
    db.select({ id: applications.id, responseStatus: applications.responseStatus }).from(applications).where(and(eq(applications.ownerKey, ownerKey), inArray(applications.id, applicationIds))),
    db.select({ applicationId: applicationPipelineEvents.applicationId }).from(applicationPipelineEvents).where(and(eq(applicationPipelineEvents.ownerKey, ownerKey), inArray(applicationPipelineEvents.applicationId, applicationIds), eq(applicationPipelineEvents.kind, "milestone"), eq(applicationPipelineEvents.stage, "technical"))),
  ]);
  const eventCounts = new Map<string, number>();
  for (const event of interviewEvents) eventCounts.set(event.applicationId, (eventCounts.get(event.applicationId) ?? 0) + 1);
  return trackedApplications.reduce((total, application) => {
    const completed = eventCounts.get(application.id) ?? 0;
    return total + (completed || (application.responseStatus === "interview_scheduled" ? 1 : 0));
  }, 0);
}
export async function recordApplicationMilestone(applicationId: string, raw: ApplicationMilestoneInput, ownerKey?: string) {
  ownerKey = await resolveOwnerKey(ownerKey);
  if (!z.string().uuid().safeParse(applicationId).success) throw Error("APPLICATION_HISTORY_INVALID_INPUT");
  const parsed = applicationMilestoneInputSchema.safeParse(raw);
  if (!parsed.success) throw Error("APPLICATION_HISTORY_INVALID_INPUT");
  const input = parsed.data;
  const occurredAt = new Date(input.occurredAt);
  if (occurredAt.getTime() > Date.now()) throw Error("APPLICATION_HISTORY_INVALID_DATE");
  await ensureApplicationHistorySchema();
  return getDb().transaction(async tx => {
    // Serialize request IDs across applications and lock the application before checking chronology.
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${ownerKey + ":milestone:" + input.requestId}, 0))`);
    const [application] = await tx.select().from(applications).where(and(eq(applications.id, applicationId), eq(applications.ownerKey, ownerKey))).limit(1).for("update");
    if (!application) throw Error("APPLICATION_HISTORY_NOT_FOUND");
    const [prior] = await tx.select().from(applicationPipelineEvents).where(and(eq(applicationPipelineEvents.ownerKey, ownerKey), eq(applicationPipelineEvents.requestId, input.requestId))).limit(1);
    if (prior) {
      if (prior.applicationId !== applicationId || prior.stage !== input.stage || prior.occurredAt.toISOString() !== occurredAt.toISOString()) throw Error("APPLICATION_HISTORY_CONFLICT");
      return { event: mapEvent(prior), replayed: true };
    }
    if (occurredAt.getTime() < application.applicationDate.getTime()) throw Error("APPLICATION_HISTORY_INVALID_DATE");
    const [event] = await tx.insert(applicationPipelineEvents).values({ ownerKey, applicationId, kind: "milestone", stage: input.stage, fromStatus: application.responseStatus, toStatus: application.responseStatus, requestId: input.requestId, occurredAt }).returning();
    if (!event) throw Error("APPLICATION_HISTORY_WRITE_FAILED");
    return { event: mapEvent(event), replayed: false };
  });
}
export async function getApplicationPipelineDiagnostics(ownerKey?: string) {
  ownerKey = await resolveOwnerKey(ownerKey);
  await ensureApplicationHistorySchema();
  return getDb().transaction(async tx => {
    const apps = await tx.select({ id: applications.id, applicationDate: applications.applicationDate, responseStatus: applications.responseStatus }).from(applications).where(eq(applications.ownerKey, ownerKey));
    const events = await tx.select().from(applicationPipelineEvents).where(eq(applicationPipelineEvents.ownerKey, ownerKey));
    return buildApplicationPipelineDiagnostics(apps, events.map(mapEvent));
  }, { isolationLevel: "repeatable read", accessMode: "read only" });
}
