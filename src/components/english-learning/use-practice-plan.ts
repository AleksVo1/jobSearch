"use client";

import { useEffect, useState } from "react";

import type { PlacementBand } from "@/features/english-learning/placement";
import { practiceOwner } from "@/features/english-learning/practice-store";
import type { WordDeck } from "@/features/english-learning/word-cards";

type Plan = {
  goal: PlacementBand | null;
  due: number | null;
  fresh: number | null;
  deck: WordDeck;
  ready: boolean;
};
const pending: Plan = { goal: null, due: null, fresh: null, deck: "general", ready: false };

// Keep exercises out of the dashboard's initial JavaScript. Read scheduling
// metadata only; this hook never starts a practice attempt or saves a record.
async function loadPlan(owner: string | null): Promise<Plan> {
  const [{ openPracticeGoal }, { openPracticeWords, suggestWordDeck }, { wordCards }, { startWordSession }] = await Promise.all([
    import("@/features/english-learning/practice-goal"),
    import("@/features/english-learning/practice-words"),
    import("@/features/english-learning/word-cards"),
    import("@/features/english-learning/words"),
  ]);
  const { goal } = openPracticeGoal(owner);
  const { progress, store } = openPracticeWords(owner);
  const at = Date.now();
  const deck = suggestWordDeck(progress, at);
  if (store.mode !== "local") return { ...pending, goal, deck, ready: true };
  const { selected } = startWordSession(progress, wordCards, deck, at);
  return { goal, deck, due: selected.due, fresh: selected.new, ready: true };
}

export function usePracticePlan(userId?: string, guestId?: string): Plan {
  const owner = practiceOwner({ userId, guestId });
  const [plan, setPlan] = useState<{ owner: string | null; value: Plan } | null>(null);
  useEffect(() => {
    let active = true;
    const refresh = () => {
      void loadPlan(owner).catch(() => ({ ...pending, ready: true })).then((value) => {
        if (active) setPlan({ owner, value });
      });
    };
    const onStorage = (event: StorageEvent) => {
      if (!event.key || event.key.startsWith("job-search:english:")) refresh();
    };
    refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("storage", onStorage);
    return () => {
      active = false;
      window.removeEventListener("focus", refresh);
      window.removeEventListener("storage", onStorage);
    };
  }, [owner]);
  return plan?.owner === owner ? plan.value : pending;
}
