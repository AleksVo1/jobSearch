import type { JobicySourceStatus, JobicySyncResult } from "@/server/services/jobicy-source-sync";

interface SourceSyncResult {
  status: string;
  createdCount: number;
  updatedCount: number;
  errorCount: number;
}

// Next 16.4.5 can leave one action identifier in hydrated FormData: a flag byte plus SHA-1 in lowercase hex.
const ACTION_ID_FIELD = /^\$ACTION_ID_[0-9a-f]{42}$/u;

export function parseSourceSyncForm<Source extends string>(
  form: { entries(): Iterable<[string, FormDataEntryValue]> },
  sources: readonly Source[],
): Source | "jobicy" | "all" | null {
  let source: Source | "jobicy" | "all" | null = null;
  let seenActionId = false;
  for (const [key, value] of form.entries()) {
    if (key === "source") {
      if (source !== null || typeof value !== "string") return null;
      source = value === "jobicy" || value === "all" ? value : sources.find(item => item === value) ?? null;
      if (source === null) return null;
    } else {
      if (seenActionId || key.length !== 53 || !ACTION_ID_FIELD.test(key)) return null;
      seenActionId = true; // Framework metadata only; its value is not trusted or used.
    }
  }
  return source;
}

// Promise.allSettled preserves input order, even when sources finish out of order.
export function summarizeSync(
  names: readonly string[],
  outcomes: readonly PromiseSettledResult<SourceSyncResult>[],
) {
  let failures = 0;
  let busy = 0;
  let hasPartial = false;
  const messages = names.map((name, index) => {
    const outcome = outcomes[index];
    const result = outcome?.status === "fulfilled" ? outcome.value : null;
    if (result?.status === "busy") {
      busy++;
      return `${name}: sync already in progress`;
    }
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

  const status = failures === names.length ? "error" : busy === names.length ? "info" : failures || hasPartial || busy ? "partial" : "success";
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
    } else if (body === "sync already in progress") {
      translated.push(`${name}: оновлення вже триває`);
    } else if (body === "sync failed") {
      translated.push(`${name}: не вдалося синхронізувати`);
    } else return null;
  }
  return translated.join(" · ");
}

export type SyncSearchParams = Record<string, string | string[] | undefined>;
type SyncStatus = "success" | "partial" | "error" | "info";

function isSyncStatus(value: SyncSearchParams[string]): value is SyncStatus {
  return value === "success" || value === "partial" || value === "error" || value === "info";
}

// Do not reflect unrecognised provider messages, URL parameters or raw errors.
function nativeNotice({ status, message }: SyncSearchParams = {}) {
  if (!message || typeof message !== "string") return null;
  const uk = message === "A personal workspace is required" ? "Для оновлення потрібен особистий робочий простір."
    : message === "Source not specified" ? "Виберіть джерело вакансій."
    : message.length <= 500 ? ukrainianSyncSummary(message) : null;
  if (!uk || !isSyncStatus(status)) return null;
  // A mismatched or stale link must not present a failed run as a green success.
  const rows = message.split(" · ");
  const expected = rows.every(row => row.endsWith(": sync failed") || !row.includes(": ")) ? "error"
    : rows.every(row => row.endsWith(": sync already in progress")) ? "info"
    : rows.every(row => row.includes(": +")) ? "success" : "partial";
  if (status !== expected) return null;
  return { status, en: message, uk };
}

// Shared feed results never borrow native created/updated counts. Only canonical
// receipt codes travel in the URL; both languages are rendered from this table.
const jobicyReceipts = {
  updated: { status: "success", en: "selection updated", uk: "добірку оновлено" },
  partial: { status: "partial", en: "partial sync; the selection was not updated", uk: "синхронізацію завершено частково, добірку не оновлено" },
  cached: { status: "info", en: "showing saved results", uk: "показуємо збережену добірку" },
  paused: { status: "info", en: "sync paused; try again later", uk: "оновлення призупинено, спробуйте пізніше" },
  busy: { status: "info", en: "sync already in progress", uk: "оновлення вже триває" },
  failed: { status: "error", en: "sync failed; try again later", uk: "не вдалося оновити, спробуйте пізніше" },
} as const satisfies Record<JobicySyncResult["outcome"], { status: SyncStatus | "info"; en: string; uk: string }>;

function jobicyReceipt({ jobicy, retryAt }: SyncSearchParams) {
  if (typeof jobicy !== "string" || !Object.hasOwn(jobicyReceipts, jobicy)) return null;
  const entry = jobicyReceipts[jobicy as keyof typeof jobicyReceipts];
  const date = typeof retryAt === "string" && retryAt.length === 24 ? new Date(retryAt) : null;
  const retry = jobicy !== "updated" && date && Number.isFinite(date.getTime()) && date.toISOString() === retryAt ? date : null;
  return { jobicy, ...entry, retryAt: retry };
}

export function syncNotice(
  params: SyncSearchParams = {},
  current: Pick<JobicySourceStatus, "freshness" | "canSync" | "retryAt"> | null = null,
) {
  const native = nativeNotice(params);
  if (!current || params.jobicy === undefined) return native && { ...native, retryAt: null };
  const receipt = jobicyReceipt(params);
  // A bookmark is not proof of a new publication. Don't turn a contradictory
  // native receipt, expired snapshot or missing selection into a green success.
  if (!receipt || (!native && (params.status !== undefined || params.message !== undefined))) return null;
  if ((receipt.jobicy === "updated" && current.freshness !== "fresh") ||
      (receipt.jobicy === "cached" && current.freshness === "unavailable")) return null;
  const status = !native || native.status === receipt.status ? receipt.status
    : native.status === "success" && receipt.status === "info" ? "info" : "partial";
  // The URL preserves a historical receipt, not the current provider gate.
  const earliest = receipt.jobicy !== "updated" && current.canSync && current.retryAt ? Date.parse(current.retryAt) : NaN;
  return {
    status, retryAt: earliest > Date.now() ? new Date(earliest) : null,
    en: [native?.en, `Jobicy: ${receipt.en}`].filter(Boolean).join(" · "),
    uk: [native?.uk, `Jobicy: ${receipt.uk}`].filter(Boolean).join(" · "),
  };
}

export function sourceSettingsHref(params: SyncSearchParams = {}) {
  const notice = nativeNotice(params);
  const query = new URLSearchParams();
  if (isSyncStatus(params.status)) query.set("status", params.status);
  if (notice) query.set("message", notice.en);
  const receipt = jobicyReceipt(params);
  if (receipt) {
    query.set("jobicy", receipt.jobicy);
    if (receipt.retryAt) query.set("retryAt", receipt.retryAt.toISOString());
  }
  return `/settings${query.size ? `?${query}` : ""}#sources`;
}
