import type { JobicyPilotBindings } from "./jobicy-pilot-routes";

export type JobicySourceStatus = {
  canSync: boolean;
  freshness: "fresh" | "stale" | "unavailable";
  selectedCount: number | null;
  snapshotAt: string | null;
  retryAt: string | null;
};

export type JobicySyncResult = {
  outcome: "updated" | "partial" | "cached" | "paused" | "busy" | "failed";
  retryAt: string | null;
};

export const pausedJobicySync: JobicySyncResult = Object.freeze({ outcome: "paused", retryAt: null });
export const failedJobicySync: JobicySyncResult = Object.freeze({ outcome: "failed", retryAt: null });

export function jobicySourceTime(value: string | null, future = false): string | null {
  const at = value === null ? NaN : Date.parse(value);
  return Number.isFinite(at) && (!future || at > Date.now()) ? new Date(at).toISOString() : null;
}

export function jobicySyncResult(value: Awaited<ReturnType<JobicyPilotBindings["refresh"]>>): JobicySyncResult {
  const retryAt = jobicySourceTime(value.retryAt, true);
  if (value.attempt === "complete") return { outcome: "updated", retryAt };
  if (value.attempt === "partial") return { outcome: "partial", retryAt };
  if (value.attempt === "disabled" || value.attempt === "denied") return pausedJobicySync;
  if (value.attempt === "blocked" && (value.reason === "busy" || value.reason === "pending")) {
    return { outcome: "busy", retryAt };
  }
  if (value.attempt === "backoff" || (value.attempt === "blocked" &&
      (value.reason === "hourly_limit" || value.reason === "cooldown" || value.reason === "request_spacing"))) {
    return { outcome: value.view.freshness !== "unavailable" && value.view.jobs !== null ? "cached" : "paused", retryAt };
  }
  return { outcome: "failed", retryAt };
}
