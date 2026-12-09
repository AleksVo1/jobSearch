"use client";

import { Dialog } from "@base-ui/react/dialog";
import { ArrowLeftIcon, ArrowRightIcon, BookOpenIcon, Clock3Icon, FlagIcon, Grid2X2Icon } from "lucide-react";
import { useCallback, useEffect, useReducer, useRef, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import questionSets from "@/features/istqb/data/questions.json";
import {
  examCounts, examPassScore, examQuestionCount, examSets, formatExamTime,
  questionStatus, readAttempt, sameAnswers, updateAttempt, type ExamAttempt, type ExamSet,
} from "@/features/istqb/exam-session";
import { cn } from "@/lib/utils";

const storageKey = "istqb-ctfl-exam-v1";
type Question = (typeof questionSets)[number]["questions"][number];
const questionsBySet = Object.fromEntries(questionSets.map(({ exam, questions }) => [
  exam, questions.filter(({ id }) => /^\d+$/.test(id)),
])) as Record<ExamSet, Question[]>;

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
  const [ready, setReady] = useState(false);
  const [set, setSet] = useState<ExamSet>("A");
  const [now, setNow] = useState(0);
  const [overviewFilter, setOverviewFilter] = useState<OverviewFilter>("all");
  const deadline = attempt?.status === "active" ? attempt.deadline : null;
  const goTo = useCallback((index: number) => {
    dispatch({ type: "navigate", index, now: Date.now() });
  }, []);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const timestamp = Date.now();
      let saved: ExamAttempt | null = null;
      try { saved = readAttempt(window.sessionStorage.getItem(storageKey), timestamp); } catch { /* Storage can be unavailable. */ }
      dispatch({ type: "restore", attempt: saved });
      setNow(timestamp);
      setReady(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      if (attempt) window.sessionStorage.setItem(storageKey, JSON.stringify(attempt));
      else window.sessionStorage.removeItem(storageKey);
    } catch { /* The current attempt still works in memory. */ }
  }, [attempt, ready]);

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

  if (!attempt) return (
    <div className="mx-auto w-full max-w-4xl">
      <Card className="gap-5 sm:p-3">
        <CardHeader className="space-y-2">
          <p className="text-sm font-semibold text-primary">ISTQB CTFL 4.0</p>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Симуляція іспиту</h1>
          <p className="max-w-xl text-sm leading-6 text-muted-foreground">Оберіть набір. Годинник запуститься після старту, а результат і пояснення відкриються після завершення.</p>
        </CardHeader>
        <CardContent className="space-y-6">
          <dl className="grid grid-cols-3 gap-2 rounded-xl border bg-muted/35 p-3 sm:p-4">
            <div><dt className="text-xs text-muted-foreground">Питань</dt><dd className="mt-1 text-xl font-semibold">{examQuestionCount}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Тривалість</dt><dd className="mt-1 text-xl font-semibold">60 хв</dd></div>
            <div><dt className="text-xs text-muted-foreground">Поріг</dt><dd className="mt-1 text-xl font-semibold">{examPassScore} балів</dd></div>
          </dl>
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Набір питань</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {examSets.map((value) => (
                <label key={value} className="relative flex min-h-12 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm font-medium has-checked:border-primary has-checked:bg-primary/5 has-focus-visible:ring-2 has-focus-visible:ring-ring">
                  <input type="radio" name="exam-set" value={value} checked={set === value} onChange={() => setSet(value)} className="accent-primary" />
                  Набір {value}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="flex flex-wrap gap-2">
            <Button disabled={!ready} onClick={() => {
              const timestamp = Date.now();
              setNow(timestamp);
              setOverviewFilter("all");
              dispatch({ type: "start", set, now: timestamp });
            }}>Почати іспит <ArrowRightIcon /></Button>
            <Button variant="outline" disabled={!ready} onClick={onOpenBank}><BookOpenIcon /> Банк питань</Button>
          </div>
          <p className="text-xs leading-5 text-muted-foreground">Джерело питань — надані зразки ISTQB® / USQB українською, набори A–D.</p>
        </CardContent>
      </Card>
    </div>
  );

  const questions = questionsBySet[attempt.set];
  if (attempt.status !== "active") return (
    <Results attempt={attempt} questions={questions} onReset={() => {
      setSet(attempt.set);
      dispatch({ type: "reset" });
    }} onOpenBank={onOpenBank} />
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
    <header className="sticky top-14 z-10 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl border bg-card px-3 py-2.5 shadow-sm sm:px-4">
      <div className="min-w-0">
        <h1 className="font-semibold">Іспит CTFL · набір {attempt.set}</h1>
        <p className="text-xs text-muted-foreground">{counts.answered} / {questions.length} з відповіддю</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div role="timer" aria-label="Час до завершення" className={cn("flex items-center gap-1.5 rounded-lg bg-muted px-2.5 py-2 font-mono text-sm font-semibold tabular-nums", nearDeadline && "bg-amber-500/15 text-foreground")}>
          <Clock3Icon className="size-4" aria-hidden="true" /> {remaining}
        </div>
        <FinishDialog remaining={remaining} outstanding={counts.unanswered + counts.incomplete} onFinish={() => dispatch({ type: "submit", now: Date.now() })} />
      </div>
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
            <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
              <Button variant="ghost" disabled={!attempt.answers[question.id]?.length} onClick={() => dispatch({ type: "clear", id: question.id, now: Date.now() })}>Очистити відповідь</Button>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" disabled={attempt.index === 0} onClick={() => goTo(attempt.index - 1)}><ArrowLeftIcon /> Назад</Button>
                {attempt.index < questions.length - 1
                  ? <Button onClick={() => goTo(attempt.index + 1)}>Далі <ArrowRightIcon /></Button>
                  : <Button onClick={openOverview}>Огляд питань <Grid2X2Icon /></Button>}
              </div>
            </div>
          </CardContent>
        </Card>
        <aside aria-label="Навігація питаннями" className="space-y-3 rounded-xl border bg-card p-3 sm:p-4">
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
                className={cn("relative h-10 min-w-0 rounded-md border text-sm font-medium tabular-nums hover:border-primary focus-visible:outline-2 focus-visible:outline-ring", statusStyles[status], current && "border-primary ring-1 ring-primary")}>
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
          disabled={required > 1 && selected.length === required && !checked} onChange={() => onAnswer(option.id)} className="mt-1 size-4 shrink-0 accent-primary" />
        <span aria-hidden="true" className="shrink-0 font-semibold uppercase text-muted-foreground">{option.id}.</span>
        <span className="min-w-0 whitespace-pre-wrap wrap-anywhere">{option.text}</span>
      </label>;
    })}
  </fieldset>;
}

function FinishDialog({ remaining, outstanding, onFinish }: { remaining: string; outstanding: number; onFinish: () => void }) {
  return <Dialog.Root>
    <Dialog.Trigger render={<Button variant="outline" />}>Завершити іспит</Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Backdrop className="fixed inset-0 z-[60] bg-black/45" />
      <div className="fixed inset-0 z-[61] grid place-items-center p-4">
        <Dialog.Popup className="w-full max-w-md space-y-4 rounded-xl border bg-card p-5 text-card-foreground shadow-xl">
          <Dialog.Title className="text-lg font-semibold">Здати іспит?</Dialog.Title>
          <Dialog.Description className="text-sm leading-6 text-muted-foreground">
            {outstanding ? `Питань без повної відповіді — ${outstanding}. ` : "На всі питання є відповіді. "}
            Залишилося {remaining}. Після здачі відповіді будуть зафіксовані.
          </Dialog.Description>
          <div className="flex flex-wrap justify-end gap-2">
            <Dialog.Close render={<Button variant="outline" />}>Продовжити іспит</Dialog.Close>
            <Button onClick={onFinish}>Здати й переглянути результат</Button>
          </div>
        </Dialog.Popup>
      </div>
    </Dialog.Portal>
  </Dialog.Root>;
}

function Results({ attempt, questions, onReset, onOpenBank }: {
  attempt: ExamAttempt; questions: Question[]; onReset: () => void; onOpenBank: () => void;
}) {
  const [onlyMistakes, setOnlyMistakes] = useState(false);
  const counts = examCounts(attempt, questions);
  const passed = counts.score >= examPassScore;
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
        <p className="text-sm text-muted-foreground">Поріг — {examPassScore} балів (65%). Без повної відповіді — {counts.unanswered + counts.incomplete}.</p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={onReset}>До вибору набору</Button>
          <Button variant="outline" onClick={onOpenBank}><BookOpenIcon /> Банк питань</Button>
        </div>
      </CardContent>
    </Card>
    <section aria-label="Розбір відповідей" className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Розбір відповідей</h2>
        <Button size="sm" variant={onlyMistakes ? "secondary" : "outline"} aria-pressed={onlyMistakes} onClick={() => setOnlyMistakes(!onlyMistakes)}>Лише помилки й пропуски</Button>
      </div>
      {onlyMistakes && counts.score === questions.length ? <p className="text-sm text-muted-foreground">Усі відповіді правильні.</p> : null}
      {questions.map((question, index) => {
        const selected = attempt.answers[question.id] ?? [];
        const correct = sameAnswers(selected, question.correct);
        if (onlyMistakes && correct) return null;
        const status = questionStatus(attempt, question);
        const outcome = correct ? "Правильно" : status === "answered" ? "Помилка" : statusLabels[status];
        return <details key={question.id} className="rounded-lg border bg-card px-3 py-2.5">
          <summary className="cursor-pointer text-sm font-medium">
            Питання {index + 1} · {outcome}
            {attempt.flagged.includes(question.id) ? <FlagIcon aria-label="Позначено" className="ml-2 inline size-3.5 text-amber-600" /> : null}
          </summary>
          <div className="mt-3 space-y-2 text-sm leading-6">
            <p className="whitespace-pre-wrap font-medium wrap-anywhere">{question.prompt}</p>
            <ul className="space-y-1">
              {question.options.map((option) => (
                <li key={option.id} className="whitespace-pre-wrap wrap-anywhere">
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
