interface SourceSyncResult {
  status: string;
  createdCount: number;
  updatedCount: number;
  errorCount: number;
}

// Promise.allSettled preserves input order, even when sources finish out of order.
export function summarizeSync(
  names: readonly string[],
  outcomes: readonly PromiseSettledResult<SourceSyncResult>[],
) {
  let failures = 0;
  let hasPartial = false;
  const messages = names.map((name, index) => {
    const outcome = outcomes[index];
    const result = outcome?.status === "fulfilled" ? outcome.value : null;
    if (!result || (result.status !== "success" && result.status !== "partial")) {
      failures++;
      // Don't place raw provider or database errors in the redirect URL.
      return `${name}: sync failed`;
    }

    const counts = `+${result.createdCount} new, ${result.updatedCount} updated`;
    if (result.status === "partial") {
      hasPartial = true;
      const errors = `${result.errorCount} ${result.errorCount === 1 ? "error" : "errors"}`;
      return `${name}: partial sync (${counts}, ${errors})`;
    }
    return `${name}: ${counts}`;
  });

  const status = failures === names.length ? "error" : failures || hasPartial ? "partial" : "success";
  return { status, message: messages.join(" · ") };
}
