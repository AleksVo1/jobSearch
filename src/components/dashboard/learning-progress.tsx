"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useLanguage } from "@/components/providers/language-provider";
import { SQL_TRAINER_EXERCISE_COUNT } from "@/features/sql-trainer/constants";

export function LearningProgress() {
  const { language } = useLanguage();
  const [completed, setCompleted] = useState(0);
  useEffect(() => {
    try {
      const value: unknown = JSON.parse(localStorage.getItem("sql-trainer-completed-v1") ?? "[]");
      window.setTimeout(() => setCompleted(Array.isArray(value) ? value.length : 0), 0);
    } catch {
      window.setTimeout(() => setCompleted(0), 0);
    }
  }, []);
  const total = SQL_TRAINER_EXERCISE_COUNT;
  const percent = total ? Math.round(completed / total * 100) : 0;
  return (
    <Link
      href="/sql-trainer"
      data-native-i18n
      className="mb-1 block rounded-lg border border-border/70 bg-background p-3 transition-colors hover:border-primary/35 hover:bg-muted/40"
    >
      <div className="flex items-center justify-between text-sm font-semibold">
        <span>{language === "uk" ? "Тренажер SQL" : "SQL Trainer"}</span>
        <span className="flex items-center gap-3 font-normal text-muted-foreground">
          {completed}/{total}
          <span aria-hidden className="text-lg">→</span>
        </span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-emerald-500 transition-[width]" style={{ width: `${percent}%` }} />
      </div>
      <p className="mt-1.5 text-xs text-muted-foreground">
        {language === "uk" ? `${percent}% виконано` : `${percent}% completed`}
      </p>
    </Link>
  );
}
