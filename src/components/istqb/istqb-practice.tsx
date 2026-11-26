"use client";

import { useEffect, useMemo, useState } from "react";
import { BookOpenCheckIcon, CheckCircle2Icon, ChevronLeftIcon, ChevronRightIcon, CircleHelpIcon, SearchIcon, TrophyIcon, XCircleIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import questionSets from "@/features/istqb/data/questions.json";

type Question = (typeof questionSets)[number]["questions"][number];
type Exam = "all" | "A" | "B" | "C" | "D";

const allQuestions = questionSets.flatMap((set) => set.questions) as Question[];

function questionLabel(question: Question) {
  return `${question.exam}-${question.id}`;
}

function questionDisplayLabel(question: Question) {
  return `${question.exam}${question.id}`;
}

export function IstqbPractice() {
  const [exam, setExam] = useState<Exam>("A");
  const [scope, setScope] = useState<"official" | "additional" | "all">("official");
  const [search, setSearch] = useState("");
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [timerStarted, setTimerStarted] = useState(false);
  const [timeLeft, setTimeLeft] = useState(60 * 60);
  const [timeExpired, setTimeExpired] = useState(false);

  const filteredQuestions = useMemo(() => {
    const normalized = search.trim().toLocaleLowerCase("uk");
    return allQuestions.filter((question) => {
      const isAdditional = question.exam === "A" && question.id.startsWith("A");
      const matchesExam = exam === "all" || question.exam === exam;
      const matchesScope = scope === "all" || (scope === "additional" ? isAdditional : !isAdditional);
      const matchesSearch = !normalized || `${question.prompt} ${question.options.map((option) => option.text).join(" ")}`.toLocaleLowerCase("uk").includes(normalized);
      return matchesExam && matchesScope && matchesSearch;
    });
  }, [exam, scope, search]);

  const current = filteredQuestions[Math.min(questionIndex, Math.max(filteredQuestions.length - 1, 0))];
  const visibleKeys = new Set(filteredQuestions.map(questionLabel));
  const answeredCount = Object.keys(answers).filter((key) => visibleKeys.has(key) && answers[key]?.length).length;
  const correctCount = Object.entries(answers).filter(([key, value]) => {
    const question = allQuestions.find((item) => questionLabel(item) === key);
    return question && visibleKeys.has(key) && sameAnswers(value, question.correct);
  }).length;
  const passScore = Math.ceil(filteredQuestions.length * 0.65);
  const completed = filteredQuestions.length > 0 && answeredCount === filteredQuestions.length;
  const passed = (completed || timeExpired) && correctCount >= passScore;

  useEffect(() => {
    if (!timerStarted || timeExpired || timeLeft <= 0) return;
    const interval = window.setInterval(() => {
      setTimeLeft((value) => {
        if (value <= 1) {
          setTimeExpired(true);
          return 0;
        }
        return value - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [timerStarted, timeExpired, timeLeft]);

  const resetSession = () => {
    setQuestionIndex(0);
    setAnswers({});
    setChecked({});
    setTimerStarted(false);
    setTimeLeft(60 * 60);
    setTimeExpired(false);
  };

  function chooseExam(value: Exam) {
    setExam(value);
    setScope(value === "A" || value === "all" ? "official" : "official");
    resetSession();
  }

  function selectAnswer(question: Question, optionId: string) {
    if (timeExpired) return;
    const key = questionLabel(question);
    const isMulti = question.correct.length > 1;
    setAnswers((previous) => ({
      ...previous,
      [key]: isMulti
        ? previous[key]?.includes(optionId)
          ? previous[key].filter((id) => id !== optionId)
          : [...(previous[key] ?? []), optionId]
        : [optionId],
    }));
    setChecked((previous) => ({ ...previous, [key]: false }));
  }

  function renderQuestion(question: Question, compact = false) {
    const key = questionLabel(question);
    const selected = answers[key] ?? [];
    const isChecked = Boolean(checked[key]);
    const isCorrect = sameAnswers(selected, question.correct);
    return <Card key={key} className={compact ? "border-border/80" : "border-border shadow-sm"}>
      <CardHeader className="space-y-3 pb-3">
        <div className="flex flex-wrap items-center gap-2"><Badge variant="secondary">Набір {question.exam}</Badge><Badge variant="outline">Питання {question.id}</Badge><span className="text-xs text-muted-foreground">{question.correct.length > 1 ? "Оберіть усі правильні варіанти" : "Оберіть одну відповідь"}</span></div>
        <CardTitle className="whitespace-pre-line text-base font-semibold leading-6">{question.prompt}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {question.options.map((option) => {
          const selectedOption = selected.includes(option.id);
          const answerOption = question.correct.includes(option.id);
          const stateClass = isChecked && answerOption ? "border-emerald-500 bg-emerald-50 text-emerald-950" : isChecked && selectedOption ? "border-red-400 bg-red-50 text-red-950" : selectedOption ? "border-primary bg-accent text-accent-foreground" : "border-border bg-card hover:bg-muted/60";
          return <button key={option.id} type="button" disabled={timeExpired} onClick={() => selectAnswer(question, option.id)} className={`flex w-full items-start gap-3 rounded-lg border px-3 py-3 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-70 ${stateClass}`}><span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold uppercase">{option.id}</span><span className="whitespace-pre-line">{option.text}</span></button>;
        })}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2"><Button size="sm" onClick={() => setChecked((previous) => ({ ...previous, [key]: true }))} disabled={!selected.length || timeExpired}>Перевірити</Button>{isChecked ? <span className={`inline-flex items-center gap-1.5 text-sm font-medium ${isCorrect ? "text-emerald-700" : "text-red-700"}`}>{isCorrect ? <CheckCircle2Icon className="size-4" /> : <XCircleIcon className="size-4" />}{isCorrect ? "Правильно" : `Правильна відповідь: ${question.correct.join(", ")}`}</span> : null}</div>
        {isChecked ? <div className="rounded-lg border border-primary/20 bg-accent/40 p-3 text-sm leading-6"><p className="mb-1 font-semibold text-foreground">Чому це правильна відповідь</p><p className="whitespace-pre-line text-muted-foreground">{question.explanation}</p></div> : null}
      </CardContent>
    </Card>;
  }

  return <div className="space-y-6">
    <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 shadow-sm sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div><div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-primary"><BookOpenCheckIcon className="size-4" /> ISTQB CTFL · v4.0.1</div><h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Підготовка до ISTQB українською</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">Повний банк питань із наданих офіційних зразків A–D. Обирайте набір, відповідайте на питання та одразу перевіряйте результат.</p></div><div className="flex items-center gap-2 rounded-lg bg-muted px-3 py-2 text-sm"><TrophyIcon className="size-4 text-primary" /><span><b>{correctCount}</b> правильних</span></div></div>
      <div className="grid gap-3 sm:grid-cols-[auto_1fr] sm:items-center"><div className="flex flex-wrap gap-2">{(["A", "B", "C", "D", "all"] as Exam[]).map((value) => <Button key={value} size="sm" variant={exam === value ? "default" : "outline"} onClick={() => chooseExam(value)}>{value === "all" ? "Усі набори" : `Набір ${value}`}</Button>)}</div><div className="relative"><SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input value={search} onChange={(event) => { setSearch(event.target.value); setQuestionIndex(0); }} placeholder="Пошук у питаннях та варіантах..." className="pl-9" /></div></div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4"><div className="flex flex-wrap items-center gap-2"><span className="text-sm font-medium">Режим: одне питання на екрані</span>{exam === "A" ? <><Button size="sm" variant={scope === "official" ? "secondary" : "ghost"} onClick={() => { setScope("official"); resetSession(); }}>Іспит 1–40</Button><Button size="sm" variant={scope === "additional" ? "secondary" : "ghost"} onClick={() => { setScope("additional"); resetSession(); }}>Додаткові A1–A26</Button></> : null}</div><span className="text-xs text-muted-foreground">Питань {filteredQuestions.length} · Відповіділо {answeredCount} · Поріг {passScore}</span></div>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 p-3"><div className="flex items-center gap-3"><span className={`font-mono text-lg font-semibold tabular-nums ${timeExpired ? "text-red-600" : timeLeft <= 300 ? "text-amber-600" : "text-foreground"}`}>{formatTime(timeLeft)}</span><span className="text-sm text-muted-foreground">{timeExpired ? "Час вичерпано" : "60 хвилин · 40 питань · 1 бал за питання"}</span></div>{!timerStarted && !timeExpired ? <Button size="sm" onClick={() => setTimerStarted(true)}>Почати іспит</Button> : <Button size="sm" variant="outline" onClick={resetSession}>Почати спочатку</Button>}</div>
    </div>

    {current ? <div className="space-y-4"><div className="flex items-center justify-between text-sm text-muted-foreground"><span>Питання {Math.min(questionIndex + 1, filteredQuestions.length)} з {filteredQuestions.length}</span><span>{questionDisplayLabel(current)}</span></div>{renderQuestion(current)}<div className="flex justify-between"><Button variant="outline" onClick={() => setQuestionIndex((value) => Math.max(0, value - 1))} disabled={questionIndex === 0}><ChevronLeftIcon /> Назад</Button><Button variant="outline" onClick={() => setQuestionIndex((value) => Math.min(filteredQuestions.length - 1, value + 1))} disabled={questionIndex >= filteredQuestions.length - 1 || timeExpired}>Наступне <ChevronRightIcon /></Button></div>{(completed || timeExpired) ? <Card className={passed ? "border-emerald-300 bg-emerald-50" : "border-amber-300 bg-amber-50"}><CardContent className="flex flex-wrap items-center justify-between gap-3 p-4"><div><p className="font-semibold">Результат: {correctCount} / {filteredQuestions.length} балів ({Math.round((correctCount / filteredQuestions.length) * 100)}%)</p><p className="text-sm text-muted-foreground">Для проходження потрібно щонайменше {passScore} балів (65%).</p></div><Badge variant={passed ? "default" : "secondary"}>{passed ? "Пройдено" : "Потрібно повторити"}</Badge></CardContent></Card> : null}</div> : <EmptyState />}

    <div className="grid gap-4 md:grid-cols-3"><Card><CardContent className="flex items-center gap-3 p-4"><CircleHelpIcon className="size-5 text-primary" /><div><p className="text-xs text-muted-foreground">Повне покриття</p><p className="font-semibold">{allQuestions.length} питань A–D</p></div></CardContent></Card><Card><CardContent className="flex items-center gap-3 p-4"><CheckCircle2Icon className="size-5 text-emerald-600" /><div><p className="text-xs text-muted-foreground">Формат CTFL</p><p className="font-semibold">40 питань · 60 хв · 26 балів</p></div></CardContent></Card><Card><CardContent className="flex items-center gap-3 p-4"><BookOpenCheckIcon className="size-5 text-primary" /><div><p className="text-xs text-muted-foreground">Джерело</p><p className="font-semibold">ISTQB / USQB · UA</p></div></CardContent></Card></div>
    <p className="text-xs leading-5 text-muted-foreground">Навчальний інтерфейс відтворює питання та варіанти з наданих PDF. Офіційні матеріали належать ISTQB® та відповідним правовласникам; реальний іспит може відрізнятися.</p>
  </div>;
}

function sameAnswers(left: string[], right: string[]) {
  return left.length === right.length && left.every((value) => right.includes(value));
}

function formatTime(value: number) {
  const minutes = Math.floor(value / 60).toString().padStart(2, "0");
  const seconds = (value % 60).toString().padStart(2, "0");
  return `${minutes}:${seconds}`;
}

function EmptyState() {
  return <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">За цим пошуком питань не знайдено.</CardContent></Card>;
}
