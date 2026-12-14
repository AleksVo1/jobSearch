import { AsyncLocalStorage } from "node:async_hooks";
import type { JobicyDisposableGrant } from "./jobicy-pilot-local-mount";

const key = Symbol.for("job-search.disposable-jobicy-request.v1");
const runtime = globalThis as typeof globalThis & { [key]?: AsyncLocalStorage<JobicyDisposableGrant> };
// Shared across Node and server bundles, but the capability body is per request.
const scopes = runtime[key] ??= new AsyncLocalStorage<JobicyDisposableGrant>();

export function getJobicyDisposableRequest() {
  return scopes.getStore();
}

/** Process-local entry for a trusted loopback harness; never an auth substitute. */
export function withJobicyDisposableRequest<T>(grant: JobicyDisposableGrant, work: () => T): T {
  if (scopes.getStore()) throw new Error("A disposable request already has a Jobicy capability");
  return scopes.run(Object.freeze({
    ...grant, preflight: Object.freeze({ ...grant.preflight }),
    read: Object.freeze({ ...grant.read }), write: Object.freeze({ ...grant.write }),
  }), work);
}
