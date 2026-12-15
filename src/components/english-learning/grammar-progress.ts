"use client";

import { useEffect, useState } from "react";
import type { GrammarCatalog } from "@/features/english-learning/grammar";

const baseUrl = "/api/english-learning/progress";
const lastKey = (scope: string) => `english-grammar-last-v1:${scope}`;
const progressKey = (scope: string, id: string) => `english-grammar-progress-v3:${scope}:${id}`;

export class SessionChanged extends Error {}

// Older v2 keys were global to the browser. Leave them untouched: they cannot
// safely be ascribed to the current user, even on a single-user device.
export function rememberTopic(scope: string, id: string) {
  try { localStorage.setItem(lastKey(scope), id); } catch { /* Storage is optional. */ }
}

// Remember a position only, never the learner's free text or answer.
const stepKey = (scope: string, id: string) => `english-grammar-step-v1:${scope}:${id}`;
export function readStep(scope: string, topicId: string) {
  try { return localStorage.getItem(stepKey(scope, topicId)); } catch { return null; }
}
export function rememberStep(scope: string, topicId: string, exerciseId: string) {
  try { localStorage.setItem(stepKey(scope, topicId), exerciseId); } catch { /* Storage is optional. */ }
}

export type LocalProgress = { completed: string[]; pending: string[] };

export function readProgress(scope: string, id: string): LocalProgress {
  const empty = { completed: [], pending: [] };
  try {
    const payload = JSON.parse(localStorage.getItem(progressKey(scope, id)) ?? "null");
    const ids = (list: unknown): string[] => Array.isArray(list)
      ? [...new Set(list.filter((value) => typeof value === "string"))] : [];
    return payload ? { completed: ids(payload.completed), pending: ids(payload.pending) } : empty;
  } catch { return empty; }
}

export function writeProgress(scope: string, id: string, value: LocalProgress) {
  try {
    localStorage.setItem(progressKey(scope, id), JSON.stringify(value));
    return true;
  } catch { return false; }
}

type ProgressResponse = {
  progress: { completedExerciseIds: string[] };
  isCorrect?: boolean;
};

export async function progressRequest<T = ProgressResponse>(
  scope: string, query: string, signal: AbortSignal,
  method: "GET" | "POST" | "PUT" | "DELETE" = "GET", data?: object
): Promise<T> {
  const response = await fetch(baseUrl + query, {
    cache: "no-store", method, signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]),
    headers: {
      "x-english-practice-scope": scope,
      ...(data ? { "content-type": "application/json" } : {}),
    },
    body: data ? JSON.stringify(data) : undefined,
  });
  if (response.status === 409) throw new SessionChanged();
  if (!response.ok) throw new Error("Progress unavailable");
  return response.json() as Promise<T>;
}

type OverviewRecord = {
  topicId: string;
  completedCount: number;
  lastPracticedAt: string | null;
};
type Overview = { last?: string; counts: Record<string, number>; error?: "offline" | "changed" };

export function useGrammarOverview(catalog: GrammarCatalog, scope?: string) {
  const [overview, setOverview] = useState<Overview>({ counts: {} });
  useEffect(() => {
    if (!scope) return;
    const controller = new AbortController();
    async function load(owner: string) {
      let last: string | undefined;
      try { last = localStorage.getItem(lastKey(owner)) ?? undefined; } catch { /* Browser storage blocked. */ }
      if (!catalog.some((topic) => topic.id === last)) last = undefined;
      try {
        const { progress } = await progressRequest<{ progress: OverviewRecord[] }>(owner, "?overview=1", controller.signal);
        if (controller.signal.aborted) return;
        const counts: Record<string, number> = {};
        let latest: OverviewRecord | undefined;
        const index = new Map(progress.map((row) => [row.topicId, row]));
        for (const topic of catalog) {
          const row = index.get(topic.id);
          counts[topic.id] = Math.min(topic.total, Math.max(0, row?.completedCount ?? 0));
          if (row?.lastPracticedAt && row.lastPracticedAt > (latest?.lastPracticedAt ?? "")) latest = row;
        }
        setOverview({ last: last ?? latest?.topicId, counts });
      } catch (error) {
        if (controller.signal.aborted) return;
        if (error instanceof SessionChanged) return setOverview({ error: "changed", counts: {} });
        const counts: Record<string, number> = {};
        for (const topic of catalog) {
          const saved = readProgress(owner, topic.id);
          if (saved.completed.length) counts[topic.id] = Math.min(topic.total, saved.completed.length);
        }
        setOverview({ last, counts, error: "offline" });
      }
    }
    void load(scope);
    return () => controller.abort();
  }, [catalog, scope]);
  return { ...overview, lastTopic: catalog.find((item) => item.id === overview.last) };
}
