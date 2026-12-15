import { openPracticeStore, type PracticeStore } from "./practice-store";
import { indexVocabulary } from "./vocabulary";
import { vocabularyBatches } from "./vocabulary-release";
import { wordCards, type WordDeck } from "./word-cards";
import { planWordSession, readWordProgress, wordProgressKey, type WordProgress } from "./words";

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

export const vocabularyIndex = indexVocabulary(vocabularyBatches);
export const availableDecks: readonly WordDeck[] = vocabularyIndex.length
  ? ["vocabulary", "general", "qa-interview"] : ["general", "qa-interview"];

export function suggestWordDeck(progress: WordProgress, now: number) {
  // Reviews beat fresh material. On equal review counts, clear the smaller
  // phrase decks first; when all decks are new, introduce the vocabulary deck.
  const candidates = availableDecks.map(deck => {
    const { selected } = deck === "vocabulary"
      ? planWordSession(progress, vocabularyIndex, deck, now)
      : planWordSession(progress, wordCards, deck, now);
    return { deck, selected };
  });
  return candidates.reduce((best, next) => {
    if (next.selected.due !== best.selected.due) return next.selected.due > best.selected.due ? next : best;
    if (best.selected.due && best.deck === "vocabulary") return next;
    return !best.selected.due && !best.selected.new && next.selected.new ? next : best;
  });
}
