import { createSourcePilotDetailHandler } from "../external-source-pilot/detail-handler";
import { createPrivateSourcePilotHandler, createSourcePilotHandler, pilotJson, type JobicyHostGate, type PilotAccessDependencies } from "../external-source-pilot/handler";
import { externalId } from "../external-source-stage2/shape";
import type { JobicyCacheDetail, JobicyCacheFeed } from "./jobicy-cache-read";
import type { createJobicyFixtureRefresh } from "./jobicy-refresh";

type RefreshOutcome = Awaited<ReturnType<ReturnType<typeof createJobicyFixtureRefresh>>>;
type Selection = Readonly<{ source: "jobicy"; externalId: string; fence: string }>;
export type JobicyPilotBindings = Readonly<{
  list: (signal: AbortSignal) => Promise<JobicyCacheFeed>;
  detail: (selection: Selection, signal: AbortSignal) => Promise<JobicyCacheDetail>;
  refresh: (signal: AbortSignal) => Promise<RefreshOutcome>;
}>;
type JobicyPilotHandlers = Readonly<Record<"list" | "details" | "refresh", (request: Request) => Promise<Response>>>;
const MAX_FENCE = BigInt("9223372036854775807");
const FIXED = Object.freeze({ source: "jobicy", country: "UA", filter: "qa", version: 1 });
const READ_KEYS = new Set(["source", "country", "filter"]);
const DETAIL_KEYS = new Set(["source", "id", "fence"]);
const notFound = () => pilotJson({ code: "not_found" }, 404);
const aborted = () => pilotJson({ code: "request_aborted" }, 408);

function permittedKeys(url: URL, names: ReadonlySet<string>) {
  return url.search.length <= 256 && [...url.searchParams.keys()].every((name) =>
    names.has(name) && url.searchParams.getAll(name).length === 1);
}

function exactScope(url: URL) {
  return permittedKeys(url, READ_KEYS) && url.searchParams.get("source") === "jobicy" &&
    (url.searchParams.get("country") ?? "UA") === "UA" && (url.searchParams.get("filter") ?? "qa") === "qa";
}

function selection(url: URL): Selection | null {
  if (!permittedKeys(url, DETAIL_KEYS) || url.searchParams.get("source") !== "jobicy") return null;
  const id = externalId(url.searchParams.get("id"), "jobicy");
  const fence = url.searchParams.get("fence");
  return id && fence && /^[1-9]\d{0,18}$/u.test(fence) && BigInt(fence) <= MAX_FENCE
    ? Object.freeze({ source: "jobicy", externalId: id, fence }) : null;
}

function retryAfter(retryAt: string | null, now: number): HeadersInit {
  if (!retryAt || !Number.isFinite(now)) return {};
  const seconds = Math.ceil((Date.parse(retryAt) - now) / 1000);
  return Number.isSafeInteger(seconds) && seconds > 0 ? { "Retry-After": String(seconds) } : {};
}

function feed(result: JobicyCacheFeed, now: number) {
  if (result.kind === "off" || result.kind === "denied") return notFound();
  if (result.kind === "ready") return pilotJson(result, 200);
  const backoff = result.reason === "backoff";
  return pilotJson(result, backoff ? 429 : 503, backoff ? retryAfter(result.retryAt, now) : {});
}

function details(result: JobicyCacheDetail) {
  if (result.kind === "off" || result.kind === "denied") return notFound();
  if (result.kind === "detail" || result.reason === "body_unavailable") return pilotJson(result, 200);
  const status = result.reason === "invalid_selection" ? 400 : result.reason === "not_listed" ? 404
    : result.reason === "snapshot_changed" ? 409 : 503;
  return pilotJson(result, status);
}

function sameOriginPost(request: Request, url: URL) {
  const site = request.headers.get("sec-fetch-site");
  return (url.protocol === "http:" || url.protocol === "https:") &&
    request.headers.get("origin") === url.origin && (site === null || site === "same-origin");
}

async function explicitEmptyPost(request: Request, url: URL, signal: AbortSignal) {
  const length = request.headers.get("content-length");
  if (url.search.length !== 0 || (length !== null && length !== "0") ||
      request.headers.has("transfer-encoding") || signal.aborted) return false;
  if (!request.body) return true;
  if (request.body.locked || request.bodyUsed) return false;

  // The Node adapter wraps even a bodyless POST in a Web Stream. Require
  // immediate EOF, not just Content-Length: 0. Never parse or buffer a body.
  const reader = request.body.getReader();
  let eof = false;
  const cancel = () => { if (!eof) void reader.cancel().catch(() => {}); };
  signal.addEventListener("abort", cancel, { once: true });
  try {
    if (signal.aborted) return false;
    eof = (await reader.read()).done;
    return eof && !signal.aborted;
  } catch { return false; }
  finally {
    signal.removeEventListener("abort", cancel);
    cancel();
    reader.releaseLock();
  }
}

function refreshResponse(result: RefreshOutcome, now: number) {
  const { attempt, reason, retryAt } = result;
  if (attempt === "disabled" || attempt === "denied") return notFound();
  // Return no listing, description, operational error details or partial private data.
  if (attempt === "complete" || attempt === "partial") return pilotJson({ scope: FIXED, attempt }, 200);
  if (attempt === "backoff" || (attempt === "blocked" &&
      (reason === "cooldown" || reason === "hourly_limit" || reason === "request_spacing"))) {
    return pilotJson({ scope: FIXED, attempt: "backoff" }, 429, retryAfter(retryAt, now));
  }
  if (attempt === "blocked" && (reason === "busy" || reason === "pending")) {
    return pilotJson({ scope: FIXED, attempt: "pending" }, 409);
  }
  if (attempt === "aborted") return aborted();
  return pilotJson({ scope: FIXED, attempt: "unconfirmed" }, 503);
}

/** Only approved server ports may be injected. There is no default database, transport or refresh implementation. */
export function createJobicyPilotRoutes(
  access: PilotAccessDependencies, bindings?: JobicyPilotBindings, jobicyHost?: JobicyHostGate,
): JobicyPilotHandlers {
  const legacyList = createSourcePilotHandler(access);
  const legacyDetails = createSourcePilotDetailHandler(access);
  const bound = bindings && typeof bindings.list === "function" &&
    typeof bindings.detail === "function" && typeof bindings.refresh === "function" ? bindings : null;
  const usesCachedDetails = (request: Request) => {
    const params = new URL(request.url).searchParams;
    return params.get("source") === "jobicy" && params.has("fence");
  };
  if (!bound) return Object.freeze({
    list: legacyList,
    details: (request: Request) => usesCachedDetails(request) ? Promise.resolve(notFound()) : legacyDetails(request),
    refresh: async () => notFound(),
  });

  const readList = createPrivateSourcePilotHandler(access, async ({ url, signal, now }) => {
    if (!exactScope(url)) return pilotJson({ code: "invalid_scope" }, 400);
    if (signal.aborted) return aborted();
    const value = await bound.list(signal);
    return signal.aborted ? aborted() : feed(value, now());
  }, { method: "GET" }, jobicyHost);
  const readDetails = createPrivateSourcePilotHandler(access, async ({ url, signal }) => {
    const key = selection(url);
    if (!key) return pilotJson({ code: "invalid_detail_selection" }, 400);
    if (signal.aborted) return aborted();
    const value = await bound.detail(key, signal);
    return signal.aborted ? aborted() : details(value);
  }, { method: "GET" }, jobicyHost);
  const refresh = createPrivateSourcePilotHandler(access, async ({ request, url, signal, now, onFailure }) => {
    if (!sameOriginPost(request, url)) return pilotJson({ code: "same_origin_required" }, 403);
    const empty = await explicitEmptyPost(request, url, signal);
    if (signal.aborted) return aborted();
    if (!empty) return pilotJson({ code: "bodyless_fixed_scope_required" }, 400);
    onFailure(() => pilotJson({ scope: FIXED, attempt: "unconfirmed" }, 503));
    const value = await bound.refresh(signal);
    return signal.aborted ? aborted() : refreshResponse(value, now());
  }, { method: "POST", enabled: env => env.JOB_SEARCH_LOCAL_JOBICY_REFRESH === "true" }, jobicyHost);

  return Object.freeze({
    list: (request: Request) => new URL(request.url).searchParams.get("source") === "jobicy"
      ? readList(request) : legacyList(request),
    details: (request: Request) => usesCachedDetails(request) ? readDetails(request) : legacyDetails(request),
    refresh,
  });
}
