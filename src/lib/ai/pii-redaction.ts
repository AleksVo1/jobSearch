import { createHash } from "node:crypto";

const EMAIL_PATTERN = /[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi;
const URL_PATTERN = /https?:\/\/[^\s<>()]+/gi;
const PHONE_PATTERN = /(?<!\d)(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?){2,4}\d{2,4}(?!\d)/g;

export function redactPiiForAi(text: string): string {
  if (!text) return text;
  return text
    .replace(EMAIL_PATTERN, "[email]")
    .replace(URL_PATTERN, "[url]")
    .replace(PHONE_PATTERN, (match) => {
      const digits = match.replace(/\D/g, "");
      // Avoid redacting short numeric sequences or years (e.g. 2021-2024, 99.9)
      if (digits.length < 9 || digits.length > 15) return match;
      return "[phone]";
    });
}

export function hashAiCacheKey(namespace: string, payload: unknown): string {
  return createHash("sha256")
    .update(`${namespace}:${JSON.stringify(payload)}`, "utf8")
    .digest("hex");
}

export function createBoundedTtlCache<T>(options: { maxEntries: number; ttlMs: number }) {
  const store = new Map<string, { expiresAt: number; value: T }>();

  return {
    get(key: string): T | null {
      const entry = store.get(key);
      if (!entry) return null;
      if (entry.expiresAt <= Date.now()) {
        store.delete(key);
        return null;
      }
      return entry.value;
    },
    set(key: string, value: T) {
      const now = Date.now();
      if (store.size >= options.maxEntries) {
        for (const [existingKey, existing] of store) {
          if (existing.expiresAt <= now) {
            store.delete(existingKey);
          }
        }
        if (store.size >= options.maxEntries) {
          const oldestKey = store.keys().next().value;
          if (oldestKey) store.delete(oldestKey);
        }
      }
      store.set(key, { expiresAt: now + options.ttlMs, value });
    },
  };
}
