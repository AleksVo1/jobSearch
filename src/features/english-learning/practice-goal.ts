import { z } from "zod";

import { placementBands, type PlacementBand } from "./placement";
import { openPracticeStore, writePracticeStore, type PracticeStore } from "./practice-store";

type GoalState = { owner: string | null; store: PracticeStore; goal: PlacementBand | null };

export function openPracticeGoal(owner: string | null): GoalState {
  const store = openPracticeStore(owner && "job-search:english:goal:" + owner);
  if (store.raw === null) return { owner, store, goal: null };
  if (store.raw.length > 512) return { owner, store: { ...store, mode: "unreadable" }, goal: null };
  try {
    const schema = z.strictObject({ version: z.literal(1), owner: z.literal(owner), goal: z.enum(placementBands) });
    const { goal } = schema.parse(JSON.parse(store.raw));
    return { owner, store, goal };
  } catch {
    return { owner, store: { ...store, mode: "unreadable" }, goal: null };
  }
}

export async function savePracticeGoal(state: GoalState, goal: PlacementBand | null): Promise<GoalState> {
  const raw = goal === null ? null : JSON.stringify({ version: 1, owner: state.owner, goal });
  const store = await writePracticeStore(state.store, raw);
  return { owner: state.owner, store, goal: store.mode === "conflict" ? state.goal : goal };
}
