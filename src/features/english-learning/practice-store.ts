// Local practice is partitioned by identity; it is not a profile update or a cloud sync.
export type PracticeIdentity = { userId?: string; guestId?: string };

export function practiceOwner({ userId, guestId }: PracticeIdentity) {
  const id = userId ?? guestId;
  if (!id || !/^[a-zA-Z0-9_-]{8,128}$/.test(id)) return null;
  return (userId === undefined ? "guest:" : "user:") + id;
}

type StoreMode = "local" | "temporary" | "unreadable" | "conflict" | "failed";
export type PracticeStore = { mode: StoreMode; key: string; raw: string | null };

// A denied read is not an empty record. Never replace unknown or foreign data.
export function openPracticeStore(key: string | null): PracticeStore {
  if (!key) return { mode: "temporary", key: "", raw: null };
  try {
    const raw = window.localStorage.getItem(key);
    return { key, raw, mode: typeof navigator.locks?.request === "function" ? "local" : "temporary" };
  } catch {
    return { mode: "temporary", key, raw: null };
  }
}

// All writers, including reset, compare exactly the snapshot they read inside a
// same-origin exclusive lock. On a stale tab or missing Web Locks, fail closed.
export async function writePracticeStore(store: PracticeStore, raw: string | null): Promise<PracticeStore> {
  if (store.mode !== "local") return store;
  try {
    return await navigator.locks.request(store.key, { ifAvailable: true }, (lock): PracticeStore => {
      if (!lock || window.localStorage.getItem(store.key) !== store.raw) {
        return { ...store, mode: "conflict" };
      }
      if (raw === null) window.localStorage.removeItem(store.key);
      else window.localStorage.setItem(store.key, raw);
      return { ...store, raw };
    });
  } catch {
    return { ...store, mode: "failed" };
  }
}
