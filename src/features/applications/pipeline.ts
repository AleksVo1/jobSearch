import { z } from "zod";
import type { ApplicationResponseStatus } from "./constants";

export const applicationMilestoneStages = ["screening", "technical", "test_task", "offer"] as const;
export type ApplicationMilestoneStage = typeof applicationMilestoneStages[number];
export const applicationMilestoneInputSchema = z.object({
  requestId: z.string().uuid(), stage: z.enum(applicationMilestoneStages), occurredAt: z.string().datetime(), confirmed: z.literal(true), language: z.enum(["uk", "en"]).default("uk"),
}).strict();
export type ApplicationMilestoneInput = z.infer<typeof applicationMilestoneInputSchema>;
export interface ApplicationPipelineEvent {
  id: string; applicationId: string; kind: "created" | "status" | "baseline" | "milestone";
  stage: "applied" | ApplicationMilestoneStage | null;
  fromStatus: ApplicationResponseStatus | null; toStatus: ApplicationResponseStatus | null;
  occurredAt: string; recordedAt: string;
}
export interface ApplicationPipelineInput {
  id: string; applicationDate: string | Date; responseStatus: ApplicationResponseStatus;
}
export interface ApplicationPipelineDiagnostics {
  generatedAt: string;
  totals: { applications: number; eligible: number; legacyExcluded: number; withdrawnExcluded: number; invalidDatesExcluded: number };
  observed: Record<ApplicationMilestoneStage, number>;
  cohortObserved: Record<ApplicationMilestoneStage, number>;
  transitions: { id: "applied_screening" | "screening_technical" | "technical_offer"; fromCount: number; toCount: number; rate: number | null }[];
  matured: { applications: number; screenings: number; rate: number | null };
  advice: "low_screening" | "more_history" | "review_transitions";
}
const rate = (part: number, total: number) => total ? Math.round(part / total * 10_000) / 100 : null;
export function buildApplicationPipelineDiagnostics(apps: ApplicationPipelineInput[], events: ApplicationPipelineEvent[], now = new Date()): ApplicationPipelineDiagnostics {
  const nowMs = now.getTime();
  const notWithdrawn = apps.filter(app => app.responseStatus !== "withdrawn");
  const active = notWithdrawn.filter(app => Number.isFinite(new Date(app.applicationDate).getTime()) && new Date(app.applicationDate).getTime() <= nowMs);
  const byApplication = new Map<string, ApplicationPipelineEvent[]>();
  for (const event of events) {
    if (!Number.isFinite(Date.parse(event.occurredAt)) || Date.parse(event.occurredAt) > nowMs) continue;
    const current = byApplication.get(event.applicationId) ?? [];
    current.push(event); byApplication.set(event.applicationId, current);
  }
  // A created event proves the application was submitted even when it was
  // entered with a later response status. Older records without history stay excluded.
  const full = active.filter(app => (byApplication.get(app.id) ?? []).some(event => event.kind === "created"));
  const reached = (app: ApplicationPipelineInput, stage: ApplicationMilestoneStage, after = new Date(app.applicationDate).getTime()) => {
    const statuses: Record<ApplicationMilestoneStage, ApplicationResponseStatus[]> = {
      screening: ["screening", "interview_scheduled", "test_task"],
      technical: ["interview_scheduled"],
      test_task: ["test_task"],
      offer: ["offer"],
    };
    return (byApplication.get(app.id) ?? []).filter(event => {
      if (Date.parse(event.occurredAt) < after) return false;
      if (event.kind === "milestone" && event.stage === stage) return true;
      return (event.kind === "created" || event.kind === "status") && statuses[stage].includes(event.toStatus!);
    }).sort((a,b) => Date.parse(a.occurredAt)-Date.parse(b.occurredAt))[0];
  };
  const count = (items: ApplicationPipelineInput[], stage: ApplicationMilestoneStage) => items.filter(app => reached(app, stage)).length;
  const screeningCount = count(full, "screening");
  const technicalCount = count(full, "technical");
  const technicalAfterScreening = full.filter(app => { const first = reached(app,"screening"); return first && reached(app,"technical",Date.parse(first.occurredAt)); }).length;
  const offersAfterTechnical = full.filter(app => { const first = reached(app,"technical"); return first && reached(app,"offer",Date.parse(first.occurredAt)); }).length;
  const matured = full.filter(app => nowMs - new Date(app.applicationDate).getTime() >= 7 * 86_400_000);
  const maturedScreenings = count(matured,"screening");
  const maturedRate = rate(maturedScreenings,matured.length);
  return {
    generatedAt: now.toISOString(), totals: { applications: apps.length, eligible: full.length, legacyExcluded: active.length-full.length, withdrawnExcluded: apps.length-notWithdrawn.length, invalidDatesExcluded: notWithdrawn.length-active.length },
    observed: { screening: count(active,"screening"), technical: count(active,"technical"), test_task: count(active,"test_task"), offer: count(active,"offer") },
    cohortObserved: { screening: screeningCount, technical: technicalCount, test_task: count(full,"test_task"), offer: count(full,"offer") },
    transitions: [{ id:"applied_screening",fromCount:full.length,toCount:screeningCount,rate:rate(screeningCount,full.length) },{ id:"screening_technical",fromCount:screeningCount,toCount:technicalAfterScreening,rate:rate(technicalAfterScreening,screeningCount) },{ id:"technical_offer",fromCount:technicalCount,toCount:offersAfterTechnical,rate:rate(offersAfterTechnical,technicalCount) }],
    matured: { applications:matured.length,screenings:maturedScreenings,rate:maturedRate },
    advice: matured.length>=15 && maturedScreenings / matured.length < 0.05 ? "low_screening" : full.length<15 ? "more_history" : "review_transitions",
  };
}
