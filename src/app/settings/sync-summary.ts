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

// The redirect already carries this public English summary. Keep its URL contract
// for existing links and translate only the exact safe shapes emitted above.
export function ukrainianSyncSummary(message: string) {
  const lines = message.split(" · ");
  if (lines.length > 3) return null;
  const translated: string[] = [];
  for (const line of lines) {
    const source = /^(DOU|Djinni|robota\.ua): (.+)$/.exec(line);
    if (!source) return null;
    const [, name, body] = source;
    const partial = /^partial sync \(\+(\d+) new, (\d+) updated, (\d+) errors?\)$/.exec(body);
    const success = /^\+(\d+) new, (\d+) updated$/.exec(body);
    if (partial) {
      translated.push(`${name}: синхронізацію завершено частково (додано: ${partial[1]}, оновлено: ${partial[2]}, помилок: ${partial[3]})`);
    } else if (success) {
      translated.push(`${name}: додано: ${success[1]}, оновлено: ${success[2]}`);
    } else if (body === "sync failed") {
      translated.push(`${name}: не вдалося синхронізувати`);
    } else return null;
  }
  return translated.join(" · ");
}
