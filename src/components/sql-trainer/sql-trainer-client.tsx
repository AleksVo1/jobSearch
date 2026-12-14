"use client";

import {
  CheckCircle2Icon,
  ChevronDownIcon,
  CircleIcon,
  LightbulbIcon,
  LoaderCircleIcon,
  PlayIcon,
  RotateCcwIcon,
  SparklesIcon,
  XCircleIcon,
} from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";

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
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";

const STORAGE_KEY = "sql-trainer-completed-v1";

type QueryResult = {
  isCorrect: boolean;
  columns: string[];
  rows: Array<Record<string, unknown>>;
  rowCount: number;
  truncated: boolean;
};

const levelClasses: Record<SqlTrainerLevel, string> = {
  beginner: "bg-success text-success-foreground",
  intermediate: "bg-warning text-warning-foreground",
  advanced: "bg-info text-info-foreground",
};

const exerciseLevels: SqlTrainerLevel[] = ["beginner", "intermediate", "advanced"];

const panels = [
  { id: "schema", label: `Схема БД (${sqlTrainerTables.length})` },
  { id: "result", label: "Результат запиту" },
  { id: "knowledge", label: "База знань SQL" },
] as const;

type PanelId = (typeof panels)[number]["id"];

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
  const [activePanel, setActivePanel] = useState<PanelId>("schema");
  const panelId = useId();
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [selectedTable, setSelectedTable] = useState(sqlTrainerTables[0].name);
  const [exercisePickerOpen, setExercisePickerOpen] = useState(false);
  const lineNumbersRef = useRef<HTMLDivElement>(null);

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
      setActivePanel("result");

      if (payload.isCorrect && !completed.has(exercise.id)) {
        const next = new Set(completed);
        next.add(exercise.id);
        saveCompleted(next);
      }
    } catch (runError) {
      setError(runError instanceof Error ? runError.message : "The query could not be executed.");
      setActivePanel("result");
    } finally {
      setRunning(false);
    }
  }

  const progress = Math.round((completed.size / sqlTrainerExercises.length) * 100);

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
          <div>
            <h1 className="text-xl font-semibold">Тренажер SQL</h1>
            <CardDescription className="mt-1">Практика SQL на реалістичних даних</CardDescription>
          </div>
          <div className="grid w-full min-w-0 grid-cols-[auto_1fr_auto] items-center gap-2 sm:max-w-md">
            <span className="text-sm font-medium">Виконано: {completed.size} / {sqlTrainerExercises.length}</span>
            <progress className="h-2 w-full min-w-0 overflow-hidden rounded-full [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:bg-primary" aria-label="Прогрес виконання вправ" value={completed.size} max={sqlTrainerExercises.length} />
            <span className="text-sm font-semibold tabular-nums text-success-foreground">{progress}%</span>
          </div>
        </CardContent>
      </Card>

      <section className="grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
        <Card className="sticky top-20 hidden h-fit max-h-[calc(100vh-6rem)] overflow-auto lg:block">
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
                  className="group overflow-hidden rounded-2xl border border-border bg-card open:border-input"
                >
                  <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
                    <Badge className={cn("rounded-full", levelClasses[level])}>{sqlTrainerLevelLabels[level]}</Badge>
                    <span className="ml-auto text-xs text-muted-foreground">{completedInLevel}/{levelExercises.length} completed</span>
                    <ChevronDownIcon className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
                  </summary>
                  <div
                    className="max-h-72 space-y-2 overflow-y-auto overscroll-contain border-t border-border p-2 [scrollbar-gutter:stable]"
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
                            active ? "border-primary bg-accent text-accent-foreground" : "border-border bg-card text-card-foreground hover:bg-muted"
                          )}
                        >
                          {done ? <CheckCircle2Icon className="mt-0.5 size-5 shrink-0 text-success-foreground" /> : <CircleIcon className="mt-0.5 size-5 shrink-0 text-muted-foreground" />}
                          <span className="min-w-0 flex-1">
                            <span className="block text-xs text-muted-foreground">Exercise {index + 1}</span>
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
          <Button variant="outline" className="h-11 justify-between lg:hidden" onClick={() => setExercisePickerOpen(true)}>
            <span className="truncate">Вправа: {exercise.title} ({completed.size}/{sqlTrainerExercises.length})</span><ChevronDownIcon className="ml-2 size-4 shrink-0" />
          </Button>
          <Sheet open={exercisePickerOpen} onOpenChange={setExercisePickerOpen}>
            <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto rounded-t-2xl">
              <SheetHeader><SheetTitle>Оберіть вправу</SheetTitle><SheetDescription>Рівень і завдання</SheetDescription></SheetHeader>
              <div className="space-y-3 px-4 pb-5">{exerciseLevels.map((level) => {
                const items = sqlTrainerExercises.filter((item) => item.level === level);
                return <details key={level} open={level === exercise.level} className="rounded-xl border border-border">
                  <summary className="flex cursor-pointer items-center gap-2 p-3"><Badge className={cn("rounded-full", levelClasses[level])}>{sqlTrainerLevelLabels[level]}</Badge><span className="ml-auto text-xs text-muted-foreground">{items.filter((item) => completed.has(item.id)).length}/{items.length}</span><ChevronDownIcon className="size-4" /></summary>
                  <div className="max-h-56 space-y-1 overflow-y-auto border-t p-2">{items.map((item, index) => <button key={item.id} onClick={() => { selectExercise(item.id); setExercisePickerOpen(false); }} className={cn("w-full rounded-lg p-3 text-left text-sm", item.id === exercise.id ? "bg-accent text-accent-foreground" : "hover:bg-muted")}>{index + 1}. {item.title}</button>)}</div>
                </details>;
              })}</div>
            </SheetContent>
          </Sheet>
          <Card>
            <CardHeader className="gap-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2"><Badge className={cn("rounded-full", levelClasses[exercise.level])}>{sqlTrainerLevelLabels[exercise.level]}</Badge><Badge variant="outline" className="rounded-full border-border">{exercise.id}</Badge></div>
                <details className="relative ml-auto">
                  <summary className="flex h-9 cursor-pointer list-none items-center gap-2 rounded-lg border border-border bg-warning px-3 text-sm font-medium text-warning-foreground [&::-webkit-details-marker]:hidden"><LightbulbIcon className="size-4" /> Підказка</summary>
                  <div className="absolute right-0 z-20 mt-2 w-[min(20rem,calc(100vw-3rem))] rounded-xl border border-border bg-warning p-3 text-sm leading-5 text-warning-foreground shadow-lg">{exercise.hint}</div>
                </details>
              </div>
              <CardTitle>{exercise.title}</CardTitle>
              <CardDescription className="max-w-prose text-sm leading-6 text-muted-foreground">{exercise.task}</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4">
              <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2 text-xs text-slate-400">
                  <span>query.sql</span><span className="rounded-full bg-slate-800 px-2 py-1">SELECT only</span>
                </div>
                <div className="flex min-h-[160px] bg-slate-950 font-mono text-sm leading-6">
                  <div ref={lineNumbersRef} aria-hidden="true" className="max-h-[28rem] min-w-12 overflow-hidden border-r border-slate-800 px-3 py-4 text-right text-slate-400">{Array.from({ length: Math.max(4, query.split("\n").length) }, (_, index) => <div key={index}>{index + 1}</div>)}</div>
                  <textarea value={query} onChange={(event) => setQuery(event.target.value)} onScroll={(event) => { if (lineNumbersRef.current) lineNumbersRef.current.scrollTop = event.currentTarget.scrollTop; }} onKeyDown={(event) => { if ((event.metaKey || event.ctrlKey) && event.key === "Enter") void runQuery(); }} spellCheck={false} aria-label="SQL query editor" className="min-h-[160px] max-h-[28rem] w-full min-w-0 resize-y bg-transparent px-4 py-4 font-mono text-sm leading-6 text-emerald-100 outline-none placeholder:text-slate-400" placeholder="SELECT ..." />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
                <Button onClick={() => void runQuery()} disabled={running || !query.trim()} className="col-span-2 h-11 rounded-xl sm:col-span-1">
                  {running ? <LoaderCircleIcon className="animate-spin" /> : <PlayIcon />}
                  Виконати запит <span className="hidden rounded bg-primary-foreground/15 px-1.5 py-0.5 text-[10px] sm:inline">⌘↵</span>
                </Button>
                <Button variant="outline" className="h-auto min-h-11 min-w-0 whitespace-normal rounded-xl" onClick={() => { setQuery("SELECT "); setResult(null); setError(null); }}>
                  <RotateCcwIcon /> Очистити
                </Button>
                <Button variant="outline" className="h-auto min-h-11 min-w-0 whitespace-normal rounded-xl sm:ml-auto" onClick={() => setShowAnswer((current) => !current)}>
                  <SparklesIcon /> {showAnswer ? "Сховати рішення" : "Показати рішення"}
                </Button>
              </div>

              {showAnswer ? (
                <div className="rounded-2xl border border-border bg-info p-4 text-info-foreground">
                  <div className="mb-2 text-sm font-semibold">Correct query</div>
                  <pre className="overflow-x-auto whitespace-pre-wrap font-mono text-sm leading-6">{exercise.expectedQuery}</pre>
                  <div className="mt-4 border-t border-border pt-3">
                    <div className="text-sm font-semibold">How it works</div>
                    <p className="mt-1 max-w-prose text-sm leading-6">{exercise.explanation}</p>
                  </div>
                  <Button size="sm" variant="outline" className="mt-3 rounded-xl" onClick={() => { setQuery(exercise.expectedQuery); setResult(null); setError(null); }}>
                    Вставити в редактор
                  </Button>
                </div>
              ) : null}

              {error ? (
                <div className="flex items-start gap-3 rounded-2xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-foreground">
                  <XCircleIcon className="mt-0.5 size-5 shrink-0 text-destructive" /><span><strong>SQL error:</strong> {error}</span>
                </div>
              ) : null}

            </CardContent>
          </Card>
        </div>
      </section>

      <Card className="min-w-0 overflow-hidden">
        <div role="tablist" aria-label="SQL довідкова панель" className="flex min-w-0 flex-wrap gap-x-1 border-b border-border px-2">
          {panels.map((tab, index) => (
            <button
              key={tab.id}
              id={`${panelId}-tab-${tab.id}`}
              ref={(element) => { tabRefs.current[index] = element; }}
              type="button"
              role="tab"
              aria-controls={`${panelId}-panel-${tab.id}`}
              aria-selected={activePanel === tab.id}
              tabIndex={activePanel === tab.id ? 0 : -1}
              onClick={() => setActivePanel(tab.id)}
              onKeyDown={(event) => {
                let nextIndex: number;
                switch (event.key) {
                  case "ArrowLeft": nextIndex = (index + panels.length - 1) % panels.length; break;
                  case "ArrowRight": nextIndex = (index + 1) % panels.length; break;
                  case "Home": nextIndex = 0; break;
                  case "End": nextIndex = panels.length - 1; break;
                  default: return;
                }
                event.preventDefault();
                setActivePanel(panels[nextIndex].id);
                tabRefs.current[nextIndex]?.focus();
              }}
              className={cn(
                "min-h-11 min-w-0 rounded-t-md border-b-2 px-2 py-2 text-sm font-medium focus-visible:outline-offset-[-3px] sm:px-4",
                activePanel === tab.id ? "border-primary bg-accent text-accent-foreground" : "border-transparent text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <CardContent className="min-w-0 p-4 sm:p-5">
          {panels.map(({ id }) => (
            <div key={id} id={`${panelId}-panel-${id}`} role="tabpanel" aria-labelledby={`${panelId}-tab-${id}`} hidden={activePanel !== id} tabIndex={0} className="min-w-0">
              {activePanel === "schema" && id === "schema" ? (() => {
                const table = sqlTrainerTables.find((item) => item.name === selectedTable) ?? sqlTrainerTables[0];
                return (
                  <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
                    <div role="group" aria-label="Таблиці бази даних" className="flex min-w-0 flex-wrap gap-2">
                      {sqlTrainerTables.map((item) => (
                        <button
                          key={item.name}
                          type="button"
                          aria-pressed={item.name === table.name}
                          onClick={() => setSelectedTable(item.name)}
                          className={cn(
                            "min-h-11 max-w-full rounded-full border px-3 py-1.5 text-sm [overflow-wrap:anywhere]",
                            item.name === table.name ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-card-foreground hover:bg-muted"
                          )}
                        >{item.name}</button>
                      ))}
                    </div>
                    <div className="min-w-0 overflow-hidden rounded-xl border border-border">
                      <div className="flex flex-wrap items-center justify-between gap-2 bg-muted px-4 py-3">
                        <div>
                          <code className="font-semibold text-foreground">{table.name}</code>
                          <span className="ml-2 text-xs text-muted-foreground">{table.rows.length} рядків · {table.columns.length} колонок</span>
                        </div>
                        {table.rows.length > 5 && (
                          <Button size="sm" variant="outline" aria-expanded={expandedTables.has(table.name)} onClick={() => setExpandedTables((current) => {
                            const next = new Set(current);
                            if (next.has(table.name)) next.delete(table.name);
                            else next.add(table.name);
                            return next;
                          })}>{expandedTables.has(table.name) ? "Згорнути" : "Усі дані"}</Button>
                        )}
                      </div>
                      <div className="border-t border-border px-4 py-2 text-xs text-muted-foreground">{table.description}</div>
                      <div key={table.name} role="region" aria-label={`Дані таблиці ${table.name}`} tabIndex={0} className="min-w-0 max-w-full overflow-x-auto overscroll-x-contain focus-visible:outline-offset-[-3px]">
                        <table className="w-full min-w-max text-xs">
                          <thead><tr className="bg-muted">{table.columns.map((column, index) => (
                            <th key={column.name} scope="col" className={cn("border-b border-border px-3 py-2 text-left font-semibold text-foreground", index === 0 && "sticky left-0 z-10 bg-muted")}>
                              <span>{column.name}</span>
                              {column.key && <span className="ml-1 rounded bg-info px-1 text-[10px] text-info-foreground">{column.key}</span>}
                              <span className="block font-normal text-muted-foreground">{column.type}</span>
                            </th>
                          ))}</tr></thead>
                          <tbody>{(expandedTables.has(table.name) ? table.rows : table.rows.slice(0, 5)).map((row, index) => (
                            <tr key={index}>{table.columns.map((column, columnIndex) => (
                              <td key={column.name} className={cn("whitespace-nowrap border-b border-border px-3 py-2 text-muted-foreground", columnIndex === 0 && "sticky left-0 bg-card font-medium text-card-foreground")}>{displayValue(row[column.name])}</td>
                            ))}</tr>
                          ))}</tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                );
              })() : null}
              {activePanel === "result" && id === "result" ? <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
                {error && <div className="flex items-start gap-3 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-foreground"><XCircleIcon className="mt-0.5 size-5 shrink-0 text-destructive" /><span><strong>Помилка SQL:</strong> {error}</span></div>}
                {result ? <><div className={cn("flex items-start gap-3 rounded-xl border border-border px-4 py-3 text-sm", result.isCorrect ? "bg-success text-success-foreground" : "bg-warning text-warning-foreground")}>{result.isCorrect ? <CheckCircle2Icon className="mt-0.5 size-5 shrink-0" /> : <XCircleIcon className="mt-0.5 size-5 shrink-0" />}<span>{result.isCorrect ? "Правильно! Результат відповідає умові." : "Запит виконано, але результат ще не відповідає умові. Перевірте поля, умови та групування."}</span></div><ResultTable result={result} /></> : !error && <div className="rounded-xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">Виконайте запит, щоб побачити результат тут.</div>}
              </div> : null}
              {activePanel === "knowledge" && id === "knowledge" ? <div className="grid min-w-0 gap-2 lg:grid-cols-2">{sqlKnowledgeTopics.map((topic) => <details key={topic.keyword} className="group/topic min-w-0 overflow-hidden rounded-xl border border-border bg-card open:border-input open:shadow-sm"><summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-3 [&::-webkit-details-marker]:hidden"><code className="rounded-md bg-info px-2 py-0.5 text-xs font-semibold text-info-foreground">{topic.keyword}</code><span className="min-w-0 flex-1 text-xs text-muted-foreground">{topic.summary}</span><ChevronDownIcon className="size-3.5 shrink-0 text-muted-foreground transition-transform group-open/topic:rotate-180" /></summary><div className="grid min-w-0 gap-3 border-t border-border px-3 pb-3 pt-2.5"><p className="text-xs leading-5 text-foreground">{topic.explanation}</p><div className="grid min-w-0 gap-3"><div><div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Синтаксис</div><pre className="overflow-x-auto whitespace-pre-wrap rounded-lg bg-muted p-2.5 font-mono text-[11px] leading-4 text-foreground">{topic.syntax}</pre></div><div><div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Приклад</div><pre className="overflow-x-auto whitespace-pre-wrap rounded-lg bg-info p-2.5 font-mono text-[11px] leading-4 text-info-foreground">{topic.example}</pre>{topic.examples.map((example, index) => <pre key={index} className="mt-2 overflow-x-auto whitespace-pre-wrap rounded-lg bg-muted p-2.5 font-mono text-[11px] leading-4 text-foreground">{example}</pre>)}</div></div></div></details>)}</div> : null}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

function ResultTable({ result }: { result: QueryResult }) {
  if (result.rows.length === 0) {
    return <div className="rounded-2xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">Запит не повернув рядків.</div>;
  }

  return (
    <div className="min-w-0 overflow-hidden rounded-2xl border border-border">
      <div className="flex items-center justify-between bg-muted px-4 py-2 text-xs text-muted-foreground"><span>Результат</span><span>{result.rowCount} рядків{result.truncated ? " · показано перші 100" : ""}</span></div>
      <div role="region" aria-label="Дані результату запиту" tabIndex={0} className="min-w-0 max-w-full overflow-x-auto overscroll-x-contain focus-visible:outline-offset-[-3px]">
        <table className="min-w-full text-sm">
          <thead><tr>{result.columns.map((column) => <th key={column} scope="col" className="border-b border-r border-border bg-muted px-3 py-2 text-left font-semibold text-foreground last:border-r-0">{column}</th>)}</tr></thead>
          <tbody>{result.rows.map((row, index) => <tr key={index}>{result.columns.map((column) => <td key={column} className="border-b border-r border-border px-3 py-2 whitespace-nowrap text-muted-foreground last:border-r-0">{displayValue(row[column])}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}
