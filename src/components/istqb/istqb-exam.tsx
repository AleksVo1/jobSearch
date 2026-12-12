"use client";

import { ArrowLeftIcon, ArrowRightIcon, AwardIcon, BookOpenIcon, CheckCircle2Icon, Clock3Icon, FileTextIcon, FlagIcon, Grid2X2Icon } from "lucide-react";
import { useCallback, useEffect, useReducer, useRef, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type questionSetsData from "@/features/istqb/data/questions.json";
import {
  examCounts, examPassScore, examQuestionCount, examSets, formatExamTime,
  questionStatus, readAttempt, sameAnswers, updateAttempt, type ExamAttempt, type ExamSet,
} from "@/features/istqb/exam-session";
import { cn } from "@/lib/utils";

const storageKey = "istqb-ctfl-exam-v1";
const historyKey = "istqb-ctfl-exam-results-v1";
type ExamHistory = Partial<Record<ExamSet, number>>;
function readHistory(raw: string | null): ExamHistory {
  try {
    const value: unknown = JSON.parse(raw ?? "null");
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    const result: ExamHistory = {};
    for (const set of examSets) {
      const score = (value as Record<string, unknown>)[set];
      if (typeof score === "number" && Number.isInteger(score) && score >= 0 && score <= examQuestionCount) result[set] = score;
    }
    return result;
  } catch { return {}; }
}
type Question = (typeof questionSetsData)[number]["questions"][number];
type QuestionsBySet = Record<ExamSet, Question[]>;

let cachedQuestionsBySet: QuestionsBySet | null = null;
async function loadQuestionsBySet(): Promise<QuestionsBySet> {
  if (cachedQuestionsBySet) return cachedQuestionsBySet;
  const mod = await import("@/features/istqb/data/questions.json");
  const sets = mod.default;
  cachedQuestionsBySet = Object.fromEntries(
    sets.map(({ exam, questions }) => [
      exam,
      questions.filter(({ id }) => /^\d+$/.test(id)),
    ])
  ) as QuestionsBySet;
  return cachedQuestionsBySet;
}

const statusLabels = {
  answered: "Є відповідь",
  incomplete: "Неповна відповідь",
  unanswered: "Без відповіді",
};
const statusStyles = {
  answered: "border-primary/25 bg-primary/10 text-primary",
  incomplete: "border-amber-500/50 bg-amber-500/10 text-foreground",
  unanswered: "border-border bg-background text-muted-foreground",
};
type OverviewFilter = "all" | "incomplete" | "flagged";

export function IstqbExam({ onOpenBank }: { onOpenBank: () => void }) {
  const [attempt, dispatch] = useReducer(updateAttempt, null);
  const [questionsBySet, setQuestionsBySet] = useState<QuestionsBySet | null>(cachedQuestionsBySet);
  const [ready, setReady] = useState(false);
  const [history, setHistory] = useState<ExamHistory>({});
  const [set, setSet] = useState<ExamSet>("A");
  const [now, setNow] = useState(0);
  const [overviewFilter, setOverviewFilter] = useState<OverviewFilter>("all");
  const deadline = attempt?.status === "active" ? attempt.deadline : null;
  const goTo = useCallback((index: number) => {
    dispatch({ type: "navigate", index, now: Date.now() });
  }, []);

  useEffect(() => {
    let cancelled = false;
    void loadQuestionsBySet().then((loaded) => {
      if (cancelled) return;
      setQuestionsBySet(loaded);
      const timestamp = Date.now();
      let saved: ExamAttempt | null = null;
      try { saved = readAttempt(window.sessionStorage.getItem(storageKey), timestamp); } catch { /* Storage can be unavailable. */ }
      try { setHistory(readHistory(window.localStorage.getItem(historyKey))); } catch { /* History can be unavailable. */ }
      dispatch({ type: "restore", attempt: saved });
      setNow(timestamp);
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      if (attempt) window.sessionStorage.setItem(storageKey, JSON.stringify(attempt));
      else window.sessionStorage.removeItem(storageKey);
    } catch { /* The current attempt still works in memory. */ }
  }, [attempt, ready]);

  useEffect(() => {
    if (!ready || !attempt || attempt.status === "active" || !questionsBySet) return;
    const score = examCounts(attempt, questionsBySet[attempt.set]).score;
    const frame = window.requestAnimationFrame(() => {
      setHistory((previous) => ({ ...previous, [attempt.set]: score }));
      try {
        const previous = readHistory(window.localStorage.getItem(historyKey));
        window.localStorage.setItem(historyKey, JSON.stringify({ ...previous, [attempt.set]: score }));
      } catch { /* Results remain available in memory. */ }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [attempt, questionsBySet, ready]);

  useEffect(() => {
    if (deadline === null) return;
    const tick = () => {
      const timestamp = Date.now();
      setNow(timestamp);
      if (timestamp >= deadline) dispatch({ type: "tick", now: timestamp });
    };
    const interval = window.setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [deadline]);

  if (!attempt || !questionsBySet) return (
    <div className="mx-auto w-full max-w-4xl">
      <Card className="gap-5 sm:p-3">
        <CardHeader className="space-y-2">
          <div className="flex items-start justify-between gap-3"><p className="text-sm font-semibold text-primary">ISTQB CTFL 4.0</p><Button variant="outline" size="sm" disabled={!ready} onClick={onOpenBank}><BookOpenIcon /> Банк питань</Button></div>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Симуляція іспиту</h1>
          <p className="max-w-xl text-sm leading-6 text-muted-foreground">Оберіть набір. Годинник запуститься після старту, а результат і пояснення відкриються після завершення.</p>
        </CardHeader>
        <CardContent className="space-y-6">
          <dl className="grid grid-cols-3 divide-x rounded-xl border bg-muted/35 p-3 sm:p-4">
            <div className="flex min-w-0 items-center gap-2 px-1 sm:px-3"><FileTextIcon className="hidden size-5 shrink-0 text-slate-500 sm:block" /><div><dt className="text-xs text-muted-foreground">Питань</dt><dd className="mt-1 text-base font-semibold sm:text-xl">{examQuestionCount}</dd></div></div>
            <div className="flex min-w-0 items-center gap-2 px-2 sm:px-3"><Clock3Icon className="hidden size-5 shrink-0 text-slate-500 sm:block" /><div><dt className="text-xs text-muted-foreground">Тривалість</dt><dd className="mt-1 text-base font-semibold sm:text-xl">60 хв</dd></div></div>
            <div className="flex min-w-0 items-center gap-2 px-2 sm:px-3"><AwardIcon className="hidden size-5 shrink-0 text-slate-500 sm:block" /><div><dt className="text-xs text-muted-foreground">Поріг</dt><dd className="mt-1 text-base font-semibold sm:text-xl">{examPassScore}/{examQuestionCount} (65%)</dd></div></div>
          </dl>
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Набір питань</legend>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {examSets.map((value) => (
                <label key={value} className="relative flex min-h-28 cursor-pointer flex-col justify-center rounded-lg border p-3 text-sm font-medium has-checked:border-primary has-checked:bg-primary/5 has-focus-visible:ring-2 has-focus-visible:ring-ring">
                  <input type="radio" name="exam-set" value={value} checked={set === value} onChange={() => setSet(value)} className="sr-only" />
                  <span className="flex justify-between gap-2">Набір {value}{set === value ? <CheckCircle2Icon className="size-4 text-primary" /> : null}</span><span className="mt-1 text-xs font-normal text-muted-foreground">40 питань · 60 хв</span><span className={cn("mt-3 w-fit rounded-full px-2 py-1 text-xs font-normal", history[value] === undefined ? "bg-slate-100 text-slate-600" : history[value]! >= examPassScore ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800")}>{history[value] === undefined ? "Ще не пройдено" : `${history[value]}/${examQuestionCount} · ${history[value]! >= examPassScore ? "Складено" : "Не складено"}`}</span>
                </label>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Останні результати зберігаються лише в цьому браузері.</p>
          </fieldset>
          <div className="flex flex-col-reverse items-stretch justify-between gap-3 border-t pt-4 sm:flex-row sm:items-center">
            <p className="text-xs leading-5 text-muted-foreground">Джерело питань — надані зразки ISTQB® / USQB українською, набори A–D.</p>
            <Button className="h-11 w-full sm:w-auto" disabled={!ready} onClick={() => {
              const timestamp = Date.now();
              setNow(timestamp);
              setOverviewFilter("all");
              dispatch({ type: "start", set, now: timestamp });
            }}>Почати іспит <ArrowRightIcon /></Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );

  const questions = questionsBySet[attempt.set];
  if (attempt.status !== "active") return (
    <Results attempt={attempt} questions={questions} onReset={() => {
      setSet(attempt.set);
      dispatch({ type: "reset" });
    }} onRetry={() => { const timestamp = Date.now(); setNow(timestamp); dispatch({ type: "start", set: attempt.set, now: timestamp }); }} onOpenBank={onOpenBank} />
  );

  const question = questions[attempt.index];
  const counts = examCounts(attempt, questions);
  const marked = attempt.flagged.includes(question.id);
  const openOverview = () => {
    setOverviewFilter("all");
    dispatch({ type: "overview", now: Date.now() });
  };
  const remaining = formatExamTime(attempt.deadline, now);
  const nearDeadline = attempt.deadline - now <= 5 * 60 * 1000;

  return <div className="mx-auto w-full max-w-6xl space-y-4">
    <header className="sticky top-14 z-10 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 overflow-hidden rounded-xl border bg-card px-3 pb-4 pt-2.5 shadow-sm sm:px-4">
      <div className="min-w-0">
        <h1 className="font-semibold">Іспит CTFL · набір {attempt.set}</h1>
        <p className="text-xs text-muted-foreground">{counts.answered} / {questions.length} з відповіддю</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Sheet><SheetTrigger render={<Button size="sm" variant="outline" className="lg:hidden" />}>Питання {attempt.index + 1}/{questions.length}</SheetTrigger><SheetContent side="bottom" className="max-h-[80dvh] overflow-y-auto"><SheetHeader><SheetTitle>Навігація питаннями</SheetTitle></SheetHeader><div className="grid grid-cols-5 gap-2 p-4">{questions.map((item, index) => <SheetClose key={item.id} render={<button type="button" onClick={() => goTo(index)} aria-label={`Питання ${index + 1}, ${statusLabels[questionStatus(attempt, item)]}`} className={cn("relative h-10 rounded-md border text-sm", statusStyles[questionStatus(attempt, item)], attempt.index === index && "border-primary bg-primary text-primary-foreground")} />}>{index + 1}{attempt.flagged.includes(item.id) ? <FlagIcon className="absolute right-1 top-1 size-3 fill-amber-400 text-amber-600" /> : null}</SheetClose>)}</div></SheetContent></Sheet>
        <div role="timer" aria-label="Час до завершення" className={cn("flex items-center gap-1.5 rounded-lg bg-muted px-2.5 py-2 font-mono text-sm font-semibold tabular-nums", nearDeadline && "bg-amber-500/15 text-foreground")}>
          <Clock3Icon className="size-4" aria-hidden="true" /> {remaining}
        </div>
        <FinishDialog remaining={remaining} outstanding={counts.unanswered + counts.incomplete} onFinish={() => dispatch({ type: "submit", now: Date.now() })} />
      </div>
      <div className="absolute inset-x-0 bottom-0 h-1.5 bg-slate-100" role="progressbar" aria-label="Питань із відповіддю" aria-valuemin={0} aria-valuemax={questions.length} aria-valuenow={counts.answered}><div className="h-full bg-primary" style={{ width: `${counts.answered / questions.length * 100}%` }} /></div>
    </header>

    {attempt.view === "overview" ? (
      <Card className="gap-4">
        <CardHeader>
          <SectionTitle>Огляд питань</SectionTitle>
          <p className="text-sm text-muted-foreground">Оберіть номер, щоб повернутися до питання.</p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {([
              ["all", `Усі ${questions.length}`],
              ["incomplete", `Без повної відповіді ${counts.unanswered + counts.incomplete}`],
              ["flagged", `Позначені ${attempt.flagged.length}`],
            ] as const).map(([value, label]) => (
              <Button key={value} variant={overviewFilter === value ? "secondary" : "outline"} size="sm" aria-pressed={overviewFilter === value} onClick={() => setOverviewFilter(value)}>{label}</Button>
            ))}
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {questions.map((item, index) => {
              const status = questionStatus(attempt, item);
              const flagged = attempt.flagged.includes(item.id);
              if ((overviewFilter === "incomplete" && status === "answered") || (overviewFilter === "flagged" && !flagged)) return null;
              return <Button key={item.id} variant="outline" className="justify-between gap-2"
                aria-label={`Відкрити питання ${index + 1}, ${statusLabels[status]}${flagged ? ", позначено" : ""}`}
                onClick={() => goTo(index)}>
                <span>Питання {index + 1}</span>
                <span className="flex items-center gap-1 text-xs text-muted-foreground">{flagged ? <FlagIcon aria-label="Позначено" className="size-3.5 text-amber-600" /> : null}{statusLabels[status]}</span>
              </Button>;
            })}
          </div>
          {(overviewFilter === "flagged" && !attempt.flagged.length) || (overviewFilter === "incomplete" && counts.answered === questions.length)
            ? <p className="text-sm text-muted-foreground">У цій групі немає питань.</p> : null}
          <Button variant="outline" onClick={() => goTo(attempt.index)}><ArrowLeftIcon /> Повернутися до питання</Button>
        </CardContent>
      </Card>
    ) : (
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_16rem]">
        <Card className="gap-4 sm:p-2">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <SectionTitle>{`Питання ${attempt.index + 1} з ${questions.length}`}</SectionTitle>
              <Button size="sm" variant={marked ? "secondary" : "outline"} aria-pressed={marked} onClick={() => dispatch({ type: "flag", id: question.id, now: Date.now() })}>
                <FlagIcon className={cn(marked && "fill-amber-400 text-amber-600")} /> {marked ? "Позначено" : "Позначити"}
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <QuestionOptions
              key={question.id}
              question={question}
              selected={attempt.answers[question.id] ?? []}
              onAnswer={(option) => dispatch({ type: "answer", question, option, now: Date.now() })}
            />
            <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-2 border-t bg-card py-3 lg:static lg:pb-0">
              <Button variant="ghost" disabled={!attempt.answers[question.id]?.length} onClick={() => dispatch({ type: "clear", id: question.id, now: Date.now() })}>Очистити відповідь</Button>
              <div className="flex flex-wrap gap-2">
                <Button className="h-11" variant="outline" disabled={attempt.index === 0} onClick={() => goTo(attempt.index - 1)}><ArrowLeftIcon /> Назад</Button>
                {attempt.index < questions.length - 1
                  ? <Button className="h-11" onClick={() => goTo(attempt.index + 1)}>Далі <ArrowRightIcon /></Button>
                  : <Button className="h-11" onClick={openOverview}>Огляд питань <Grid2X2Icon /></Button>}
              </div>
            </div>
          </CardContent>
        </Card>
        <aside aria-label="Навігація питаннями" className="hidden space-y-3 rounded-xl border bg-card p-3 lg:block lg:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">Питання</h2>
            <Button size="xs" variant="outline" onClick={openOverview}>Огляд питань</Button>
          </div>
          <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-8 lg:grid-cols-5">
            {questions.map((item, index) => {
              const status = questionStatus(attempt, item);
              const flagged = attempt.flagged.includes(item.id);
              const current = attempt.index === index;
              return <button key={item.id} type="button" onClick={() => goTo(index)}
                aria-current={current ? "step" : undefined}
                aria-label={`Питання ${index + 1}, ${statusLabels[status]}${flagged ? ", позначено" : ""}`}
                className={cn("relative h-10 min-w-0 rounded-md border text-sm font-medium tabular-nums hover:border-primary focus-visible:outline-2 focus-visible:outline-ring", statusStyles[status], current && "border-primary bg-primary text-primary-foreground ring-1 ring-primary")}>
                {index + 1}
                {flagged ? <FlagIcon className="absolute right-0.5 top-0.5 size-3 fill-amber-400 text-amber-600" aria-hidden="true" /> : null}
              </button>;
            })}
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span><span className="mr-1 inline-block size-2 rounded-full bg-primary" />Є відповідь</span>
            <span><span className="mr-1 inline-block size-2 rounded-full bg-amber-500" />Неповна</span>
            <span><FlagIcon className="mr-1 inline size-3 text-amber-600" aria-hidden="true" />Позначено</span>
          </div>
        </aside>
      </div>
    )}
  </div>;
}

function SectionTitle({ children }: { children: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, [children]);
  return <h2 ref={heading} tabIndex={-1} className="scroll-mt-40 text-base font-semibold outline-none">{children}</h2>;
}

function QuestionOptions({ question, selected, onAnswer }: { question: Question; selected: string[]; onAnswer: (option: string) => void }) {
  const required = question.correct.length;
  return <fieldset className="min-w-0 space-y-2.5">
    <legend className="mb-3 max-w-prose whitespace-pre-wrap text-base font-medium leading-7 wrap-anywhere">{question.prompt}</legend>
    <p className="text-xs text-muted-foreground">
      {required > 1 ? `Оберіть ${required} відповіді · вибрано ${selected.length} / ${required}` : "Оберіть одну відповідь."}
    </p>
    {question.options.map((option) => {
      const checked = selected.includes(option.id);
      return <label key={option.id} className="flex min-h-12 cursor-pointer items-start gap-3 rounded-lg border px-3 py-3 text-sm leading-6 has-checked:border-primary has-checked:bg-primary/5 has-focus-visible:ring-2 has-focus-visible:ring-ring/60 hover:bg-muted/50">
        <input type={required > 1 ? "checkbox" : "radio"} name={`exam-question-${question.id}`} checked={checked}
          disabled={required > 1 && selected.length === required && !checked} onChange={() => onAnswer(option.id)} className="peer sr-only" />
        <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-md border font-semibold uppercase text-muted-foreground peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground">{option.id}</span>
        <span className="min-w-0 whitespace-pre-wrap wrap-anywhere">{option.text}</span>
      </label>;
    })}
  </fieldset>;
}

function FinishDialog({ remaining, outstanding, onFinish }: { remaining: string; outstanding: number; onFinish: () => void }) {
  return <Dialog>
    <DialogTrigger render={<Button variant="outline" />}>Завершити іспит</DialogTrigger>
    <DialogContent className="max-w-md space-y-4 rounded-xl bg-card p-5 text-card-foreground shadow-xl">
      <DialogTitle>Здати іспит?</DialogTitle>
      <DialogDescription className="mt-0 leading-6 text-muted-foreground">
        {outstanding ? `Питань без повної відповіді — ${outstanding}. ` : "На всі питання є відповіді. "}
        Залишилося {remaining}. Після здачі відповіді будуть зафіксовані.
      </DialogDescription>
      <div className="flex flex-wrap justify-end gap-2">
        <DialogClose render={<Button variant="outline" />}>Продовжити іспит</DialogClose>
        <Button onClick={onFinish}>Здати й переглянути результат</Button>
      </div>
    </DialogContent>
  </Dialog>;
}

function Results({ attempt, questions, onReset, onRetry, onOpenBank }: {
  attempt: ExamAttempt; questions: Question[]; onReset: () => void; onRetry: () => void; onOpenBank: () => void;
}) {
  const [filter, setFilter] = useState<"all" | "incorrect" | "unanswered" | "correct">("all");
  const counts = examCounts(attempt, questions);
  const passed = counts.score >= examPassScore;
  const unanswered = counts.unanswered + counts.incomplete;
  const errors = questions.length - counts.score - unanswered;
  return <div className="mx-auto w-full max-w-4xl space-y-4">
    <Card className="gap-4 sm:p-2">
      <CardHeader>
        <p className="text-sm font-medium text-primary">ISTQB CTFL 4.0 · набір {attempt.set}</p>
        <SectionTitle>Результат іспиту</SectionTitle>
        <p className="text-sm text-muted-foreground">{attempt.status === "expired" ? "Час вичерпано. Відповіді зафіксовано автоматично." : "Відповіді зафіксовано."}</p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-3xl font-semibold tracking-tight">{counts.score} / {questions.length}</p>
          <Badge variant={passed ? "default" : "secondary"}>{passed ? "Пройдено" : "Поріг не досягнуто"}</Badge>
        </div>
        <div className="space-y-1"><p className="text-sm text-muted-foreground">{(counts.score / questions.length * 100).toFixed(1)}% · поріг {examPassScore} балів</p><div className="relative h-2 rounded-full bg-slate-200"><div className="h-full rounded-full bg-primary" style={{ width: `${counts.score / questions.length * 100}%` }} /><span className="absolute inset-y-[-3px] w-0.5 bg-slate-800" style={{ left: `${examPassScore / questions.length * 100}%` }} /></div><p className="text-xs text-muted-foreground">Прохідний бал: {examPassScore / questions.length * 100}% ({examPassScore} / {questions.length})</p></div>
        <div className="grid grid-cols-3 gap-2 text-center text-xs sm:text-sm"><div className="rounded-lg bg-emerald-50 p-2 text-emerald-800">Вірно: {counts.score}</div><div className="rounded-lg bg-rose-50 p-2 text-rose-800">Помилки: {errors}</div><div className="rounded-lg bg-slate-100 p-2 text-slate-700">Без повної відповіді: {unanswered}</div></div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button onClick={onRetry}>Нова спроба</Button>
          <Button variant="outline" onClick={onReset}>До наборів</Button>
          <Button variant="outline" onClick={onOpenBank}><BookOpenIcon /> Банк питань</Button>
        </div>
      </CardContent>
    </Card>
    <section aria-label="Розбір відповідей" className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Розбір відповідей</h2>
        <div className="flex max-w-full gap-1 overflow-x-auto">{([["all", `Усі ${questions.length}`], ["incorrect", `Помилки ${errors}`], ["unanswered", `Пропуски ${unanswered}`], ["correct", `Вірні ${counts.score}`]] as const).map(([value, label]) => <Button key={value} size="sm" variant={filter === value ? "default" : "outline"} aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</Button>)}</div>
      </div>
      {((filter === "incorrect" && !errors) || (filter === "unanswered" && !unanswered) || (filter === "correct" && !counts.score)) ? <p className="text-sm text-muted-foreground">У цій групі немає питань.</p> : null}
      {questions.map((question, index) => {
        const selected = attempt.answers[question.id] ?? [];
        const correct = sameAnswers(selected, question.correct);
        const status = questionStatus(attempt, question);
        if (filter === "correct" && !correct || filter === "incorrect" && (correct || status !== "answered") || filter === "unanswered" && status === "answered") return null;
        const outcome = correct ? "Правильно" : status === "answered" ? "Помилка" : statusLabels[status];
        return <details key={question.id} className="rounded-lg border bg-card px-3 py-2.5">
          <summary className="flex cursor-pointer items-center justify-between gap-2 text-sm font-medium">
            <span className="min-w-0 flex-1 truncate">Питання {index + 1} · {question.prompt}</span><span className={cn("shrink-0 rounded-full px-2 py-1 text-xs", correct ? "bg-emerald-100 text-emerald-800" : status === "answered" ? "bg-rose-100 text-rose-800" : "bg-slate-100 text-slate-700")}>{outcome}</span>
            {attempt.flagged.includes(question.id) ? <FlagIcon aria-label="Позначено" className="ml-2 inline size-3.5 text-amber-600" /> : null}
          </summary>
          <div className="mt-3 space-y-2 text-sm leading-6">
            <p className="whitespace-pre-wrap font-medium wrap-anywhere">{question.prompt}</p>
            <ul className="space-y-1">
              {question.options.map((option) => (
                <li key={option.id} className={cn("whitespace-pre-wrap rounded-lg px-3 py-2 wrap-anywhere", question.correct.includes(option.id) ? "bg-emerald-50 text-emerald-900" : selected.includes(option.id) ? "bg-rose-50 text-rose-900" : "text-muted-foreground")}>
                  <span className="font-semibold uppercase">{option.id}. </span>{option.text}
                  {question.correct.includes(option.id) ? <span className="ml-2 font-semibold text-primary">Правильний варіант</span> : null}
                  {selected.includes(option.id) ? <span className="ml-2 text-muted-foreground">Ваш вибір</span> : null}
                </li>
              ))}
            </ul>
            <p className="whitespace-pre-wrap rounded-md bg-muted/55 p-2 text-muted-foreground wrap-anywhere">{question.explanation}</p>
          </div>
        </details>;
      })}
    </section>
  </div>;
}
