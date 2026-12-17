// A browser may stop waiting without cancelling the server-side parser.
// Race the full response (including body decoding) so a late result can't
// publish status after this attempt has already finished.
/**
 * @template T
 * @param {AbortController} attempt
 * @param {number} timeoutMs
 * @param {() => Promise<T>} read
 * @returns {Promise<T | null>}
 */
export async function withSyncResponseTimeout(attempt, timeoutMs, read) {
  if (attempt.signal.aborted) return null;
  /** @type {(() => void) | undefined} */
  let onAbort;
  /** @type {Promise<null>} */
  const aborted = new Promise((resolve) => {
    onAbort = () => resolve(null);
    attempt.signal.addEventListener("abort", onAbort, { once: true });
  });
  const timer = setTimeout(() => attempt.abort(), timeoutMs);
  try {
    return await Promise.race([aborted, read()]);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    if (onAbort) attempt.signal.removeEventListener("abort", onAbort);
  }
}
