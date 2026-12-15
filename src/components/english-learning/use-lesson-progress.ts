"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { evaluateGrammarAnswer } from "@/features/english-learning/grammar-evaluation";
import type { GrammarExercise, GrammarLesson } from "@/features/english-learning/grammar";
import {
  progressRequest, readProgress, readStep, rememberTopic, SessionChanged, writeProgress,
  type LocalProgress,
} from "./grammar-progress";

type SyncState = "loading" | "saving" | "synced" | "local" | "memory" | "changed" | "resetFailed";
const empty: LocalProgress = { completed: [], pending: [] };

export function useLessonProgress({ topic, combining, proofreader }: GrammarLesson, scope?: string) {
  const valid = useMemo(() => new Set(
    [...topic.exercises, ...combining, ...proofreader].map((item) => item.id)
  ), [topic, combining, proofreader]);
  const [resume, setResume] = useState<string>();
  const [progress, setProgress] = useState<LocalProgress>(empty);
  const [sync, setSync] = useState<SyncState>(scope ? "loading" : "memory");
  const controller = useRef<AbortController | null>(null);
  const query = `?topicId=${encodeURIComponent(topic.id)}`;
  const busy = sync === "loading" || sync === "saving" || sync === "changed";

  useEffect(() => {
    const current = new AbortController();
    controller.current = current;
    const { signal } = current;
    async function load(owner: string) {
      const local = readProgress(owner, topic.id);
      const cached = local.completed.filter((id) => valid.has(id));
      const pending = local.pending.filter((id) => cached.includes(id));
      try {
        const remote = await progressRequest(owner, query, signal);
        if (signal.aborted) return;
        let completed = remote.progress.completedExerciseIds.filter((id) => valid.has(id));
        // Only replay offline correct answers for this specific owner, never
        // server-confirmed cache entries (a reset on another device must win).
        const missing = pending.filter((id) => !completed.includes(id));
        if (missing.length) {
          const merged = await progressRequest(owner, "", signal, "PUT", {
            topicId: topic.id, completedExerciseIds: missing,
          });
          if (signal.aborted) return;
          completed = merged.progress.completedExerciseIds.filter((id) => valid.has(id));
        }
        const next = { completed: [...new Set(completed)], pending: [] };
        setProgress(next);
        writeProgress(owner, topic.id, next);
        setSync("synced");
      } catch (error) {
        if (signal.aborted) return;
        if (error instanceof SessionChanged) return setSync("changed");
        setProgress({ completed: cached, pending });
        setSync(cached.length ? "local" : "memory");
      }
      const step = readStep(owner, topic.id);
      if (step && valid.has(step)) setResume(step);
      rememberTopic(owner, topic.id);
    }
    if (scope) void load(scope);
    return () => {
      current.abort();
      controller.current = null;
    };
  }, [scope, topic.id, valid, query]);

  async function check(exercise: GrammarExercise, answer: string, selectedSegment: number | null) {
    const signal = controller.current?.signal;
    if (busy || !signal) return null;
    const localResult = evaluateGrammarAnswer(exercise, answer, selectedSegment);
    let result = localResult;
    let serverIds: string[] | undefined;
    if (scope) {
      setSync("saving");
      try {
        const payload = await progressRequest(scope, "", signal, "POST", {
          topicId: topic.id, exerciseId: exercise.id, answer,
          selectedSegment: exercise.type === "proofreader" ? selectedSegment : null,
        });
        if (signal.aborted) return null;
        if (typeof payload.isCorrect !== "boolean" || !Array.isArray(payload.progress?.completedExerciseIds)) {
          throw new Error("Incomplete progress response");
        }
        result = payload.isCorrect;
        serverIds = payload.progress.completedExerciseIds.filter((id) => valid.has(id));
      } catch (error) {
        if (signal.aborted) return null;
        if (error instanceof SessionChanged) {
          setSync("changed");
          return null;
        }
      }
    }
    const pending = new Set(progress.pending.filter((id) => !serverIds?.includes(id)));
    if (!serverIds && result) pending.add(exercise.id);
    const completed = new Set([...(serverIds ?? progress.completed), ...pending]);
    if (result) completed.add(exercise.id);
    const next = { completed: [...completed], pending: [...pending] };
    setProgress(next);
    const stored = scope && writeProgress(scope, topic.id, next);
    setSync(serverIds && !pending.size ? "synced" : stored ? "local" : "memory");
    return result;
  }

  async function reset() {
    const signal = controller.current?.signal;
    if (busy || !signal) return false;
    if (scope) {
      setSync("saving");
      try {
        const response = await progressRequest<{ success: boolean }>(scope, query, signal, "DELETE");
        if (signal.aborted) return false;
        if (!response.success) throw new Error("Reset not confirmed");
      } catch (error) {
        if (!signal.aborted) setSync(error instanceof SessionChanged ? "changed" : "resetFailed");
        return false;
      }
      writeProgress(scope, topic.id, empty);
      setSync("synced");
    }
    setProgress(empty);
    return true;
  }

  return { resume, completed: new Set(progress.completed), total: valid.size, busy, sync, check, reset };
}
