// Settings and the cron routes all have a 300-second runtime limit.
// Treat interrupted runs consistently on read, without updating the database.
export const NATIVE_RUN_TIMEOUT_MS = 5 * 60 * 1000;

export function displayedRunStatus(run: { status: string; startedAt: Date }, now: number) {
  return run.status === "running" && now - run.startedAt.getTime() >= NATIVE_RUN_TIMEOUT_MS
    ? "failed"
    : run.status;
}
