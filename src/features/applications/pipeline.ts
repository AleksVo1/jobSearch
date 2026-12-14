import { z } from "zod";
import type { ApplicationResponseStatus } from "./constants";

export const applicationMilestoneStages = ["screening", "technical", "test_task", "offer"] as const;
export type ApplicationMilestoneStage = typeof applicationMilestoneStages[number];
export const applicationMilestoneInputSchema = z.object({
  requestId: z.string().uuid(), stage: z.enum(applicationMilestoneStages), occurredAt: z.string().datetime(), confirmed: z.literal(true), language: z.enum(["uk", "en"]).default("uk"),
}).strict();
export type ApplicationMilestoneInput = z.infer<typeof applicationMilestoneInputSchema>;
const applicationMilestoneReceiptSchema = z.object({
  id: z.string().uuid(),
  applicationId: z.string().uuid(),
  kind: z.literal("milestone"),
  stage: z.enum(applicationMilestoneStages),
  occurredAt: z.string().datetime(),
  recordedAt: z.string().datetime(),
});

export function isMatchingApplicationMilestoneReceipt(
  value: unknown,
  expected: { applicationId: string; stage: ApplicationMilestoneStage; occurredAt: string },
) {
  const receipt = applicationMilestoneReceiptSchema.safeParse(value);
  return receipt.success && receipt.data.applicationId === expected.applicationId
    && receipt.data.stage === expected.stage && receipt.data.occurredAt === expected.occurredAt;
}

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
  /** Confirmed milestones on active applications, including legacy records. */
  observed: Record<ApplicationMilestoneStage, number>;
  /** Confirmed milestones on active applications with a recorded submission. */
  cohortObserved: Record<ApplicationMilestoneStage, number>;
  /** Current statuses only; not completed milestones and not used in conversion. */
  statusSignals: { screenInProgress: number; interviewInvitations: number; testTaskStatus: number; offerStatus: number };
  transitions: { id: "applied_screening" | "screening_technical" | "technical_offer"; fromCount: number; toCount: number; rate: number | null }[];
  matured: { applications: number; screenings: number; rate: number | null };
  advice: "low_screening" | "more_history" | "review_transitions";
}

type MilestoneBounds = { firstAt: number; lastAt: number };
type ActiveApplication = {
  appliedAt: number;
  responseStatus: ApplicationResponseStatus;
  submitted: boolean;
  completed: Partial<Record<ApplicationMilestoneStage, MilestoneBounds>>;
};

const rate = (part: number, total: number) => total ? Math.round(part / total * 10_000) / 100 : null;
const emptyStageCounts = (): Record<ApplicationMilestoneStage, number> => ({ screening: 0, technical: 0, test_task: 0, offer: 0 });
const inOrder = (from?: MilestoneBounds, to?: MilestoneBounds) => Boolean(from && to && from.firstAt <= to.lastAt);
function transition(id: ApplicationPipelineDiagnostics["transitions"][number]["id"], fromCount: number, toCount: number) {
  return { id, fromCount, toCount, rate: rate(toCount, fromCount) };
}

export function buildApplicationPipelineDiagnostics(apps: ApplicationPipelineInput[], events: ApplicationPipelineEvent[], now = new Date()): ApplicationPipelineDiagnostics {
  const nowMs = now.getTime();
  const active = new Map<string, ActiveApplication>();
  let withdrawnExcluded = 0;
  let invalidDatesExcluded = 0;
  for (const { id, applicationDate, responseStatus } of apps) {
    if (responseStatus === "withdrawn") {
      withdrawnExcluded++;
      continue;
    }
    const appliedAt = new Date(applicationDate).getTime();
    if (!Number.isFinite(appliedAt) || appliedAt > nowMs) {
      invalidDatesExcluded++;
      continue;
    }
    active.set(id, { appliedAt, responseStatus, submitted: false, completed: {} });
  }

  for (const event of events) {
    const app = active.get(event.applicationId);
    if (!app) continue;
    const occurredAt = Date.parse(event.occurredAt);
    if (!Number.isFinite(occurredAt) || occurredAt > nowMs) continue;
    if (event.kind === "created" && event.stage === "applied") {
      // The submission fact survives a correction to the application's date.
      app.submitted = true;
      continue;
    }
    if (event.kind !== "milestone" || occurredAt < app.appliedAt) continue;
    const stage = applicationMilestoneStages.find(value => value === event.stage);
    if (!stage) continue;
    const bounds = app.completed[stage];
    app.completed[stage] = bounds
      ? { firstAt: Math.min(bounds.firstAt, occurredAt), lastAt: Math.max(bounds.lastAt, occurredAt) }
      : { firstAt: occurredAt, lastAt: occurredAt };
  }

  const observed = emptyStageCounts();
  const cohortObserved = emptyStageCounts();
  const statusSignals = { screenInProgress: 0, interviewInvitations: 0, testTaskStatus: 0, offerStatus: 0 };
  let eligible = 0;
  let technicalAfterScreening = 0;
  let offersAfterTechnical = 0;
  let maturedApplications = 0;
  let maturedScreenings = 0;
  for (const app of active.values()) {
    if (app.responseStatus === "screening") statusSignals.screenInProgress++;
    if (app.responseStatus === "interview_scheduled") statusSignals.interviewInvitations++;
    if (app.responseStatus === "test_task") statusSignals.testTaskStatus++;
    if (app.responseStatus === "offer") statusSignals.offerStatus++;

    for (const stage of applicationMilestoneStages) {
      if (!app.completed[stage]) continue;
      observed[stage]++;
      if (app.submitted) cohortObserved[stage]++;
    }
    if (!app.submitted) continue;
    eligible++;

    // Count each application once per independently confirmed pair. A repeat
    // can establish chronological order even if an earlier event could not.
    const { screening, technical, offer } = app.completed;
    if (inOrder(screening, technical)) technicalAfterScreening++;
    if (inOrder(technical, offer)) offersAfterTechnical++;
    if (nowMs - app.appliedAt >= 7 * 86_400_000) {
      maturedApplications++;
      if (screening) maturedScreenings++;
    }
  }

  return {
    generatedAt: now.toISOString(),
    totals: { applications: apps.length, eligible, legacyExcluded: active.size - eligible, withdrawnExcluded, invalidDatesExcluded },
    observed,
    cohortObserved,
    statusSignals,
    transitions: [
      transition("applied_screening", eligible, cohortObserved.screening),
      transition("screening_technical", cohortObserved.screening, technicalAfterScreening),
      transition("technical_offer", cohortObserved.technical, offersAfterTechnical),
    ],
    matured: { applications: maturedApplications, screenings: maturedScreenings, rate: rate(maturedScreenings, maturedApplications) },
    advice: maturedApplications >= 15 && maturedScreenings / maturedApplications < 0.05 ? "low_screening" : eligible < 15 ? "more_history" : "review_transitions",
  };
}
