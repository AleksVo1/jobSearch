import { projectStage2Snapshot } from "../external-source-stage2/project";
import { iso, record, sameScope, validNow, type ProjectedJob, type Scope } from "../external-source-stage2/shape";
import type { createSourceRefreshStore, SourceCompletion, SourceRefreshLease } from "@/server/services/external-source-refresh-store";

const SCOPE = Object.freeze({ provider: "jobicy", country: "UA", filter: "qa", version: 1 } as const satisfies Scope);
const QUERY = Object.freeze({
  count: 16, order: "newest", geo: "ukraine,anywhere",
  tag: "qa,qc,aqa,sdet,testing,tester,test cases,test automation,quality assurance,selenium,appium,postman,тестувальник,тестувальниця,тестування",
} as const);
const MAX_PAGES = 3;
const PAGE_BYTES = 2 * 1024 * 1024;
const CURSOR_CHARS = 2048;
const CURSOR_BYTES = 8192;
const PASS_MS = 15_000;
const CALL_MS = 4_000;
const STORE_MS = 1_500;
const FINISH_MARGIN_MS = 5_000;
const MIN_REQUEST_MS = 250;
const HOUR_MS = 3_600_000;
const PAUSE = 2_678_400_001; // Stage 1 pauses rather than shortening >31-day Retry-After values.
const FINISHED_ATTEMPTS = new Set(["complete", "partial", "outage", "backoff", "aborted"]);
const SCOPE_FIELDS = ["provider", "country", "filter", "version"] as const;

type Store = ReturnType<typeof createSourceRefreshStore>;
type Snapshot = Extract<Awaited<ReturnType<Store["read"]>>, { kind: "snapshot" }>;
type Clock = {
  monotonic: () => number;
  wall: () => number;
  timer: (ms: number, stop: () => void) => () => void;
  wait: (ms: number, signal: AbortSignal) => Promise<void>;
};
type Identity = { authenticated: boolean; ownerKey: string; user: { id: string } | null };
// Minted inside the authorized hosted request. A catalog key is a resource
// binding, never an authenticated user's identity or an outbound API field.
export type JobicyCatalogPermit = Readonly<{ catalogKey: string; allowed: () => boolean }>;

export type JobicyStage3Request = {
  scope: typeof SCOPE;
  query: Readonly<typeof QUERY & { cursor: string | null }>;
  signal: AbortSignal;
};
export type JobicyStage3Reply = {
  scope: Scope;
  cursor: string | null;
  httpStatus: number;
  retryAfter: string | null;
  body: Uint8Array | null;
};
type Dependencies = {
  mode: "synthetic";
  enabled?: () => boolean;
  owner: () => string | null;
  identity: () => Promise<Identity>;
  store: () => Store;
  clock: Clock;
  request: (input: JobicyStage3Request) => Promise<JobicyStage3Reply>;
  normalizeRow: (raw: unknown) => unknown;
};
type ReadView = {
  freshness: "fresh" | "stale" | "unavailable";
  fence: string | null;
  snapshotAt: string | null;
  jobs: ProjectedJob[] | null;
};
type Outcome = {
  attempt: "disabled" | "denied" | "blocked" | "interrupted" | SourceCompletion["outcome"];
  reason: string | null;
  retryAt: string | null;
  view: ReadView;
};
type Step<T> = { kind: "value"; value: T } | { kind: "timeout" | "aborted" | "failed" };

function sameCanonicalScope(value: unknown): boolean {
  return record(value) && Object.keys(value).length === SCOPE_FIELDS.length && sameScope(value, SCOPE);
}

async function bounded<T>(clock: Clock, signal: AbortSignal, ms: number, work: (signal: AbortSignal) => Promise<T>): Promise<Step<T>> {
  if (signal.aborted) return { kind: "aborted" };
  if (!Number.isFinite(ms) || ms < 1) return { kind: "timeout" };
  const controller = new AbortController();
  let stop!: (result: Step<T>) => void;
  const stopped = new Promise<Step<T>>((resolve) => { stop = resolve; });
  const abort = () => { stop({ kind: "aborted" }); controller.abort(); };
  const cancelTimer = clock.timer(ms, () => { stop({ kind: "timeout" }); controller.abort(); });
  signal.addEventListener("abort", abort, { once: true });
  try {
    const pending = Promise.resolve().then(async (): Promise<Step<T>> => {
      if (controller.signal.aborted) return { kind: "aborted" };
      try { return { kind: "value", value: await work(controller.signal) }; }
      catch { return { kind: "failed" }; }
    });
    return await Promise.race([stopped, pending]);
  } finally {
    cancelTimer();
    signal.removeEventListener("abort", abort);
  }
}

function retryDelay(value: unknown, receivedAt: number): number | null {
  if (typeof value !== "string" || value.length > 128) return null;
  const text = value.trim();
  if (/^\d+$/u.test(text)) {
    const seconds = BigInt(text);
    return seconds > BigInt(2678400) ? PAUSE : Number(seconds) * 1000;
  }
  if (!/^[A-Za-z]{3}, \d{2} [A-Za-z]{3} \d{4} \d{2}:\d{2}:\d{2} GMT$/u.test(text)) return null;
  const target = Date.parse(text);
  return Number.isFinite(target) && new Date(target).toUTCString() === text ? Math.max(0, target - receivedAt) : null;
}

function pageOf(body: unknown): { jobs: unknown[]; next: string | null } | null {
  if (!(body instanceof Uint8Array) || body.byteLength < 1 || body.byteLength > PAGE_BYTES) return null;
  let parsed: unknown;
  try { parsed = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body)); } catch { return null; }
  if (!record(parsed) || parsed.success !== true || parsed.statusCode !== 200 || !Array.isArray(parsed.jobs) ||
      parsed.jobCount !== parsed.jobs.length || parsed.jobs.length > QUERY.count) return null;
  if (parsed.hasMore === false && parsed.nextCursor === null) return { jobs: parsed.jobs, next: null };
  if (parsed.hasMore !== true || typeof parsed.nextCursor !== "string" || !parsed.nextCursor ||
      parsed.nextCursor.length > CURSOR_CHARS || Buffer.byteLength(parsed.nextCursor, "utf8") > CURSOR_BYTES || /[\u0000-\u001f\u007f]/u.test(parsed.nextCursor) ||
      parsed.jobs.length === 0) return null;
  return { jobs: parsed.jobs, next: parsed.nextCursor };
}

// PostgreSQL JSON timestamps can include six fractional digits; convert only
// trusted Stage 1 timestamps to the snapshot projector's millisecond form.
function storeTime(value: unknown) {
  return typeof value === "string"
    ? iso(value.replace(/(\.\d{3})\d{1,3}(?=Z$|[+-]\d{2}:\d{2}$)/u, "$1"))
    : null;
}

function exactLease(value: SourceRefreshLease): boolean {
  return sameCanonicalScope(value.scope) && /^[1-9]\d{0,18}$/u.test(value.fence) && BigInt(value.fence) <= BigInt("9223372036854775807") &&
    storeTime(value.startedAt) !== null && storeTime(value.leaseUntil) !== null && storeTime(value.nextPassAt) !== null &&
    Date.parse(value.leaseUntil) - Date.parse(value.startedAt) === 30_000 &&
    Date.parse(value.nextPassAt) - Date.parse(value.startedAt) === 3_600_000;
}

function currentProjection(now: number, snapshot: Snapshot | null, input?: unknown) {
  return projectStage2Snapshot({
    version: 1, surface: "first_party_private", scope: SCOPE, result: input,
    lastGood: snapshot && { version: 1, scope: SCOPE, snapshot: { ...snapshot, fetchedAt: storeTime(snapshot.fetchedAt) } },
    // No status observations or optional status request in this seam.
  }, now);
}

/** The local harness cannot select hosted capabilities by changing its mode. */
export function createJobicyFixtureRefresh(deps: Dependencies) {
  return createRefresh(deps, "synthetic", MAX_PAGES);
}
type OwnerDependencies = Omit<Dependencies,"mode"> & {
  mode: "owned-jobicy";
  pageLimit: 1 | 3;
  include: (raw: Record<string, unknown>) => boolean;
};
export function createOwnedJobicyRefresh(deps: OwnerDependencies) {
  return createRefresh(deps, "owned-jobicy", deps.pageLimit === 3 ? 3 : 1);
}
type CatalogDependencies = Omit<OwnerDependencies, "mode" | "owner" | "identity"> & {
  mode: "catalog-jobicy";
  permit: JobicyCatalogPermit;
};
export function createCatalogJobicyRefresh(deps: CatalogDependencies) {
  return createRefresh(deps, "catalog-jobicy", deps.pageLimit === 3 ? 3 : 1);
}

type RefreshDependencies = Dependencies | OwnerDependencies | CatalogDependencies;
function createRefresh(deps: RefreshDependencies, expectedMode: RefreshDependencies["mode"], maxPages: number) {
  return async function refresh(signal: AbortSignal): Promise<Outcome> {
    const { clock } = deps;
    let store: Store | undefined;
    let prior: Snapshot | null = null;
    let held: ReturnType<typeof projectStage2Snapshot>["retained"] = null;
    let lease: SourceRefreshLease | undefined;
    const enabled = () => {
      try {
        return deps.mode === expectedMode && deps.enabled?.() === true &&
          (deps.mode !== "catalog-jobicy" || deps.permit.allowed() === true) && (!store || store.enabled());
      }
      catch { return false; }
    };
    const readView = (stale: boolean): ReadView => {
      if (held) {
        const now = clock.wall();
        const age = now - Date.parse(held.fetchedAt);
        if (validNow(now) && age >= 0 && age < 24 * HOUR_MS) return {
          freshness: !stale && age < HOUR_MS && prior?.freshness === "fresh" ? "fresh" : "stale",
          fence: held.fence, snapshotAt: held.fetchedAt,
          jobs: held.jobs.filter(job => !job.expiresAt || Date.parse(job.expiresAt) > now),
        };
      }
      return { freshness: "unavailable", fence: null, snapshotAt: null, jobs: null };
    };
    const result = (attempt: Outcome["attempt"], reason: string | null = null, retryAt: string | null = null): Outcome =>
      ({ attempt, reason, retryAt: storeTime(retryAt), view: readView(lease !== undefined) });
    try {
      if (!enabled()) return result("disabled");
      const catalogKey = deps.mode === "catalog-jobicy" ? deps.permit.catalogKey : deps.owner();
      if (typeof catalogKey !== "string" || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/iu.test(catalogKey)) return result("denied");
      if (deps.mode !== "catalog-jobicy") {
        const who = await bounded(clock, signal, STORE_MS, deps.identity);
        if (who.kind !== "value" || who.value?.authenticated !== true ||
            who.value.ownerKey !== catalogKey || who.value.user?.id !== catalogKey) return result("denied");
      }
      if (!enabled() || signal.aborted) return result("disabled");
      const call = deps.store();
      store = call;
      if (!enabled()) return result("disabled");
      const read = await bounded(clock, signal, STORE_MS, () => call.read(SCOPE));
      if (read.kind !== "value" || read.value.kind !== "snapshot") return result("blocked", "snapshot_unavailable");
      prior = read.value;
      const preflightNow = clock.wall();
      if (!validNow(preflightNow)) return result("blocked", "invalid_clock");
      held = currentProjection(preflightNow, prior).retained;
      if ((prior.freshness !== "unavailable" && (!held || !prior.latestAttempt)) ||
          (prior.freshness === "unavailable" && (prior.fence !== null || prior.jobs !== null || prior.fetchedAt !== null))) {
        return result("blocked", "invalid_snapshot");
      }
      if (!enabled() || signal.aborted) return result("disabled");
      if (prior.cooldownActive) return result("blocked", "cooldown", prior.retryAt);
      if (prior.latestAttempt?.outcome === "running") return result("blocked", "pending");
      if (prior.latestAttempt?.outcome === "interrupted") return result("interrupted", "needs_reconciliation");
      if (prior.latestAttempt && !FINISHED_ATTEMPTS.has(prior.latestAttempt.outcome)) return result("blocked", "attempt_unconfirmed");

      const claimed = await bounded(clock, signal, STORE_MS, () => call.claim(SCOPE));
      if (claimed.kind !== "value") return result("interrupted", "claim_unconfirmed");
      if (claimed.value.kind !== "granted") return result("blocked", claimed.value.reason, claimed.value.retryAt);
      lease = claimed.value.lease;
      if (!exactLease(lease)) return result("interrupted", "invalid_lease");
      const granted = lease;
      const started = clock.monotonic();
      let next = started;
      let cursor: string | null = null;
      const seen = new Set<string>();
      const rows: unknown[] = [];
      let pages = 0;
      let invalid = 0;
      let attempt: SourceCompletion = { outcome: "aborted" };
      let reason: string | null = null;
      let deadline = started + PASS_MS;

      for (let n = 0; n < maxPages; n++) {
        if (!enabled()) return result("interrupted", "disabled_during_pass");
        if (signal.aborted) break;
        const delay = next - clock.monotonic();
        if (delay > 0) {
          const wait = await bounded(clock, signal, deadline - clock.monotonic(), (s) => clock.wait(delay, s));
          if (wait.kind !== "value" || clock.monotonic() < next) { reason = "pacing_interrupted"; break; }
        }
        if (!enabled()) return result("interrupted", "disabled_during_pass");
        const beforeReserve = clock.monotonic();
        if (!Number.isFinite(beforeReserve) || deadline - beforeReserve < 1) { reason = "time_budget"; break; }
        const reserved = await bounded(clock, signal, Math.min(STORE_MS, deadline - beforeReserve), () => call.reserve(granted));
        if (reserved.kind !== "value" || reserved.value.kind !== "reserved") return result("interrupted", "permit_unavailable");
        if (!enabled()) return result("interrupted", "disabled_during_pass");
        if (signal.aborted) break;
        const permit = reserved.value;
        if (permit.attempt !== n + 1 || storeTime(permit.reservedAt) === null || storeTime(permit.leaseUntil) !== storeTime(granted.leaseUntil) ||
            Date.parse(permit.reservedAt) < Date.parse(granted.startedAt)) return result("interrupted", "invalid_permit");
        // Conservative bound anchored to the database interval, not app wall-clock skew.
        deadline = Math.min(deadline, beforeReserve + Date.parse(permit.leaseUntil) - Date.parse(permit.reservedAt) - FINISH_MARGIN_MS);
        const dispatch = clock.monotonic();
        const left = deadline - dispatch;
        if (!Number.isFinite(left) || left < MIN_REQUEST_MS) { reason = "lease_budget"; break; }
        next = dispatch + 1000;
        const sentCursor: string | null = cursor;
        const page: Step<JobicyStage3Reply> = await bounded<JobicyStage3Reply>(clock, signal, Math.min(CALL_MS, left), (s) => {
          if (!enabled() || s.aborted) return Promise.reject(new Error("disabled"));
          return deps.request({ scope: SCOPE, query: Object.freeze({ ...QUERY, cursor: sentCursor }), signal: s });
        });
        if (page.kind !== "value") { reason = page.kind; attempt = { outcome: page.kind === "aborted" ? "aborted" : pages ? "partial" : "outage" }; break; }
        const received: JobicyStage3Reply = page.value;
        if (!record(received) || !sameCanonicalScope(received.scope) || received.cursor !== sentCursor ||
            typeof received.httpStatus !== "number" || !Number.isInteger(received.httpStatus) || received.httpStatus < 100 || received.httpStatus > 599) {
          reason = "invalid_receipt"; attempt = { outcome: pages ? "partial" : "outage" }; break;
        }
        const after = retryDelay(received.retryAfter, clock.wall());
        if (received.httpStatus === 429 || (received.httpStatus === 503 && after !== null)) {
          reason = "provider_throttle"; attempt = { outcome: "backoff", retryAfterMs: after }; break;
        }
        const decoded: ReturnType<typeof pageOf> = received.httpStatus === 200 ? pageOf(received.body) : null;
        if (!decoded || clock.monotonic() >= deadline) {
          reason = decoded ? "time_budget" : "invalid_page";
          attempt = { outcome: pages ? "partial" : "outage" }; break;
        }
        pages++;
        for (const raw of decoded.jobs) {
          try {
            if (deps.mode !== "synthetic" && record(raw) && typeof raw.jobTitle === "string" &&
                raw.jobTitle.trim() && !deps.include(raw)) continue;
            const row = deps.normalizeRow(raw);
            if (!record(row)) { invalid++; continue; }
            rows.push(row);
          } catch { invalid++; }
        }
        if (invalid) { reason = "invalid_rows"; attempt = { outcome: "partial" }; break; }
        if (decoded.next === null) { attempt = { outcome: "complete", jobs: [] }; break; }
        if (seen.has(decoded.next)) { reason = "cursor_repeated"; attempt = { outcome: "partial" }; break; }
        seen.add(decoded.next);
        cursor = decoded.next;
        attempt = { outcome: "partial" };
        reason = "page_budget";
      }

      if (!enabled()) return result("interrupted", "disabled_during_pass");
      if (attempt.outcome !== "backoff" && attempt.outcome !== "aborted" &&
          (signal.aborted || clock.monotonic() >= deadline)) {
        attempt = { outcome: signal.aborted ? "aborted" : pages ? "partial" : "outage" };
        reason = signal.aborted ? "aborted" : "time_budget";
      }
      const now = clock.wall();
      if (!validNow(now)) return result("interrupted", "invalid_clock");
      const projection = currentProjection(now, prior, pages ? {
        fetchedAt: new Date(now).toISOString(),
        feed: { outcome: attempt.outcome === "complete" ? "complete" : "partial", records: rows, pages, invalid,
          failure: attempt.outcome === "complete" ? null : { code: reason ?? attempt.outcome } },
      } : undefined);
      if (projection.retained) held = projection.retained;
      else if (projection.outcome !== "complete") held = null;
      if (attempt.outcome === "complete") {
        if (projection.publish) attempt = { outcome: "complete", jobs: projection.publish.jobs };
        else { attempt = { outcome: "partial" }; reason = projection.issue ?? "invalid_projection"; }
      }

      if (!enabled()) return result("interrupted", "disabled_during_pass");
      const finished = await bounded(clock, new AbortController().signal, STORE_MS, () => call.finish(granted, attempt));
      if (finished.kind !== "value" || finished.value.kind !== "recorded" || finished.value.outcome !== attempt.outcome ||
          finished.value.published !== (attempt.outcome === "complete") || storeTime(finished.value.recordedAt) === null) {
        return result("interrupted", "finish_unconfirmed");
      }
      return attempt.outcome === "complete" && projection.publish ? {
        attempt: "complete", reason: null, retryAt: storeTime(finished.value.retryAt),
        view: { freshness: "fresh", fence: granted.fence, snapshotAt: storeTime(finished.value.recordedAt), jobs: projection.publish.jobs },
      } : result(attempt.outcome, reason, finished.value.retryAt);
    } catch { return result(lease ? "interrupted" : "blocked", "unavailable"); }
  };
}
