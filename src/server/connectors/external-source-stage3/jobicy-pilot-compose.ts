import "server-only";
import { createSourceRefreshStore } from "../../services/external-source-refresh-store";
import { withJobicyDetailPublication } from "../../services/jobicy-detail-publication";
import { canReadJobicy, createJobicyCacheRead, type JobicyReadAudience, type JobicyReadTiming } from "./jobicy-cache-read";
import { createJobicyPayloadProjection } from "./jobicy-payload";
import type { JobicyPilotBindings } from "./jobicy-pilot-routes";
import { createJobicyPostgresReadPorts } from "./jobicy-postgres-read";
import { createJobicyFixtureRefresh } from "./jobicy-refresh";
import { createJobicyTransport } from "./jobicy-transport";

const OWNER_ID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/u;
type Identity = Awaited<ReturnType<Parameters<typeof createJobicyCacheRead>[0]["identity"]>>;
type RefreshResult = Awaited<ReturnType<JobicyPilotBindings["refresh"]>>;
type ReadDatabase = ReturnType<Parameters<typeof createJobicyPostgresReadPorts>[0]["database"]>;
type ReadAuthority = {
  enabled?: () => boolean;
  audience?: JobicyReadAudience;
  // Approved holder pins an actual UTC session until this callback is done.
  // Two separate pooled calls, a timezone guess or a JavaScript Date are not a substitute.
  withUtcReadSession: (run: (session: Readonly<{ timezone: "UTC"; database: ReadDatabase }>) => Promise<void>) => Promise<void>;
};
type RefreshAuthority = {
  mode: "synthetic";
  enabled?: () => boolean;
  database: Parameters<typeof withJobicyDetailPublication>[1]["database"];
  clock: Parameters<typeof createJobicyFixtureRefresh>[0]["clock"];
  fetchPage: Parameters<typeof createJobicyTransport>[0];
};
type Options = {
  configuredOwner: () => string | null;
  // The same trusted request-resolved identity provider as the route gate.
  identity: () => Promise<Identity>;
  now: () => number;
  read?: ReadAuthority;
  refresh?: RefreshAuthority;
};
type Access = { kind: "off" | "denied" } | { kind: "authorized"; owner: string; identity: Readonly<Identity> };

function noRefresh(attempt: "disabled" | "denied" | "aborted"): RefreshResult {
  return { attempt, reason: null, retryAt: null, view: { freshness: "unavailable", fence: null, snapshotAt: null, jobs: null } };
}

/** Unreferenced factory for isolated composition. It creates no routes and has no default I/O. */
export function composeJobicyPilotRuntime(options: Options) {
  const on = (enable: (() => boolean) | undefined) => {
    try { return enable?.() === true; }
    catch { return false; }
  };
  const configuredOwner = () => {
    try {
      const id = options.configuredOwner();
      return typeof id === "string" && OWNER_ID.test(id) ? id : null;
    } catch { return null; }
  };
  async function authorize(
    enable: (() => boolean) | undefined, signal: AbortSignal, audience: JobicyReadAudience = "owner",
  ): Promise<Access> {
    if (!on(enable) || signal.aborted) return { kind: "off" };
    const owner = configuredOwner();
    if (!owner) return { kind: "denied" };
    try {
      const verified = await options.identity();
      if (!on(enable) || signal.aborted) return { kind: "off" };
      const id = verified?.user?.id;
      if (configuredOwner() !== owner || !id || !canReadJobicy(verified, owner, audience)) return { kind: "denied" };
      // Preserve the viewer. The configured operator only identifies the catalog.
      const identity = Object.freeze({ authenticated: true, ownerKey: verified.ownerKey, user: Object.freeze({ id }) });
      return { kind: "authorized", owner, identity };
    } catch { return { kind: "denied" }; }
  }

  async function throughRead<T>(signal: AbortSignal, run: (binder: ReturnType<typeof createJobicyCacheRead>) => Promise<T>) {
    const read = options.read;
    const access = await authorize(read?.enabled, signal, read?.audience);
    if (access.kind !== "authorized") return { status: access.kind } as const;
    if (!read || typeof read.withUtcReadSession !== "function") return { status: "unavailable" } as const;
    const enabled = () => !signal.aborted && on(read.enabled) && configuredOwner() === access.owner;
    let result: T | undefined;
    let entered = false;
    try {
      if (!enabled()) return { status: "off" } as const;
      await read.withUtcReadSession(async (session) => {
        if (entered) return; // do not reopen or replay a read
        entered = true;
        const database = session?.database;
        if (!enabled() || session?.timezone !== "UTC" || typeof database?.execute !== "function") return;
        const ports = createJobicyPostgresReadPorts({
          enabled, configuredOwner, audience: read.audience, verifiedIdentity: () => access.identity, database: () => database,
        });
        const binder = createJobicyCacheRead({
          ...ports, enabled, configuredOwner, audience: read.audience, identity: async () => access.identity, now: options.now,
        });
        result = await run(binder);
      });
    } catch { return { status: "unavailable" } as const; }
    if (!enabled()) return { status: "off" } as const;
    return result === undefined ? { status: "unavailable" } as const : { status: "ready", result } as const;
  }

  return Object.freeze({
    async list(signal, observe?: (timing: JobicyReadTiming) => void) {
      const out = await throughRead(signal, (binder) => binder.listWithTiming());
      if (out.status === "ready") {
        // Only release timing after the read transaction and final gate passed.
        if (out.result.timing) observe?.(out.result.timing);
        return out.result.view;
      }
      return out.status === "unavailable"
        ? { kind: "unavailable", reason: "reader_not_configured", retryAt: null } : { kind: out.status };
    },
    async detail(selection, signal) {
      const out = await throughRead(signal, (binder) => binder.detail(selection));
      return out.status === "ready" ? out.result : out.status === "unavailable"
        ? { kind: "unavailable", reason: "snapshot_unavailable" } : { kind: out.status };
    },
    async refresh(signal) {
      if (signal.aborted) return noRefresh("aborted");
      const refresh = options.refresh;
      if (!refresh || refresh.mode !== "synthetic" || typeof refresh.database !== "function" ||
          typeof refresh.fetchPage !== "function" || !refresh.clock) return noRefresh("disabled");
      const access = await authorize(refresh.enabled, signal);
      if (signal.aborted) return noRefresh("aborted");
      if (access.kind !== "authorized") return noRefresh(access.kind === "off" ? "disabled" : "denied");
      // Keep the authorization checks live without tying the writer flag to an
      // abort: Stage 3 can still finish a known fenced abort/backoff safely.
      const enabled = () => on(refresh.enabled) && configuredOwner() === access.owner;
      const identity = async () => access.identity;
      const payload = createJobicyPayloadProjection(); // one explicit refresh pass, never shared
      const base = createSourceRefreshStore({ enabled, database: refresh.database });
      const store = withJobicyDetailPublication(base, {
        mode: "synthetic", enabled, owner: configuredOwner, identity, database: refresh.database,
        payload, now: () => refresh.clock.wall(),
      });
      const run = createJobicyFixtureRefresh({
        mode: "synthetic", enabled, owner: configuredOwner, identity, store: () => store, clock: refresh.clock,
        request: createJobicyTransport(refresh.fetchPage), normalizeRow: payload.normalizeRow,
      });
      return run(signal);
    },
  } satisfies JobicyPilotBindings);
}
