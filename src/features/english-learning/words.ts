import { z } from "zod";

import type { WordCard, WordDeck, WordLanguage } from "./word-cards";

export const wordSessionSize = 5;
// Calendar days, not elapsed hours. A product heuristic, not an assessment of proficiency.
// Index 0 = needs more practice. Only a first, unassisted recall advances the interval.
const intervals = [1, 1, 3, 7, 14] as const;
const dayMs = 86_400_000;
const ownerKey = z.string().regex(/^(user|guest):[A-Za-z0-9_-]{8,128}$/);
// Keep v1 IDs valid and leave bounded headroom for a 2,000-word catalog plus phrase decks.
const progressCardId = z.string().regex(/^(?:(?:work|qa)-[0-9]{2,5}|vocab-[a-z]{1,48})$/);
const maxProgressCards = 4_096;
const maxSerializedProgress = 512 * 1_024;
const timestamp = z.number().int().min(0).max(Date.UTC(9999, 11, 1));
const entry = z.strictObject({
  lastAt: timestamp,
  streak: z.number().int().min(0).max(intervals.length - 1),
});

function calendar(timeZone: string) {
  return new Intl.DateTimeFormat("en", { timeZone, year: "numeric", month: "numeric", day: "numeric" });
}

function validTimeZone(zone: string) {
  if (zone !== "UTC" && !zone.includes("/")) return false;
  try {
    calendar(zone);
    return true;
  } catch {
    return false;
  }
}

const schema = z.strictObject({
  version: z.literal(1),
  owner: ownerKey,
  timeZone: z.string().max(80).refine(validTimeZone),
  revision: z.number().int().nonnegative(),
  cards: z.record(progressCardId, entry),
}).refine(({ revision, cards }) => {
  const records = Object.values(cards);
  return records.length <= maxProgressCards &&
    records.reduce((sum, card) => sum + Math.max(1, card.streak), 0) <= revision;
});

export type WordProgress = z.infer<typeof schema>;
type ReadResult =
  | { status: "ready"; progress: WordProgress }
  | { status: "invalid" | "owner-mismatch" | "unsupported-version" };

// Use the authenticated ID or a distinct random guest token, never a shared guest fallback.
// The adapter must NOT overwrite unreadable records or silently transfer them on sign-in.
export function wordProgressKey(owner: string) {
  return "job-search:english:words:" + ownerKey.parse(owner);
}

export function readWordProgress(raw: string | null, owner: string, initialTimeZone: string): ReadResult {
  if (!ownerKey.safeParse(owner).success || (raw !== null && (typeof raw !== "string" || raw.length > maxSerializedProgress))) {
    return { status: "invalid" };
  }
  try {
    const value = raw === null
      ? { version: 1, owner, timeZone: initialTimeZone, revision: 0, cards: {} }
      : JSON.parse(raw);
    if (typeof value?.version === "number" && value.version !== 1) return { status: "unsupported-version" };
    const result = schema.safeParse(value);
    if (!result.success) return { status: "invalid" };
    if (result.data.owner !== owner) return { status: "owner-mismatch" };
    return { status: "ready", progress: result.data };
  } catch {
    return { status: "invalid" };
  }
}

function localDay(format: Intl.DateTimeFormat, at: number) {
  const parts = format.formatToParts(at);
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return Date.UTC(get("year"), get("month") - 1, get("day")) / dayMs;
}

function dueDay(format: Intl.DateTimeFormat, record: z.infer<typeof entry>) {
  return localDay(format, record.lastAt) + intervals[record.streak];
}

export function wordDueDate(progress: WordProgress, cardId: string) {
  const record = progress.cards[cardId];
  if (!record || !Object.hasOwn(progress.cards, cardId)) return null;
  return new Date(dueDay(calendar(progress.timeZone), record) * dayMs).toISOString().slice(0, 10);
}

type Turn = { card: WordCard; retry: boolean };
type Outcome = "recalled" | "assisted" | "practised" | "alternative" | "missed" | "revealed" | "skipped";
type Attempt = Turn & { outcome: Outcome };

// Ephemeral only. The adapter saves just progress, never typed answers or a copy of the deck.
export type WordSession = {
  progress: WordProgress;
  queue: readonly Turn[];
  attempts: readonly Attempt[];
  selected: { due: number; new: number };
  hinted: boolean;
  lastAt: number;
};

export function planWordSession<T extends Pick<WordCard, "id" | "deck">>(
  progress: WordProgress,
  cards: readonly T[],
  deck: WordDeck,
  now: number,
) {
  const format = calendar(progress.timeZone);
  const today = localDay(format, timestamp.parse(now));
  const due: { card: T; day: number }[] = [];
  const fresh: T[] = [];
  const seen = new Set<string>();
  for (const card of cards) {
    if (card.deck !== deck || seen.has(card.id)) continue;
    seen.add(card.id);
    const record = progress.cards[card.id];
    if (!record) {
      if (fresh.length < wordSessionSize) fresh.push(card);
    } else {
      const day = dueDay(format, record);
      if (day <= today) due.push({ card, day });
    }
  }
  const reviews = due.sort((a, b) => a.day - b.day).slice(0, wordSessionSize).map(({ card }) => card);
  const additions = fresh.slice(0, wordSessionSize - reviews.length);
  return { selected: { due: reviews.length, new: additions.length }, cards: [...reviews, ...additions] };
}

export function startWordSession(
  progress: WordProgress,
  cards: readonly WordCard[],
  deck: WordDeck,
  now: number,
): WordSession {
  const plan = planWordSession(progress, cards, deck, now);
  return {
    progress, attempts: [], lastAt: now, hinted: false,
    selected: plan.selected,
    queue: plan.cards.map((card) => ({ card, retry: false })),
  };
}

export function wordPrompt(session: WordSession, language: WordLanguage) {
  const turn = session.queue[0];
  if (!turn) return null;
  const { id, cue, gap, answer } = turn.card;
  return {
    cardId: id, eventId: session.progress.revision + 1, retry: turn.retry,
    cue: cue[language], gap,
    hint: session.hinted ? answer.split(" ").map((word) => word[0] + "…").join(" ") : null,
  };
}

export function wordFeedback(session: WordSession, language: WordLanguage) {
  const last = session.attempts.at(-1);
  if (!last || session.hinted) return null;
  const { card, outcome } = last;
  return { outcome, answer: card.answer, example: card.example, why: card.why[language] };
}

export function wordSummary(session: WordSession) {
  const first = session.attempts.filter((attempt) => !attempt.retry);
  const correctOnFirstTry = first.filter(({ outcome }) => outcome === "recalled").length;
  return {
    ...session.selected,
    completed: first.length,
    correctOnFirstTry,
    needsReview: first.length - correctOnFirstTry,
    finished: session.queue.length === 0,
  };
}

export type WordEvent = {
  owner: string;
  eventId: number;
  cardId: string;
  at: number;
} & ({ type: "answer"; value: string } | { type: "hint" | "reveal" | "skip" });

function normalise(text: string) {
  return text.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ").replace(/[.!?]+$/, "").trim();
}

function evaluate(turn: Turn, event: WordEvent, hinted: boolean): Outcome | null {
  if (event.type === "reveal") return "revealed";
  if (event.type === "skip") return "skipped";
  if (event.type !== "answer" || typeof event.value !== "string" || event.value.length > 120) return null;
  const text = normalise(event.value);
  if (!text) return null;
  const { answer, accepted, alternatives } = turn.card;
  if (text === answer || accepted?.includes(text)) {
    if (hinted) return "assisted";
    return turn.retry ? "practised" : "recalled";
  }
  return alternatives?.includes(text) ? "alternative" : "missed";
}

// eventId is the next monotonic revision from wordPrompt, not a new ID per click.
// Store the returned progress after each accepted event, including a hint before leaving the page.
export function applyWordEvent(session: WordSession, event: WordEvent): WordSession {
  const { progress, queue, hinted } = session;
  const turn = queue[0];
  if (!turn || !event || event.owner !== progress.owner || event.cardId !== turn.card.id ||
      event.eventId !== progress.revision + 1 || !Number.isSafeInteger(event.eventId) ||
      !timestamp.safeParse(event.at).success || event.at < session.lastAt ||
      !progressCardId.safeParse(event.cardId).success ||
      (!Object.hasOwn(progress.cards, event.cardId) && Object.keys(progress.cards).length >= maxProgressCards)) return session;

  const isHint = event.type === "hint";
  if (isHint && hinted) return session;
  const outcome = evaluate(turn, event, hinted);
  if (!isHint && !outcome) return session;

  const previous = progress.cards[event.cardId]?.streak ?? 0;
  const streak = outcome === "recalled" ? Math.min(previous + 1, intervals.length - 1) : 0;
  const updated = {
    ...progress, revision: event.eventId,
    cards: { ...progress.cards, [event.cardId]: { lastAt: event.at, streak } },
  };
  if (!outcome) return { ...session, progress: updated, hinted: true, lastAt: event.at };

  const remaining = queue.slice(1);
  // One retry at most, with two distinct intervening cards. A short tail waits until tomorrow.
  if (!turn.retry && outcome !== "recalled" && remaining.length >= 2) {
    remaining.splice(2, 0, { card: turn.card, retry: true });
  }
  return {
    ...session, progress: updated, queue: remaining, lastAt: event.at, hinted: false,
    attempts: [...session.attempts, { ...turn, outcome }],
  };
}
