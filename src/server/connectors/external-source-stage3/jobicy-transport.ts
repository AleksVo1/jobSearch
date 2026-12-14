const ENDPOINT = "https://jobicy.com/api/jobs";
const SCOPE = Object.freeze({ provider: "jobicy", country: "UA", filter: "qa", version: 1 } as const);
const FILTERS = Object.freeze({
  count: 16,
  order: "newest",
  geo: "ukraine,anywhere",
  tag: "qa,qc,aqa,sdet,testing,tester,test cases,test automation,quality assurance,selenium,appium,postman,тестувальник,тестувальниця,тестування",
} as const);

// Hosted discovery is bounded. Avoid filling it with non-QA roles mentioning common tools or "testing".
const ROLE_TAG = 'qa,qc,aqa,sdet,tester,"engineer in test","test engineer","test automation","quality assurance",тестувальник,тестувальниця,тестування';

export const JOBICY_PAGE_BYTES = 2 * 1024 * 1024;
export const JOBICY_PAGE_TIMEOUT_MS = 8_000;
const CURSOR_LIMIT = 2048;

export type JobicyPageInput = Readonly<{
  scope: typeof SCOPE;
  query: Readonly<Omit<typeof FILTERS, "tag"> & { tag: string; cursor: string | null }>;
  signal: AbortSignal;
}>;

export type JobicyPageResponse = {
  scope: typeof SCOPE;
  cursor: string | null;
  httpStatus: number;
  retryAfter: string | null;
  body: Uint8Array | null;
};

type Failure = "scope" | "cursor" | "timeout" | "aborted" | "network" | "redirect" | "content-type" | "too-large" | "body";

export class JobicyTransportError extends Error {
  readonly code: Failure;

  constructor(code: Failure) {
    super("Jobicy transport: " + code);
    this.name = "JobicyTransportError";
    this.code = code;
  }
}

function exactKeys(value: unknown, keys: readonly string[]) {
  if (!value || typeof value !== "object") return false;
  const actual = Object.keys(value);
  return actual.length === keys.length && keys.every((key) => actual.includes(key));
}

function fixedRequestUrl(input: JobicyPageInput) {
  if (!exactKeys(input, ["scope", "query", "signal"]) ||
      !exactKeys(input.scope, ["provider", "country", "filter", "version"]) ||
      !exactKeys(input.query, ["count", "order", "geo", "tag", "cursor"]) ||
      input.scope.provider !== SCOPE.provider || input.scope.country !== SCOPE.country ||
      input.scope.filter !== SCOPE.filter || input.scope.version !== SCOPE.version ||
      input.query.count !== FILTERS.count || input.query.order !== FILTERS.order ||
      input.query.geo !== FILTERS.geo || input.query.tag !== FILTERS.tag ||
      !(input.signal instanceof AbortSignal)) {
    throw new JobicyTransportError("scope");
  }

  const { cursor } = input.query;
  const url = new URL(ENDPOINT);
  url.search = new URLSearchParams({ ...FILTERS, count: String(FILTERS.count) }).toString();
  if (cursor !== null) {
    if (typeof cursor !== "string" || !cursor.length || cursor.length > CURSOR_LIMIT ||
        Array.from(cursor).some((character) => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127)) {
      throw new JobicyTransportError("cursor");
    }
    // This is an opaque provider token, not a URL. Encoding must round-trip without modifying it.
    url.searchParams.set("cursor", cursor);
    if (url.searchParams.get("cursor") !== cursor) throw new JobicyTransportError("cursor");
  }
  return { url, cursor };
}

function retryAfterValue(raw: string | null): string | null {
  if (!raw) return null;
  if (/^\d+$/u.test(raw)) {
    if (raw.length <= 128) return raw;
    // Keep the numeric value if only redundant zeros exceed the seam's limit.
    // An even larger value must still trigger its conservative indefinite hold.
    const significant = raw.replace(/^0+/u, "") || "0";
    return significant.length <= 128 ? significant : "9".repeat(128);
  }
  if (raw.length !== 29) return null;
  const date = new Date(raw);
  return Number.isFinite(date.getTime()) && date.toUTCString() === raw ? raw : null;
}

type FetchPage = (url: URL, init: RequestInit) => Promise<Response>;

function waitFor<T>(start: () => Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const cleanUp = () => signal.removeEventListener("abort", onAbort);
    const onAbort = () => { cleanUp(); reject(signal.reason); };
    if (signal.aborted) { onAbort(); return; }
    signal.addEventListener("abort", onAbort, { once: true });
    try {
      void start().then(
        (value) => { cleanUp(); resolve(value); },
        (error: unknown) => { cleanUp(); reject(error); },
      );
    } catch (error) {
      cleanUp();
      reject(error);
    }
  });
}

function discard(response: Response) {
  // Release the connection; do not consume or wait for non-success response bodies.
  if (response.body) void response.body.cancel().catch(() => {});
}

async function readBytes(response: Response, signal: AbortSignal) {
  const mediaType = response.headers.get("content-type") ?? "";
  if (!/^application\/json(?:\s*;\s*charset\s*=\s*(?:utf-8|"utf-8"))?$/iu.test(mediaType.trim())) {
    discard(response);
    throw new JobicyTransportError("content-type");
  }
  const size = response.headers.get("content-length");
  if (size && /^\d+$/u.test(size) && Number(size) > JOBICY_PAGE_BYTES) {
    discard(response);
    throw new JobicyTransportError("too-large");
  }
  if (!response.body) throw new JobicyTransportError("body");

  const reader = response.body.getReader();
  let buffer: Uint8Array = new Uint8Array(0);
  let total = 0;
  let completed = false;
  try {
    while (true) {
      const { value, done } = await waitFor(() => reader.read(), signal);
      if (done) { completed = true; break; }
      const next = total + value.byteLength;
      if (next > JOBICY_PAGE_BYTES) throw new JobicyTransportError("too-large");
      if (next > buffer.byteLength) {
        const grown = new Uint8Array(Math.min(JOBICY_PAGE_BYTES, Math.max(next, buffer.byteLength * 2, 4096)));
        grown.set(buffer);
        buffer = grown;
      }
      buffer.set(value, total);
      total = next;
    }
    if (!total) throw new JobicyTransportError("body");
    const bytes = buffer.byteLength === total ? buffer : buffer.slice(0, total);
    try { new TextDecoder("utf-8", { fatal: true }).decode(bytes); }
    catch { throw new JobicyTransportError("body"); }
    // The Stage 3 seam, not the transport, parses and validates the JSON envelope and row count.
    return bytes;
  } finally {
    if (!completed) void reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

/** One anonymous page per invocation. No default fetch, application entry point, or retry. */
export function createJobicyTransport(fetchPage: FetchPage, target: "local" | "owned-jobicy" = "local") {
  return async (input: JobicyPageInput): Promise<JobicyPageResponse> => {
    const { url, cursor } = fixedRequestUrl(input);
    if (target === "owned-jobicy") url.searchParams.set("tag", ROLE_TAG);
    const controller = new AbortController();
    const abort = () => controller.abort(new JobicyTransportError("aborted"));
    if (input.signal.aborted) throw new JobicyTransportError("aborted");
    input.signal.addEventListener("abort", abort, { once: true });
    const timer = setTimeout(() => controller.abort(new JobicyTransportError("timeout")), JOBICY_PAGE_TIMEOUT_MS);
    try {
      const response = await waitFor(() => fetchPage(url, {
        method: "GET",
        headers: { Accept: "application/json" },
        credentials: "omit",
        cache: "no-store",
        redirect: "error",
        referrerPolicy: "no-referrer",
        signal: controller.signal,
      }), controller.signal);

      if (response.redirected || response.type === "opaqueredirect" || (response.status >= 300 && response.status < 400)) {
        discard(response);
        throw new JobicyTransportError("redirect");
      }
      if (response.status === 0) throw new JobicyTransportError("network");
      const retryAfter = retryAfterValue(response.headers.get("retry-after"));
      if (response.status !== 200) {
        discard(response);
        return { scope: SCOPE, cursor, httpStatus: response.status, retryAfter, body: null };
      }
      const body = await readBytes(response, controller.signal);
      return { scope: SCOPE, cursor, httpStatus: response.status, retryAfter, body };
    } catch (error) {
      if (controller.signal.aborted) throw controller.signal.reason;
      if (error instanceof JobicyTransportError) throw error;
      throw new JobicyTransportError("network");
    } finally {
      clearTimeout(timer);
      input.signal.removeEventListener("abort", abort);
    }
  };
}
