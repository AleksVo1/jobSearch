import {
  PILOT_FILTERS, PILOT_SOURCES,
  type PilotFilter, type PilotPreview, type PilotReader, type PilotScope, type PilotSource,
} from "./types";
import { projectPilotResult, unavailablePilot } from "./project";

const OWNER_ID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/u;
const LOOPBACK = new Set(["127.0.0.1", "localhost", "[::1]"]);
const PARAMETERS = new Set(["source", "country", "filter"]);
const REQUEST_BUDGET_MS = 2_000;
const LOCAL_POST_BUDGET_MS = 24_000;
const RESPONSE_HEADERS = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
};

interface PilotIdentity {
  authenticated: boolean;
  ownerKey: string;
  user: { id: string } | null;
}
export interface PilotAccessDependencies {
  environment: () => Readonly<Record<string, string | undefined>>;
  identity: () => Promise<PilotIdentity>;
  now?: () => number;
  budgetMs?: number; // Offline harness can inject a smaller bound. Not a request or runtime knob.
}

interface PilotDependencies extends PilotAccessDependencies {
  readers?: Readonly<Partial<Record<PilotSource, PilotReader>>>;
}

type InterruptedPilot = "timeout" | "outage";
interface PilotAuthorizedRequest {
  url: URL;
  request: Request;
  signal: AbortSignal;
  now: () => number;
  onFailure: (handler: (issue: InterruptedPilot) => Response) => void;
}

function configuredOwner(env: Readonly<Record<string, string | undefined>>) {
  const owner = env.JOB_SEARCH_LOCAL_SOURCE_PILOT_OWNER;
  return env.NODE_ENV === "development" && !env.VERCEL && !env.VERCEL_ENV &&
    env.JOB_SEARCH_LOCAL_SOURCE_PILOT === "true" && owner && OWNER_ID.test(owner) ? owner : null;
}
function queryScope(url: URL): PilotScope | null {
  if (url.search.length > 256) return null;
  for (const key of url.searchParams.keys()) {
    if (!PARAMETERS.has(key) || url.searchParams.getAll(key).length !== 1) return null;
  }
  const source = url.searchParams.get("source");
  const country = url.searchParams.get("country") ?? "UA";
  const filter = url.searchParams.get("filter") ?? "qa";
  if (!PILOT_SOURCES.some((value) => value === source) || country !== "UA" ||
      !PILOT_FILTERS.some((value) => value === filter)) return null;
  return Object.freeze({ source: source as PilotSource, country, filter: filter as PilotFilter });
}
export function pilotJson(body: object, status: number, extra: HeadersInit = {}) {
  const headers = new Headers(RESPONSE_HEADERS);
  new Headers(extra).forEach((value, name) => headers.set(name, value));
  return Response.json(body, { status, headers });
}
function previewResponse(value: PilotPreview, now: number) {
  const status = value.state === "backoff" ? 429 : value.state === "outage" ? 503 : 200;
  const delay = value.retryAt ? Math.ceil((Date.parse(value.retryAt) - now) / 1000) : 0;
  return pilotJson(value, status, value.issue === "backoff" && Number.isSafeInteger(delay) && delay > 0 ? { "Retry-After": String(delay) } : {});
}

type BoundedResult = { type: "response"; response: Response } | { type: "timeout" | "aborted" };
async function bounded(
  signal: AbortSignal, time: number, work: (signal: AbortSignal) => Promise<Response>,
): Promise<BoundedResult> {
  if (signal.aborted) return { type: "aborted" };
  const controller = new AbortController();
  let notify!: (result: BoundedResult) => void;
  const stopped = new Promise<BoundedResult>((resolve) => { notify = resolve; });
  const abort = () => { notify({ type: "aborted" }); controller.abort(); };
  const timer = setTimeout(() => { notify({ type: "timeout" }); controller.abort(); }, time);
  signal.addEventListener("abort", abort, { once: true });
  try {
    // Race handles a noncooperative reader's late rejection without applying its response.
    const completed: Promise<BoundedResult> = Promise.resolve()
      .then(() => work(controller.signal))
      .then((response) => ({ type: "response", response }));
    return await Promise.race([stopped, completed]);
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", abort);
  }
}

type PilotMethod = { method: "GET" } | {
  method: "POST"; enabled: (environment: Readonly<Record<string, string | undefined>>) => boolean;
};

// Only the hosted, server-supplied Jobicy capability can opt in to signed-in
// reads. It cannot authorize a write or widen the other provider endpoints.
type HostAccess = string | Readonly<{ audience: "signed-in" }>;
export type JobicyHostGate = (url: URL, method: "GET" | "POST") => HostAccess | null;
export function createPrivateSourcePilotHandler(
  deps: PilotAccessDependencies, execute: (context: PilotAuthorizedRequest) => Promise<Response>,
  operation: PilotMethod = { method: "GET" },
  jobicyHost?: JobicyHostGate,
) {
  const now = deps.now ?? Date.now;
  const limit = operation.method === "POST" ? LOCAL_POST_BUDGET_MS : REQUEST_BUDGET_MS;
  const budget = deps.budgetMs ?? limit;
  if (!Number.isInteger(budget) || budget < 1 || budget > limit) {
    throw new RangeError("Invalid pilot request budget");
  }

  return async function handle(request: Request): Promise<Response> {
    let access: HostAccess | null;
    const url = new URL(request.url);
    try {
      if (jobicyHost) {
        access = jobicyHost(url, operation.method);
      } else {
        const env = deps.environment();
        if (!LOOPBACK.has(url.hostname) || (operation.method === "POST" && !operation.enabled(env))) {
          return pilotJson({ code: "not_found" }, 404);
        }
        access = configuredOwner(env);
      }
    } catch {
      return pilotJson({ code: "not_found" }, 404);
    }
    const sharedRead = operation.method === "GET" && typeof access === "object" && access?.audience === "signed-in";
    const allowedOwner = typeof access === "string" && OWNER_ID.test(access) ? access : null;
    if (!sharedRead && !allowedOwner) return pilotJson({ code: "not_found" }, 404);

    let failureResponse: (issue: InterruptedPilot) => Response = () => pilotJson({ code: "unavailable" }, 503);
    try {
      const task = await bounded(request.signal, budget, async (signal) => {
        const identity = await deps.identity();
        if (signal.aborted) return pilotJson({ code: "request_aborted" }, 408);
        if (!identity.authenticated || !identity.user) return pilotJson({ code: "auth_required" }, 401);
        // On this repository base getCurrentIdentity returns ownerKey = verified user.id.
        if (identity.user.id !== identity.ownerKey ||
            (sharedRead ? !OWNER_ID.test(identity.user.id) : identity.user.id !== allowedOwner)) {
          return pilotJson({ code: "not_found" }, 404);
        }
        if (request.method !== operation.method) return pilotJson({ code: "method_not_allowed" }, 405, { Allow: operation.method });
        return execute({ url, request, signal, now, onFailure: (handle) => { failureResponse = handle; } });
      });
      if (task.type === "response") return task.response;
      if (task.type === "aborted") return pilotJson({ code: "request_aborted" }, 408);
      return failureResponse("timeout");
    } catch {
      return failureResponse("outage");
    }
  };
}

export function createSourcePilotHandler(deps: PilotDependencies) {
  return createPrivateSourcePilotHandler(deps, async ({ url, signal, now, onFailure }) => {
    const scope = queryScope(url);
    if (!scope) return pilotJson({ code: "invalid_scope" }, 400);
    onFailure((issue) => previewResponse(unavailablePilot(scope, issue), now()));
    const reader = deps.readers?.[scope.source];
    if (!reader) return previewResponse(unavailablePilot(scope, "reader_not_configured"), now());
    const raw = await reader(scope, signal);
    if (signal.aborted) return pilotJson({ code: "request_aborted" }, 408);
    const completedAt = now();
    return previewResponse(projectPilotResult(scope, raw, completedAt), completedAt);
  });
}
