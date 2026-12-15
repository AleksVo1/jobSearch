"use client";

import { useSyncExternalStore } from "react";

import { useLanguage } from "@/components/providers/language-provider";
import type { PracticeStore } from "@/features/english-learning/practice-store";

export const narrow = "mx-auto flex w-full min-w-0 max-w-2xl flex-col gap-4 [overflow-wrap:anywhere]";
export const panel = "flex min-w-0 flex-col gap-3.5 rounded-[1.25rem] border bg-card p-4 text-card-foreground shadow-sm sm:p-6";
export const title = "text-2xl font-bold tracking-tight sm:text-3xl";
export const promptTitle = "scroll-mt-36 text-xl leading-snug font-bold tracking-tight sm:text-2xl";
export const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
export const primary = "inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-primary px-3 py-3 text-center text-sm font-bold text-primary-foreground disabled:bg-muted disabled:text-muted-foreground " + focus;
export const quiet = "inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-xl px-1.5 py-2 text-sm font-semibold text-primary enabled:hover:bg-muted disabled:text-muted-foreground " + focus;
export const segmented = "grid min-w-0 gap-1 rounded-2xl border bg-muted p-1";
export const segment = "min-h-11 min-w-11 rounded-xl px-1 py-1 text-sm font-bold text-muted-foreground aria-pressed:bg-card aria-pressed:text-primary aria-pressed:shadow-sm " + focus;

const subscribe = () => () => {};
// No browser data or generated ids in the server-rendered tree.
export function usePracticeReady() {
  return useSyncExternalStore(subscribe, () => true, () => false);
}

export function PracticeMeter({ position, total }: { position: number; total: number }) {
  return (
    <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-muted">
      <div className="h-full rounded-full bg-primary" style={{ width: total ? (100 * position) / total + "%" : 0 }} />
    </div>
  );
}

export function StorageNotice({ mode, reload }: { mode: PracticeStore["mode"]; reload: () => void }) {
  const uk = useLanguage().language === "uk";
  if (mode === "local") return null;
  const message = {
    temporary: uk ? "Тимчасова практика. Зміни не збережуться після виходу з розділу." : "Temporary practice. Changes won’t be saved when you leave this section.",
    unreadable: uk ? "Збережені дані не вдалося прочитати. Ми їх не змінюємо. Ця практика тимчасова." : "We couldn’t read the saved data. It’s unchanged. This practice is temporary.",
    failed: uk ? "Не вдалося зберегти зміни в цьому браузері. Подальша практика тимчасова." : "Couldn’t save changes in this browser. Further practice is temporary.",
    conflict: uk ? "Дані змінилися в іншій вкладці. Останню дію не збережено." : "Another tab changed the saved data. Your last action wasn’t saved.",
  };
  return (
    <div className="flex flex-col items-start rounded-xl bg-warning px-3 py-2.5 text-sm text-warning-foreground" role="alert">
      {message[mode]}
      {mode === "conflict" && (
        <button type="button" className={quiet} onClick={reload}>{uk ? "Завантажити останні дані" : "Reload saved data"}</button>
      )}
    </div>
  );
}
