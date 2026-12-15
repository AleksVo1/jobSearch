import "server-only";
import { X509Certificate } from "node:crypto";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import type { JobicyHostGate, PilotAccessDependencies } from "../external-source-pilot/handler";
import { createSourceRefreshStore } from "../../services/external-source-refresh-store";
import { withJobicyDetailPublication } from "../../services/jobicy-detail-publication";
import { createJobicyPayloadProjection } from "./jobicy-payload";
import { composeJobicyPilotRuntime } from "./jobicy-pilot-compose";
import { createJobicyPilotRoutes, type JobicyPilotBindings } from "./jobicy-pilot-routes";
import { createJobicyPostgresReadPorts } from "./jobicy-postgres-read";
import { createOwnedJobicyRefresh } from "./jobicy-refresh";
import { createJobicyTransport } from "./jobicy-transport";
import { createJobicyUtcReadSession } from "./jobicy-utc-read-session";
import { jobicySnapshotView, readJobicyView } from "./jobicy-pilot-local-mount";

const READER = "jobsearch_jobicy_reader";
const WRITER = "jobsearch_jobicy_writer";
const SHARED_READER = "jobsearch_jobicy_shared_reader";
// postgres-js supplies TLS SNI for DNS names, but not for IP literals.
const HOSTED_DB_DNS = /^(?=.{3,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])$/u;
const OWNER_ID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/u;
const SCOPE = { provider: "jobicy", country: "UA", filter: "qa", version: 1 } as const;
const QA_TITLE = /(?:^|[^\p{L}\p{N}])(?:s?qa|aqa|qc|sdet|tester|engineer in test|quality (?:assurance|engineer|analyst|control)|test(?:ing)? (?:automation|engineer|analyst|lead|manager|specialist)|automation test(?:ing)?|тестувальни\p{L}*|тестування)(?![\p{L}\p{N}])/iu;
type Connection = ReturnType<typeof connect>;
type Database = Pick<Connection, "execute" | "transaction">;
type Dependencies = {
  database: (url: string, ca: string | undefined) => Database;
  fetchPage: Parameters<typeof createJobicyTransport>[0];
};
type Identity = Awaited<ReturnType<PilotAccessDependencies["identity"]>>;
type Prior = Extract<Awaited<ReturnType<ReturnType<typeof createSourceRefreshStore>["read"]>>, {kind: "snapshot"}>;

function connect(url: string, ca: string | undefined) {
  return drizzle(postgres(url, {
    max: 1, prepare: false, ssl: { rejectUnauthorized: true, ...(ca ? { ca } : {}) }, connect_timeout: 1, idle_timeout: 10,
    connection: { statement_timeout: 1000, lock_timeout: 500, idle_in_transaction_session_timeout: 1500,
      timezone: "UTC", datestyle: "ISO, YMD", application_name: "jobsearch_jobicy" },
  }));
}
const clients = new Map<string, Connection>();
const defaults: Dependencies = {
  database(url, ca) {
    const key = JSON.stringify([url, ca]);
    let db = clients.get(key);
    if (!db) { db = connect(url, ca); clients.set(key, db); }
    return db;
  },
  fetchPage: (url, init) => fetch(url, init),
};

function dbTarget(raw: string | undefined, role: string) {
  if (!raw) return null;
  const url = new URL(raw);
  // A pooler tenant suffix is allowed; the actual SQL session identity is checked separately.
  const tenant = url.username.split(".");
  return (url.protocol === "postgresql:" || url.protocol === "postgres:") && HOSTED_DB_DNS.test(url.hostname) && !url.search &&
    !url.hash && url.password && /^\/[a-zA-Z0-9_-]+$/u.test(url.pathname) && tenant[0] === role &&
    (tenant.length === 1 || (tenant.length === 2 && /^[a-z0-9-]+$/u.test(tenant[1])))
    ? [url.host, url.pathname, tenant[1] ?? ""].join("|") : null;
}

function trustedCa(raw: string | undefined) {
  if (raw === undefined) return undefined;
  const pem = raw.trim().replaceAll("\r\n", "\n");
  if (pem.length > 8192 || !/^-----BEGIN CERTIFICATE-----\n[A-Za-z0-9+/=\n]+\n-----END CERTIFICATE-----$/u.test(pem)) {
    throw new Error("invalid_jobicy_ca");
  }
  const cert = new X509Certificate(pem);
  const since = Date.parse(cert.validFrom), until = Date.parse(cert.validTo), now = Date.now();
  if (!cert.ca || !Number.isFinite(since) || !Number.isFinite(until) || since > now || until <= now) {
    throw new Error("invalid_jobicy_ca");
  }
  return cert.toString();
}

function settings(env: ReturnType<PilotAccessDependencies["environment"]>) {
  const { JOBICY_MODE: mode, JOBICY_OWNER_ID: owner, JOBICY_ORIGIN: origin,
    JOBICY_READER_URL: reader, JOBICY_WRITER_URL: writer, JOBICY_READ_AUDIENCE: audience,
    JOBICY_SHARED_READER_URL: sharedReader } = env;
  if (env.NODE_ENV !== "production" || env.VERCEL !== "1" || !owner || !OWNER_ID.test(owner) || !reader || !origin) return null;
  const preview = env.VERCEL_ENV === "preview" && origin !== "https://job-searches.vercel.app" &&
    [env.VERCEL_URL, env.VERCEL_BRANCH_URL].some(host => host && /^[a-z0-9-]+\.vercel\.app$/u.test(host) &&
      origin === "https://" + host);
  const prod = env.VERCEL_ENV === "production" && origin === "https://job-searches.vercel.app";
  if ((!preview && !prod) || !(mode === "read" || (preview && mode === "preview-smoke") || (prod && mode === "manual"))) return null;
  const target = dbTarget(reader, READER);
  if (!target || (mode !== "read" && (!writer || dbTarget(writer, WRITER) !== target))) return null;
  if (audience !== undefined && audience !== "owner" && audience !== "signed-in") return null;
  const shared = audience === "signed-in";
  if (shared && (!sharedReader || dbTarget(sharedReader, SHARED_READER) !== target)) return null;
  return { owner, origin, reader, writer: mode === "read" ? null : writer, mode,
    sharedReader: shared ? sharedReader : null, ca: trustedCa(env.JOBICY_DB_CA_PEM) };
}

const clock = {
  monotonic: () => performance.now(), wall: Date.now,
  timer: (ms: number, stop: () => void) => { const t = setTimeout(stop, ms); return () => clearTimeout(t); },
  wait: (ms: number, signal: AbortSignal) => new Promise<void>((resolve, reject) => {
    if (signal.aborted) return reject(signal.reason);
    const abort = () => { clearTimeout(timer); reject(signal.reason); };
    const timer = setTimeout(() => { signal.removeEventListener("abort", abort); resolve(); }, Math.ceil(ms) + 1);
    signal.addEventListener("abort", abort, { once: true });
  }),
};

const unavailable = {
  attempt: "blocked", reason: "unavailable", retryAt: null,
  view: { freshness: "unavailable", fence: null, snapshotAt: null, jobs: null },
} as const;

/** Request-scoped server mount. Pages, list and details have only the reader; refresh is an explicit POST. */
export function hostedJobicy(access: PilotAccessDependencies, io: Dependencies = defaults) {
  const configured = () => { try { return settings(access.environment()); } catch { return null; } };
  const cfg = configured();
  if (!cfg) return null;
  const started = clock.monotonic();
  const enabled = () => {
    const current = configured();
    return current?.owner === cfg.owner && current.origin === cfg.origin && current.mode === cfg.mode &&
      current.reader === cfg.reader && current.writer === cfg.writer && current.sharedReader === cfg.sharedReader && current.ca === cfg.ca;
  };
  const owner = () => enabled() ? cfg.owner : null;
  let verified: Promise<Identity> | undefined;
  const identity = () => verified ??= access.identity();
  const isOwner = (actor: Identity) =>
    actor.authenticated && actor.user?.id === cfg.owner && actor.ownerKey === cfg.owner;
  const withOwnerReadSession = createJobicyUtcReadSession({
    mode: "owned-jobicy", authorized: enabled, readerRole: () => READER,
    dedicatedConnection: () => io.database(cfg.reader, cfg.ca),
  });
  const sharedUrl = cfg.sharedReader;
  const reader = composeJobicyPilotRuntime({
    identity, now: Date.now, configuredOwner: owner,
    read: sharedUrl ? {
      enabled, audience: "signed-in", withUtcReadSession: createJobicyUtcReadSession({
        mode: "shared-jobicy", authorized: enabled, readerRole: () => SHARED_READER,
        dedicatedConnection: () => io.database(sharedUrl, cfg.ca),
      }),
    } : { enabled, withUtcReadSession: withOwnerReadSession },
  });
  const bindings: JobicyPilotBindings = {
    list: reader.list, detail: reader.detail,
    async refresh(signal) {
      const writer = cfg.writer;
      if (!writer || !enabled() || signal.aborted) return unavailable;
      const actor = await identity();
      if (!enabled() || !isOwner(actor)) return unavailable;

      // Consume the owner-bound preflight from the restricted reader, never the writer's connection.
      let prior: Prior | undefined;
      await withOwnerReadSession(async ({ database }) => {
        if (signal.aborted || !enabled()) return;
        const ports = createJobicyPostgresReadPorts({ enabled, configuredOwner: owner,
          verifiedIdentity: () => actor, database: () => database });
        const snapshot = await ports.snapshot.read(SCOPE);
        if (snapshot.kind === "snapshot") prior = snapshot;
      });
      // Reserve 4 s of the route's 24 s handler budget for fenced finish / response.
      const remaining = Math.floor(20_000 - (clock.monotonic() - started));
      if (!prior || signal.aborted || !enabled() || remaining < 2_000) return unavailable;
      const budget = AbortSignal.any([signal, AbortSignal.timeout(remaining)]);
      const database = () => io.database(writer, cfg.ca);
      const payload = createJobicyPayloadProjection("owned-jobicy");
      const base = createSourceRefreshStore({ database, enabled, ownedJobicy: { owner: cfg.owner, prior } });
      const store = withJobicyDetailPublication(base, {
        mode: "owned-jobicy", enabled, owner, identity, database, payload, now: Date.now,
      });
      const run = createOwnedJobicyRefresh({
        mode: "owned-jobicy", enabled, owner, identity, store: () => store, clock,
        request: createJobicyTransport(io.fetchPage, "owned-jobicy"), normalizeRow: payload.normalizeRow,
        pageLimit: cfg.mode === "preview-smoke" ? 1 : 3,
        include: raw => typeof raw.jobTitle === "string" && QA_TITLE.test(raw.jobTitle),
      });
      return run(budget);
    },
  };
  const gate: JobicyHostGate = (url, method) => {
    if (url.origin !== cfg.origin || !enabled()) return null;
    if (method === "GET" && sharedUrl) return { audience: "signed-in" };
    return method === "GET" || cfg.writer ? cfg.owner : null;
  };
  return {
    routes: createJobicyPilotRoutes({ ...access, identity }, bindings, gate),
    vacancies: (readHost: () => Promise<string | null>) => readJobicyView(async signal => {
      if (!enabled() || await readHost() !== new URL(cfg.origin).host || signal.aborted) return null;
      const value = await bindings.list(signal);
      const mayRefresh = !!cfg.writer && value.kind !== "off" && value.kind !== "denied" && isOwner(await identity());
      return enabled() && !signal.aborted ? jobicySnapshotView(value, mayRefresh) : null;
    }),
  };
}
