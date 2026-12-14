import "server-only";

import type { JobicySnapshotView } from "../../../features/vacancies/jobicy-snapshot-view";
import type { PilotAccessDependencies } from "../external-source-pilot/handler";
import { createJobicyPilotRoutes, type JobicyPilotBindings } from "./jobicy-pilot-routes";
import { composeJobicyPilotRuntime } from "./jobicy-pilot-compose";
import { createJobicyUtcReadSession } from "./jobicy-utc-read-session";
import { getJobicyDisposableRequest } from "./jobicy-disposable-request-context";

const OWNER_ID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/u;
const LOOPBACK = new Set(["127.0.0.1", "localhost", "[::1]"]);
const MAX_WITNESS_MS = 20 * 60_000;
const READ_BUDGET_MS = 2_000;
type Identity = Awaited<ReturnType<PilotAccessDependencies["identity"]>>;
type Holder = Parameters<typeof createJobicyUtcReadSession>[0];
type Writer = NonNullable<Parameters<typeof composeJobicyPilotRuntime>[0]["refresh"]>;

export type JobicyDisposableGrant = Readonly<{
  mode: "disposable-local";
  origin: string;
  ownerKey: string;
  expiresAt: number;
  // Trusted server harness attestation, not inferred from URL/Origin/cookies or environment alone.
  preflight: Readonly<{ roles: "verified-local-only"; timezone: "UTC"; transport: "fixture-only" }>;
  read: Readonly<{ readerRole: string; dedicatedConnection: NonNullable<Holder["dedicatedConnection"]> }>;
  write: Readonly<Pick<Writer, "database" | "clock" | "fetchPage">>;
}>;

const off = Object.freeze({ snapshot: null, allowRefresh: false, allowDetails: false });
type View = Readonly<{ snapshot: JobicySnapshotView | null; allowRefresh: boolean; allowDetails: boolean }>;
const stopped = { attempt: "disabled", reason: null, retryAt: null,
  view: { freshness: "unavailable", fence: null, snapshotAt: null, jobs: null } } as const;

function ownOrigin(raw: string) {
  try {
    const origin = new URL(raw);
    return origin.protocol === "http:" && origin.origin === raw && !!origin.port && LOOPBACK.has(origin.hostname) ? origin : null;
  } catch { return null; }
}

export async function readJobicyView(work: (signal: AbortSignal) => Promise<View | null>): Promise<View> {
  const control = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return (await Promise.race([Promise.resolve().then(() => work(control.signal)), new Promise<View>(resolve => {
      timer = setTimeout(() => { control.abort(); resolve(off); }, READ_BUDGET_MS);
    })])) ?? off;
  } catch { return off; }
  finally { clearTimeout(timer); control.abort(); }
}

export function createJobicyLocalMount(access: PilotAccessDependencies) {
  const now = access.now ?? Date.now;
  const legacy = createJobicyPilotRoutes(access);

  function active(grant: JobicyDisposableGrant | undefined) {
    try {
      const env = access.environment();
      const remaining = grant ? grant.expiresAt - now() : NaN;
      return env.NODE_ENV === "development" && !env.VERCEL && !env.VERCEL_ENV &&
        env.JOB_SEARCH_LOCAL_JOBICY_MOUNT === "synthetic" && env.JOB_SEARCH_LOCAL_SOURCE_PILOT === "true" &&
        grant?.mode === "disposable-local" && getJobicyDisposableRequest() === grant && OWNER_ID.test(grant.ownerKey) &&
        grant.ownerKey === env.JOB_SEARCH_LOCAL_SOURCE_PILOT_OWNER && Number.isFinite(remaining) &&
        remaining > 0 && remaining <= MAX_WITNESS_MS &&
        grant.preflight.roles === "verified-local-only" && grant.preflight.timezone === "UTC" &&
        grant.preflight.transport === "fixture-only" && typeof grant.read?.readerRole === "string" &&
        typeof grant.read.dedicatedConnection === "function" && typeof grant.write?.database === "function" &&
        typeof grant.write.fetchPage === "function" && typeof grant.write.clock?.wall === "function" &&
        typeof grant.write.clock.monotonic === "function" && typeof grant.write.clock.timer === "function" &&
        typeof grant.write.clock.wait === "function" && ownOrigin(grant.origin) !== null;
    } catch { return false; }
  }

  function mayRefresh(grant: JobicyDisposableGrant) {
    try { return active(grant) && access.environment().JOB_SEARCH_LOCAL_JOBICY_REFRESH === "true"; }
    catch { return false; }
  }

  function requestScope(grant: JobicyDisposableGrant) {
    const enabled = () => active(grant);
    let actor: Promise<Identity> | undefined;
    const identity = () => (actor ??= access.identity());
    let ports: Promise<JobicyPilotBindings | null> | undefined;

    function authorized() {
      if (!enabled()) return Promise.resolve(null);
      return ports ??= identity().then(current => {
        if (!enabled() || current.authenticated !== true || current.ownerKey !== grant.ownerKey ||
            current.user?.id !== grant.ownerKey) return null;
        const withUtcReadSession = createJobicyUtcReadSession({
          mode: "synthetic", authorized: enabled, readerRole: () => grant.read.readerRole,
          dedicatedConnection: grant.read.dedicatedConnection,
        });
        const mounted = composeJobicyPilotRuntime({
          configuredOwner: () => grant.ownerKey, identity, now,
          read: { enabled, withUtcReadSession },
          refresh: { ...grant.write, mode: "synthetic", enabled: () => mayRefresh(grant) },
        });
        return { list: mounted.list, detail: mounted.detail, async refresh(signal: AbortSignal) {
          // A failed/revoked read-role witness must not reach the writer or fake provider.
          let attested = false;
          await withUtcReadSession(async () => { attested = true; });
          return attested && mayRefresh(grant) && !signal.aborted ? mounted.refresh(signal) : stopped;
        } };
      }).catch(() => null);
    }

    const binding: JobicyPilotBindings = {
      async list(signal) {
        if (signal.aborted) return { kind: "off" };
        const ports = await authorized();
        if (!ports || !enabled() || signal.aborted) return { kind: "off" };
        const result = await ports.list(signal);
        return enabled() && !signal.aborted ? result : { kind: "off" };
      },
      async detail(selection, signal) {
        if (signal.aborted) return { kind: "off" };
        const ports = await authorized();
        if (!ports || !enabled() || signal.aborted) return { kind: "off" };
        const result = await ports.detail(selection, signal);
        return enabled() && !signal.aborted ? result : { kind: "off" };
      },
      async refresh(signal) {
        if (!mayRefresh(grant) || signal.aborted) return stopped;
        const ports = await authorized();
        return ports && mayRefresh(grant) && !signal.aborted ? ports.refresh(signal) : stopped;
      },
    };
    return { identity, binding };
  }

  function select(request: Request) {
    const grant = getJobicyDisposableRequest();
    if (!grant || !active(grant) || new URL(request.url).origin !== grant.origin) return legacy;
    const mounted = requestScope(grant);
    return createJobicyPilotRoutes({ ...access, identity: mounted.identity }, mounted.binding);
  }

  return Object.freeze({
    routes: Object.freeze({
      list: (request: Request) => select(request).list(request),
      details: (request: Request) => select(request).details(request),
      refresh: (request: Request) => select(request).refresh(request),
    }),
    async vacancies(readHost: () => Promise<string | null>): Promise<View> {
      const grant = getJobicyDisposableRequest();
      if (!grant || !active(grant)) return off;
      const origin = ownOrigin(grant.origin);
      if (!origin) return off;
      return readJobicyView(async signal => {
        if (await readHost() !== origin.host || !active(grant) || signal.aborted) return off;
        const scope = requestScope(grant);
        const value = await scope.binding.list(signal);
        if (!active(grant) || signal.aborted || value.kind === "off" || value.kind === "denied") return off;
        return jobicySnapshotView(value, mayRefresh(grant));
      });
    },
  });
}

export function jobicySnapshotView(value: Awaited<ReturnType<JobicyPilotBindings["list"]>>, allowRefresh: boolean): View {
  if (value.kind === "off" || value.kind === "denied") return off;
  if (value.kind === "unavailable") {
    return { snapshot: { kind: "unavailable" }, allowRefresh: value.reason !== "reader_not_configured" && allowRefresh, allowDetails: false };
  }
  const rows: Extract<JobicySnapshotView, { kind: "ready" }>["rows"][number][] = [];
  for (const row of value.rows) {
    if (row.job.source !== "jobicy" || row.job.attribution.label !== "Jobicy" ||
        row.job.attribution.distribution !== "first_party_private") {
      return { snapshot: { kind: "unavailable" }, allowRefresh: false, allowDetails: false };
    }
    rows.push({ state: row.state, job: { ...row.job, attribution: { label: "Jobicy", distribution: "first_party_private" } } });
  }
  // The separately gated click path uses the exact current fence. RSC
  // never eagerly reads individual bodies or follows provider URLs.
  return { snapshot: { ...value, rows }, allowRefresh: allowRefresh, allowDetails: true };
}
