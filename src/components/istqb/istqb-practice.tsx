"use client";

import { useMemo, useState } from "react";
import { BookOpenCheckIcon, CheckCircle2Icon, ChevronLeftIcon, ChevronRightIcon, SearchIcon, XCircleIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import questionSets from "@/features/istqb/data/questions.json";
import { examSets, sameAnswers, type ExamSet } from "@/features/istqb/exam-session";

import { IstqbExam } from "./istqb-exam";

type Question = (typeof questionSets)[number]["questions"][number];
type Exam = "all" | ExamSet;

const allQuestions = questionSets.flatMap((set) => set.questions);

function questionLabel(question: Question) {
  return `${question.exam}-${question.id}`;
}

function questionDisplayLabel(question: Question) {
  return `${question.exam}${question.id}`;
}

export function IstqbPractice() {
  const [showBank, setShowBank] = useState(false);
  return showBank ? <QuestionBank onOpenExam={() => setShowBank(false)} /> : <IstqbExam onOpenBank={() => setShowBank(true)} />;
}

function QuestionBank({ onOpenExam }: { onOpenExam: () => void }) {
  const [exam, setExam] = useState<Exam>("A");
  const [scope, setScope] = useState<"official" | "additional">("official");
  const [search, setSearch] = useState("");
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const filteredQuestions = useMemo(() => {
    const normalized = search.trim().toLocaleLowerCase("uk");
    return allQuestions.filter((question) => {
      const isAdditional = question.exam === "A" && question.id.startsWith("A");
      const matchesExam = exam === "all" || question.exam === exam;
      const matchesScope = scope === "additional" ? isAdditional : !isAdditional;
      const matchesSearch = !normalized || `${question.prompt} ${question.options.map((option) => option.text).join(" ")}`.toLocaleLowerCase("uk").includes(normalized);
      return matchesExam && matchesScope && matchesSearch;
    });
  }, [exam, scope, search]);

  const current = filteredQuestions[Math.min(questionIndex, Math.max(filteredQuestions.length - 1, 0))];
  function resetSession() {
    setQuestionIndex(0);
    setAnswers({});
    setChecked({});
  }

  function chooseExam(value: Exam) {
    setExam(value);
    setScope("official");
    resetSession();
  }

  function selectAnswer(question: Question, optionId: string) {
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

  function renderQuestion(question: Question) {
    const key = questionLabel(question);
    const selected = answers[key] ?? [];
    const isChecked = Boolean(checked[key]);
    const isCorrect = sameAnswers(selected, question.correct);
    return <Card key={key} className="border-border shadow-sm">
      <CardHeader className="space-y-3 pb-3">
        <div className="flex flex-wrap items-center gap-2"><Badge variant="secondary">Набір {question.exam}</Badge><Badge variant="outline">Питання {question.id}</Badge><span className="text-xs text-muted-foreground">{question.correct.length > 1 ? "Оберіть усі правильні варіанти" : "Оберіть одну відповідь"}</span></div>
        <CardTitle className="max-w-prose whitespace-pre-line text-base font-semibold leading-6">{question.prompt}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {question.options.map((option) => {
          const selectedOption = selected.includes(option.id);
          const answerOption = question.correct.includes(option.id);
          const stateClass = isChecked && answerOption ? "border-emerald-500 bg-emerald-50 text-emerald-950" : isChecked && selectedOption ? "border-red-400 bg-red-50 text-red-950" : selectedOption ? "border-primary bg-accent text-accent-foreground" : "border-border bg-card hover:bg-muted/60";
          return <button key={option.id} type="button" aria-pressed={selectedOption} onClick={() => selectAnswer(question, option.id)} className={`flex w-full items-start gap-3 rounded-lg border px-3 py-3 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-70 ${stateClass}`}><span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold uppercase">{option.id}</span><span className="whitespace-pre-line">{option.text}</span></button>;
        })}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2"><Button size="sm" onClick={() => setChecked((previous) => ({ ...previous, [key]: true }))} disabled={!selected.length}>Перевірити</Button>{isChecked ? <span className={`inline-flex items-center gap-1.5 text-sm font-medium ${isCorrect ? "text-emerald-700" : "text-red-700"}`}>{isCorrect ? <CheckCircle2Icon className="size-4" /> : <XCircleIcon className="size-4" />}{isCorrect ? "Правильно" : `Правильна відповідь: ${question.correct.join(", ")}`}</span> : null}</div>
        {isChecked ? <div className="rounded-lg border border-primary/20 bg-accent/40 p-3 text-sm leading-6"><p className="mb-1 font-semibold text-foreground">Чому це правильна відповідь</p><p className="max-w-prose whitespace-pre-line text-muted-foreground">{question.explanation}</p></div> : null}
      </CardContent>
    </Card>;
  }

  return <div className="mx-auto w-full max-w-3xl space-y-5">
    <Card className="gap-4 sm:p-2">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-2">
            <p className="flex items-center gap-2 text-xs font-semibold text-primary"><BookOpenCheckIcon className="size-4" /> ISTQB CTFL 4.0</p>
            <h1 className="text-2xl font-semibold sm:text-3xl">Банк питань</h1>
            <p className="text-sm text-muted-foreground">Перевіряйте відповіді одразу й читайте пояснення.</p>
          </div>
          <Button variant="outline" onClick={onOpenExam}>До симуляції іспиту</Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-[auto_1fr] sm:items-center">
          <div className="flex flex-wrap gap-2">
            {([...examSets, "all"] as const).map((value) => (
              <Button key={value} size="sm" variant={exam === value ? "default" : "outline"} aria-pressed={exam === value} onClick={() => chooseExam(value)}>
                {value === "all" ? "Усі набори" : `Набір ${value}`}
              </Button>
            ))}
          </div>
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(event) => { setSearch(event.target.value); setQuestionIndex(0); }} aria-label="Пошук у банку питань" placeholder="Пошук у питаннях та варіантах" className="pl-9" />
          </div>
        </div>
        {exam === "A" ? (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant={scope === "official" ? "secondary" : "ghost"} aria-pressed={scope === "official"} onClick={() => { setScope("official"); resetSession(); }}>Основні 1–40</Button>
            <Button size="sm" variant={scope === "additional" ? "secondary" : "ghost"} aria-pressed={scope === "additional"} onClick={() => { setScope("additional"); resetSession(); }}>Додаткові A1–A26</Button>
          </div>
        ) : null}
      </CardContent>
    </Card>

    {current ? (
      <div className="space-y-4">
        <div className="flex items-center justify-between text-sm text-muted-foreground"><span>Питання {questionIndex + 1} з {filteredQuestions.length}</span><span>{questionDisplayLabel(current)}</span></div>
        {renderQuestion(current)}
        <div className="flex justify-between gap-3">
          <Button variant="outline" onClick={() => setQuestionIndex((value) => Math.max(0, value - 1))} disabled={questionIndex === 0}><ChevronLeftIcon /> Назад</Button>
          <Button variant="outline" onClick={() => setQuestionIndex((value) => Math.min(filteredQuestions.length - 1, value + 1))} disabled={questionIndex >= filteredQuestions.length - 1}>Наступне <ChevronRightIcon /></Button>
        </div>
      </div>
    ) : <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">За цим пошуком питань не знайдено.</CardContent></Card>}
    <p className="text-xs leading-5 text-muted-foreground">Джерело питань — надані зразки ISTQB® / USQB українською, набори A–D.</p>
  </div>;
}
