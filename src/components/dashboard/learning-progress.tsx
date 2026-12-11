"use client";

import { useEffect, useState } from "react";
import { sqlTrainerExercises } from "@/features/sql-trainer/exercises";

export function LearningProgress() {
  const [completed, setCompleted] = useState(0);
  useEffect(() => {
    try {
      const value: unknown = JSON.parse(localStorage.getItem("sql-trainer-completed-v1") ?? "[]");
      window.setTimeout(() => setCompleted(Array.isArray(value) ? value.length : 0), 0);
    } catch {
      window.setTimeout(() => setCompleted(0), 0);
    }
  }, []);
  const total = sqlTrainerExercises.length;
  const percent = total ? Math.round(completed / total * 100) : 0;
  return <a href="/sql-trainer" className="mb-2 block rounded-lg border p-3 hover:bg-muted"><div className="flex justify-between text-sm font-medium"><span>Тренажер SQL</span><span>{completed}/{total}</span></div><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-emerald-500" style={{width:`${percent}%`}}/></div><p className="mt-1 text-xs text-muted-foreground">{percent}% виконано</p></a>;
}
