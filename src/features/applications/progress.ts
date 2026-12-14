import type { ApplicationResponseStatus } from "./constants";
import type { ApplicationPipelineEvent, ApplicationPipelineInput } from "./pipeline";

type Stage = "reached" | "completed" | null;
export type ApplicationProgress = {
  interview: Stage;
  screeningCompleted: boolean;
  testTask: Stage;
};

function observeStatus(progress: ApplicationProgress, status: ApplicationResponseStatus | null) {
  if (status === "interview_scheduled") progress.interview ??= "reached";
  if (status === "test_task") progress.testTask ??= "reached";
}

/**
 * Table scope, including withdrawn applications. Reaching a stage is not the
 * same as completing it. Never use this rollup to calculate conversion.
 */
export function buildApplicationProgress(
  filtered: ApplicationPipelineInput[],
  events: ApplicationPipelineEvent[],
  now = new Date(),
) {
  const nowMs = now.getTime();
  const byApplication = new Map<string, ApplicationProgress & { appliedAt: number }>();
  for (const app of filtered) {
    const appliedAt = new Date(app.applicationDate).getTime();
    if (!Number.isFinite(appliedAt) || appliedAt > nowMs) continue;
    const progress = { appliedAt, interview: null, screeningCompleted: false, testTask: null };
    observeStatus(progress, app.responseStatus);
    byApplication.set(app.id, progress);
  }

  for (const event of events) {
    const progress = byApplication.get(event.applicationId);
    if (!progress) continue;
    const time = Date.parse(event.occurredAt);
    if (!Number.isFinite(time) || time > nowMs) continue;
    if (event.kind === "milestone") {
      if (time < progress.appliedAt) continue;
      if (event.stage === "screening") progress.screeningCompleted = true;
      if (event.stage === "technical") progress.interview = "completed";
      if (event.stage === "test_task") progress.testTask = "completed";
    } else if (event.kind === "status" || event.kind === "created" || event.kind === "baseline") {
      // An older application's first edit may be our only record of its
      // previous status. A corrected submission date does not erase that fact.
      if (event.kind === "status") observeStatus(progress, event.fromStatus);
      observeStatus(progress, event.toStatus);
    }
  }

  const counts = { interviews: 0, completedScreenings: 0, completedInterviews: 0, testTasks: 0, completedTestTasks: 0 };
  for (const progress of byApplication.values()) {
    if (progress.interview || progress.screeningCompleted) counts.interviews++;
    if (progress.screeningCompleted) counts.completedScreenings++;
    if (progress.interview === "completed") counts.completedInterviews++;
    if (progress.testTask) counts.testTasks++;
    if (progress.testTask === "completed") counts.completedTestTasks++;
  }
  return { byApplication, counts };
}
