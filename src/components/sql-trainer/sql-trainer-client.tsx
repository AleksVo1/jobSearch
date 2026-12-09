"use client";

import {
  BookOpenIcon,
  CheckCircle2Icon,
  ChevronDownIcon,
  CircleIcon,
  DatabaseIcon,
  LightbulbIcon,
  LoaderCircleIcon,
  PlayIcon,
  RotateCcwIcon,
  SparklesIcon,
  Table2Icon,
  XCircleIcon,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  sqlTrainerExercises,
  sqlKnowledgeTopics,
  sqlTrainerLevelLabels,
  sqlTrainerTables,
  type SqlTrainerLevel,
} from "@/features/sql-trainer/exercises";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "sql-trainer-completed-v1";

type QueryResult = {
  isCorrect: boolean;
  columns: string[];
  rows: Array<Record<string, unknown>>;
  rowCount: number;
  truncated: boolean;
};

const levelClasses: Record<SqlTrainerLevel, string> = {
  beginner: "bg-emerald-100 text-emerald-800 hover:bg-emerald-100",
  intermediate: "bg-amber-100 text-amber-800 hover:bg-amber-100",
  advanced: "bg-violet-100 text-violet-800 hover:bg-violet-100",
};

const exerciseLevels: SqlTrainerLevel[] = ["beginner", "intermediate", "advanced"];

function displayValue(value: unknown) {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "boolean") return value ? "TRUE" : "FALSE";
  return String(value);
}

export function SqlTrainerClient({ initialExerciseId }: { initialExerciseId?: string }) {
  const [selectedId, setSelectedId] = useState(initialExerciseId ?? sqlTrainerExercises[0].id);
  const [query, setQuery] = useState("SELECT ");
  const [result, setResult] = useState<QueryResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [showAnswer, setShowAnswer] = useState(false);
  const [completed, setCompleted] = useState<Set<string>>(new Set());
  const [expandedTables, setExpandedTables] = useState<Set<string>>(new Set());

  const exercise = useMemo(
    () => sqlTrainerExercises.find((item) => item.id === selectedId) ?? sqlTrainerExercises[0],
    [selectedId]
  );

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      try {
        const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]") as string[];
        setCompleted(new Set(saved));
      } catch {
        setCompleted(new Set());
      }
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, []);

  function selectExercise(id: string) {
    setSelectedId(id);
    setQuery("SELECT ");
    setResult(null);
    setError(null);
    setShowAnswer(false);
  }

  function saveCompleted(next: Set<string>) {
    setCompleted(next);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(next)));
  }

  async function runQuery() {
    setRunning(true);
    setError(null);
    setResult(null);

    try {
      const response = await fetch("/api/sql-trainer/run", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ exerciseId: exercise.id, query }),
      });
      const payload = (await response.json()) as QueryResult & { error?: string };

      if (!response.ok) throw new Error(payload.error ?? "The query could not be executed.");
      setResult(payload);

      if (payload.isCorrect && !completed.has(exercise.id)) {
        const next = new Set(completed);
        next.add(exercise.id);
        saveCompleted(next);
      }
    } catch (runError) {
      setError(runError instanceof Error ? runError.message : "The query could not be executed.");
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="grid gap-4 xl:grid-cols-[1.45fr_0.75fr]">
        <Card className="bg-white">
          <CardHeader className="gap-4">
            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary">SQL-тренажер</Badge>
              <Badge variant="outline">Безпечне навчальне середовище</Badge>
            </div>
            <div>
              <CardTitle className="text-2xl">Практика SQL на реалістичних даних</CardTitle>
              <CardDescription className="mt-2 max-w-2xl">
                Виконуйте SELECT-запити, одразу перевіряйте результат і переходьте від фільтрації до JOIN, агрегацій та підзапитів.
              </CardDescription>
            </div>
          </CardHeader>
        </Card>

        <div className="grid grid-cols-2 gap-3">
          <Card size="sm">
            <CardHeader className="px-4 pb-1 pt-4"><CardTitle className="text-sm text-muted-foreground">Вправи</CardTitle></CardHeader>
            <CardContent className="px-4 pb-4 text-3xl font-semibold">{sqlTrainerExercises.length}</CardContent>
          </Card>
          <Card size="sm">
            <CardHeader className="px-4 pb-1 pt-4"><CardTitle className="text-sm text-muted-foreground">Виконано</CardTitle></CardHeader>
            <CardContent className="px-4 pb-4 text-3xl font-semibold text-emerald-700">{completed.size}</CardContent>
          </Card>
          <Card size="sm" className="col-span-2">
            <CardContent className="px-4 py-4">
              <div className="mb-2 flex items-center justify-between text-xs text-slate-500">
                <span>Прогрес</span><span>{Math.round((completed.size / sqlTrainerExercises.length) * 100)}%</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${(completed.size / sqlTrainerExercises.length) * 100}%` }} />
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="grid gap-4 xl:grid-cols-[20rem_minmax(0,1fr)]">
        <Card className="overflow-hidden">
          <CardHeader>
            <CardTitle>Вправи</CardTitle>
            <CardDescription>Від базових запитів до складних сценаріїв</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 px-3 pb-4">
            {exerciseLevels.map((level) => {
              const levelExercises = sqlTrainerExercises.filter((item) => item.level === level);
              const completedInLevel = levelExercises.filter((item) => completed.has(item.id)).length;

              return (
                <details
                  key={level}
                  name="exercise-level"
                  className="group overflow-hidden rounded-2xl border border-slate-200 bg-white open:border-slate-300"
                >
                  <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
                    <Badge className={cn("rounded-full", levelClasses[level])}>{sqlTrainerLevelLabels[level]}</Badge>
                    <span className="ml-auto text-xs text-slate-500">{completedInLevel}/{levelExercises.length} completed</span>
                    <ChevronDownIcon className="size-4 shrink-0 text-slate-400 transition-transform group-open:rotate-180" />
                  </summary>
                  <div
                    className="max-h-72 space-y-2 overflow-y-auto overscroll-contain border-t border-slate-100 p-2 [scrollbar-gutter:stable]"
                    aria-label={`${sqlTrainerLevelLabels[level]} exercises`}
                    tabIndex={0}
                  >
                    {levelExercises.map((item, index) => {
                      const active = item.id === exercise.id;
                      const done = completed.has(item.id);

                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => selectExercise(item.id)}
                          className={cn(
                            "flex w-full items-start gap-3 rounded-xl border p-3 text-left transition",
                            active ? "border-slate-900 bg-slate-900 text-white shadow-sm" : "border-slate-200 bg-white hover:bg-slate-50"
                          )}
                        >
                          {done ? <CheckCircle2Icon className={cn("mt-0.5 size-5 shrink-0", active ? "text-emerald-300" : "text-emerald-600")} /> : <CircleIcon className={cn("mt-0.5 size-5 shrink-0", active ? "text-slate-400" : "text-slate-300")} />}
                          <span className="min-w-0 flex-1">
                            <span className={cn("block text-xs", active ? "text-white/60" : "text-slate-400")}>Exercise {index + 1}</span>
                            <span className="mt-0.5 block text-sm font-semibold">{item.title}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </details>
              );
            })}
          </CardContent>
        </Card>

        <div className="grid min-w-0 gap-4">
          <Card>
            <CardHeader className="gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge className={cn("rounded-full", levelClasses[exercise.level])}>{sqlTrainerLevelLabels[exercise.level]}</Badge>
                <Badge variant="outline" className="rounded-full border-slate-200">{exercise.id}</Badge>
              </div>
              <CardTitle>{exercise.title}</CardTitle>
              <CardDescription className="max-w-prose text-sm leading-6 text-slate-700">{exercise.task}</CardDescription>
              <details className="max-w-prose rounded-xl border border-amber-200/80 bg-amber-50/70 px-3.5 py-2.5 text-sm text-amber-950">
                <summary className="flex cursor-pointer list-none items-center gap-2 font-medium [&::-webkit-details-marker]:hidden">
                  <LightbulbIcon className="size-4 shrink-0 text-amber-700" />
                  <span>Підказка до задачі</span>
                </summary>
                <p className="mt-2 leading-6 text-amber-900">{exercise.hint}</p>
              </details>
            </CardHeader>
            <CardContent className="grid gap-4">
              <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2 text-xs text-slate-400">
                  <span>query.sql</span><span>SELECT only</span>
                </div>
                <textarea
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") void runQuery();
                  }}
                  spellCheck={false}
                  aria-label="SQL query editor"
                  className="min-h-56 w-full resize-y bg-transparent p-4 font-mono text-sm leading-6 text-emerald-100 outline-none placeholder:text-slate-600"
                  placeholder="SELECT ..."
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <Button onClick={() => void runQuery()} disabled={running || !query.trim()} className="rounded-xl">
                  {running ? <LoaderCircleIcon className="animate-spin" /> : <PlayIcon />}
                  Run query
                </Button>
                <Button variant="outline" className="rounded-xl" onClick={() => { setQuery("SELECT "); setResult(null); setError(null); }}>
                  <RotateCcwIcon /> Clear
                </Button>
                <Button variant="outline" className="rounded-xl" onClick={() => setShowAnswer((current) => !current)}>
                  <SparklesIcon /> {showAnswer ? "Hide answer" : "Generate correct answer"}
                </Button>
              </div>

              <details className="rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5 text-xs text-slate-700">
                <summary className="flex cursor-pointer list-none items-center gap-2 font-medium text-slate-900 [&::-webkit-details-marker]:hidden">
                  <DatabaseIcon className="size-3.5 text-teal-700" />
                  <span>Швидка схема таблиць БД ({sqlTrainerTables.length})</span>
                </summary>
                <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                  {sqlTrainerTables.map((table) => (
                    <div key={table.name} className="rounded-lg border border-slate-200 bg-white px-2.5 py-2">
                      <code className="font-semibold text-slate-950">{table.name}</code>
                      <p className="mt-1 leading-5 text-slate-600">{table.columns.map((c) => c.name).join(", ")}</p>
                    </div>
                  ))}
                </div>
              </details>

              {showAnswer ? (
                <div className="rounded-2xl border border-sky-200 bg-sky-50 p-4">
                  <div className="mb-2 text-sm font-semibold text-sky-900">Correct query</div>
                  <pre className="overflow-x-auto whitespace-pre-wrap font-mono text-sm leading-6 text-sky-950">{exercise.expectedQuery}</pre>
                  <div className="mt-4 border-t border-sky-200 pt-3">
                    <div className="text-sm font-semibold text-sky-900">How it works</div>
                    <p className="mt-1 max-w-prose text-sm leading-6 text-sky-900/80">{exercise.explanation}</p>
                  </div>
                  <Button size="sm" variant="outline" className="mt-3 rounded-xl bg-white" onClick={() => { setQuery(exercise.expectedQuery); setResult(null); setError(null); }}>
                    Insert into editor
                  </Button>
                </div>
              ) : null}

              {error ? (
                <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                  <XCircleIcon className="mt-0.5 size-5 shrink-0" /><span><strong>SQL error:</strong> {error}</span>
                </div>
              ) : null}

              {result ? (
                <div className="grid gap-3">
                  <div className={cn("flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm", result.isCorrect ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-800")}>
                    {result.isCorrect ? <CheckCircle2Icon className="mt-0.5 size-5 shrink-0" /> : <XCircleIcon className="mt-0.5 size-5 shrink-0" />}
                    <span>{result.isCorrect ? "Correct! The result matches the exercise." : "The query ran, but the result does not match the exercise. Check the columns, conditions, and grouping."}</span>
                  </div>
                  <ResultTable result={result} />
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </section>

      <Card>
        <details className="group">
          <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
            <CardHeader className="gap-1 px-4 py-4">
              <div className="flex items-center gap-2">
                <BookOpenIcon className="size-4 text-teal-700" />
                <CardTitle className="text-lg">SQL Knowledge Base</CardTitle>
                <ChevronDownIcon className="ml-auto size-4 shrink-0 text-slate-400 transition-transform group-open:rotate-180" />
              </div>
              <CardDescription className="text-xs">
                Open a topic to see what it does, when to use it, its syntax, and a working example.
              </CardDescription>
            </CardHeader>
          </summary>
          <CardContent className="grid gap-2 px-4 pb-4 lg:grid-cols-2">
            {sqlKnowledgeTopics.map((topic) => (
              <details
                key={topic.keyword}
                className="group/topic overflow-hidden rounded-xl border border-slate-200 bg-white open:border-teal-200 open:shadow-sm"
              >
                <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2.5 [&::-webkit-details-marker]:hidden">
                  <code className="rounded-md bg-slate-900 px-2 py-0.5 text-xs font-semibold text-emerald-300">{topic.keyword}</code>
                  <span className="min-w-0 flex-1 text-xs text-slate-600">{topic.summary}</span>
                  <ChevronDownIcon className="size-3.5 shrink-0 text-slate-400 transition-transform group-open/topic:rotate-180" />
                </summary>
                <div className="grid gap-3 border-t border-slate-100 px-3 pb-3 pt-2.5">
                  <p className="text-xs leading-5 text-slate-700">{topic.explanation}</p>
                  <div className="grid gap-3">
                    <div>
                      <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">Syntax</div>
                      <pre className="overflow-x-auto whitespace-pre-wrap rounded-lg bg-slate-950 p-2.5 font-mono text-[11px] leading-4 text-slate-200">{topic.syntax}</pre>
                    </div>
                    <div>
                      <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">Examples</div>
                      <pre className="overflow-x-auto whitespace-pre-wrap rounded-lg bg-teal-50 p-2.5 font-mono text-[11px] leading-4 text-teal-950">{topic.example}</pre>
                      <div className="mt-2 grid gap-2">
                        {topic.examples.map((example, index) => (
                          <pre key={index} className="overflow-x-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-2.5 font-mono text-[11px] leading-4 text-slate-800">{example}</pre>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </details>
            ))}
          </CardContent>
        </details>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2"><DatabaseIcon className="size-5 text-teal-700" /><CardTitle>Training Database</CardTitle></div>
          <CardDescription>Schema and sample data. Every query runs against an isolated copy of these tables.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 xl:grid-cols-2">
          {sqlTrainerTables.map((table) => (
            <div key={table.name} className="min-w-0 overflow-hidden rounded-2xl border border-slate-200">
              <div className="flex items-center justify-between gap-3 bg-slate-50 px-4 py-3">
                <div className="flex items-center gap-2"><Table2Icon className="size-4 text-teal-700" /><code className="font-semibold text-slate-950">{table.name}</code></div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500">{table.rows.length} rows · {table.columns.length} columns</span>
                  {table.rows.length > 4 ? (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 rounded-lg bg-white px-2 text-xs"
                      onClick={() => setExpandedTables((current) => {
                        const next = new Set(current);
                        if (next.has(table.name)) next.delete(table.name);
                        else next.add(table.name);
                        return next;
                      })}
                    >
                      {expandedTables.has(table.name) ? "Collapse" : "All data"}
                    </Button>
                  ) : null}
                </div>
              </div>
              <div className="border-y border-slate-200 px-4 py-2 text-xs text-slate-500">{table.description}</div>
              <div className="overflow-x-auto">
                <table className="min-w-full text-xs">
                  <thead><tr className="bg-white">{table.columns.map((column) => <th key={column.name} className="border-b border-slate-200 px-3 py-2 text-left font-semibold text-slate-700"><span>{column.name}</span>{column.key ? <span className="ml-1 text-[10px] text-teal-700">{column.key}</span> : null}<span className="block font-normal text-slate-400">{column.type}</span></th>)}</tr></thead>
                  <tbody>{(expandedTables.has(table.name) ? table.rows : table.rows.slice(0, 4)).map((row, index) => <tr key={index}>{table.columns.map((column) => <td key={column.name} className="border-b border-slate-100 px-3 py-2 whitespace-nowrap text-slate-600">{displayValue(row[column.name])}</td>)}</tr>)}</tbody>
                </table>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

function ResultTable({ result }: { result: QueryResult }) {
  if (result.rows.length === 0) {
    return <div className="rounded-2xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500">The query returned 0 rows.</div>;
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200">
      <div className="flex items-center justify-between bg-slate-50 px-4 py-2 text-xs text-slate-500"><span>Result</span><span>{result.rowCount} rows{result.truncated ? " · first 100 shown" : ""}</span></div>
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead><tr>{result.columns.map((column) => <th key={column} className="border-b border-r border-slate-200 bg-white px-3 py-2 text-left font-semibold text-slate-800 last:border-r-0">{column}</th>)}</tr></thead>
          <tbody>{result.rows.map((row, index) => <tr key={index}>{result.columns.map((column) => <td key={column} className="border-b border-r border-slate-100 px-3 py-2 whitespace-nowrap text-slate-600 last:border-r-0">{displayValue(row[column])}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}
