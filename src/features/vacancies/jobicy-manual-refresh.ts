import { withSyncResponseTimeout } from "./sync-response-timeout.mjs";

const refreshPath = "/api/sources/pilot/jobicy/refresh";
const maxRetrySeconds = 31 * 24 * 60 * 60; // Stage3 publishes finite cooldowns up to 31 days.

export type JobicyRefreshState =
  | { kind: "idle" | "loading" | "complete" | "partial" | "busy" | "unavailable" | "unconfirmed" }
  | { kind: "backoff"; retryAt: number | null };

function scopedAttempt(payload: Record<string, unknown> | null) {
  const scope = payload?.scope;
  if (!scope || typeof scope !== "object") return null;
  const fields = scope as Record<string, unknown>;
  return fields.source === "jobicy" && fields.country === "UA" && fields.filter === "qa" && fields.version === 1
    ? payload?.attempt : null;
}

function retryAt(value: string | null, time: number) {
  if (!value || !/^[1-9]\d{0,6}$/u.test(value) || !Number.isFinite(time)) return null;
  const seconds = Number(value);
  return seconds <= maxRetrySeconds ? time + seconds * 1_000 : null;
}

async function readOutcome(response: Response, now: () => number): Promise<JobicyRefreshState> {
  // Never show a message supplied by the route, gateway, or provider.
  if (response.status === 429) return { kind: "backoff", retryAt: retryAt(response.headers.get("Retry-After"), now()) };
  if ([401, 403, 404].includes(response.status)) return { kind: "unavailable" };
  if (![200, 409, 503].includes(response.status)) return { kind: "unconfirmed" };
  const payload: unknown = await response.json();
  const body = payload && typeof payload === "object" && !Array.isArray(payload) ? payload as Record<string, unknown> : null;
  const attempt = scopedAttempt(body);
  if (response.status === 200 && (attempt === "complete" || attempt === "partial")) return { kind: attempt };
  if (response.status === 409 && attempt === "pending") return { kind: "busy" };
  if (response.status === 503 && body?.code === "unavailable") return { kind: "unavailable" };
  return { kind: "unconfirmed" };
}

type RefreshCallbacks = { update: (value: JobicyRefreshState) => void; reread: () => void };

/** Passive on creation. The owner-only notice calls run solely on deliberate interaction. */
export function createJobicyManualRefresh(
  request: typeof fetch = (input, init) => fetch(input, init),
  now = Date.now,
  timeoutMs = 30_000,
) {
  let active: AbortController | null = null;
  let notBefore = 0;
  return {
    cancel() {
      const previous = active;
      active = null;
      previous?.abort();
    },
    async run({ update, reread }: RefreshCallbacks) {
      if (active || now() < notBefore) return;
      const attempt = new AbortController();
      active = attempt;
      update({ kind: "loading" });
      if (active !== attempt || attempt.signal.aborted) return;
      const response = await withSyncResponseTimeout(attempt, timeoutMs, async () => readOutcome(await request(refreshPath, {
        method: "POST",
        credentials: "same-origin",
        mode: "same-origin",
        cache: "no-store",
        redirect: "error",
        signal: attempt.signal,
      }), now));
      if (active !== attempt) return;
      const result: JobicyRefreshState = response ?? { kind: "unconfirmed" };
      active = null;
      if (result.kind === "backoff") {
        // With no valid server timing, do not guess when another POST is safe.
        notBefore = result.retryAt ?? Number.POSITIVE_INFINITY;
      }
      update(result);
      if (result.kind === "complete" || result.kind === "partial") reread();
    },
  };
}
