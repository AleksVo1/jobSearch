import type { JobicyReadTiming } from "./jobicy-cache-read";
import type { JobicyPilotBindings } from "./jobicy-pilot-routes";

export type JobicySourceStatus = {
  canSync: boolean;
  freshness: "fresh" | "stale" | "unavailable";
  selectedCount: number | null;
  snapshotAt: string | null;
  latestAttempt: { at: string; outcome: "complete" | "running" | "partial" | "failed" | "backoff" | "interrupted" } | null;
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

// Stage 1 sets next_pass_at at claim time, not when the full snapshot is
// published. Providers can request a longer (or indefinite) cooldown.
export function jobicySourceTiming(read: JobicyReadTiming, now = Date.now()): Omit<JobicySourceStatus, "canSync" | "freshness" | "selectedCount"> {
  const started = Date.parse(read.latestAttempt?.at ?? "");
  const published = Date.parse(read.fetchedAt ?? "");
  const status = read.latestAttempt?.outcome;
  const outcome = status === "outage" || status === "aborted" ? "failed"
    : status === "complete" || status === "running" || status === "partial" || status === "backoff" ||
      status === "interrupted" ? status : null;
  const latestAttempt = outcome && started <= now ? { at: new Date(started).toISOString(), outcome } as const : null;
  const cooldown = read.cooldownActive ? Date.parse(read.retryAt ?? "") : 0;
  const earliest = Math.max(cooldown, latestAttempt ? started + 3_600_000 : 0);
  return {
    latestAttempt,
    snapshotAt: published <= now && now - published < 86_400_000 ? new Date(published).toISOString() : null,
    retryAt: outcome !== "interrupted" && earliest > now ? new Date(earliest).toISOString() : null,
  };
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
