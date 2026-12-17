import { withSyncResponseTimeout } from "./sync-response-timeout.mjs";

export type SettingsSyncSource = "all" | "dou" | "djinni" | "robota" | "jobicy";
export type SettingsSyncResponse =
  | { kind: "idle" | "unconfirmed" }
  | { kind: "pending"; source: SettingsSyncSource };

interface SyncCallbacks {
  update: (state: SettingsSyncResponse) => void;
  confirmed: (href: string) => void;
  reread: () => void;
}

const sourceTargets: readonly string[] = ["all", "dou", "djinni", "robota", "jobicy"];
export function isSettingsSyncSource(value: unknown): value is SettingsSyncSource {
  return typeof value === "string" && sourceTargets.includes(value);
}

function safeReceipt(value: unknown): string | null {
  if (!value || typeof value !== "object" || !("href" in value)) return null;
  const { href } = value;
  // This POST can only send a receipt back to the Settings Sources anchor.
  return typeof href === "string" && href.length <= 2_000 &&
    /^\/settings(?:\?[\w.%+&=\-]+)?#sources$/u.test(href) ? href : null;
}

export function createSourceSyncRequest(
  request: typeof fetch = (input, init) => fetch(input, init),
  timeoutMs = 140_000,
) {
  let active: AbortController | null = null;
  return {
    cancel() {
      const previous = active;
      active = null;
      previous?.abort();
    },
    async run(source: SettingsSyncSource, { update, confirmed, reread }: SyncCallbacks) {
      if (active) return;
      const attempt = new AbortController();
      active = attempt;
      update({ kind: "pending", source });
      const href = await withSyncResponseTimeout(attempt, timeoutMs, async () => {
        const response = await request(`/api/sources/sync?source=${source}`, {
          method: "POST", credentials: "same-origin", mode: "same-origin",
          cache: "no-store", redirect: "error", signal: attempt.signal,
        });
        return response.ok ? safeReceipt(await response.json()) : null;
      });
      if (active !== attempt) return;
      active = null;
      if (href) {
        update({ kind: "idle" });
        confirmed(href);
      } else {
        update({ kind: "unconfirmed" });
        reread();
      }
    },
  };
}
