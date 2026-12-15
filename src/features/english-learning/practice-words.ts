import { openPracticeStore, type PracticeStore } from "./practice-store";
import { wordCards } from "./word-cards";
import { readWordProgress, startWordSession, wordProgressKey, type WordProgress } from "./words";

export function openPracticeWords(owner: string | null): { progress: WordProgress; store: PracticeStore } {
  const store = openPracticeStore(owner && wordProgressKey(owner));
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const scopedOwner = owner ?? "guest:" + Array.from(crypto.getRandomValues(new Uint32Array(4)), (part) => part.toString(16).padStart(8, "0")).join("");
  const timeZone = zone?.includes("/") ? zone : "UTC";
  const read = readWordProgress(store.raw, scopedOwner, timeZone);
  if (read.status === "ready") return { progress: read.progress, store };
  return {
    progress: { version: 1, owner: scopedOwner, timeZone, revision: 0, cards: {} },
    store: { ...store, mode: "unreadable" },
  };
}

export function suggestWordDeck(progress: WordProgress, now: number) {
  const work = startWordSession(progress, wordCards, "general", now);
  const interview = startWordSession(progress, wordCards, "qa-interview", now);
  // Prefer a deck with reviews over one with only new material.
  return interview.selected.due > work.selected.due || (!work.queue.length && interview.queue.length)
    ? "qa-interview" : "general";
}
