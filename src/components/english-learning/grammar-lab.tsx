"use client";

import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import {
  BookOpenCheckIcon,
  CheckCircle2Icon,
  CircleIcon,
  LightbulbIcon,
  RotateCcwIcon,
  XCircleIcon,
} from "lucide-react";

import { useLanguage } from "@/components/providers/language-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  grammarTopics,
  normalizeGrammarAnswer,
  proofreaderExercises,
  sentenceCombiningExercises,
} from "@/features/english-learning/grammar";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "english-grammar-completed-v1";
const topic = grammarTopics[0];
const validExerciseIds = new Set([
  ...topic.exercises.map((exercise) => exercise.id),
  ...sentenceCombiningExercises.map((exercise) => exercise.id),
  ...proofreaderExercises.map((exercise) => exercise.id),
]);

const uiCopy = {
  uk: {
    title: "Grammar Lab",
    description: "Перша робоча тема: коротка теорія та три формати активної практики.",
    progress: "Загальний прогрес",
    theory: "Шпаргалка",
    formula: "Формула",
    markers: "Маркери",
    examples: "Приклади",
    mistake: "Типова помилка",
    practice: "Smart Gap-Fill",
    sentenceCombining: "Sentence Combining",
    proofreader: "Context Proofreader",
    exercise: "Вправа",
    of: "з",
    placeholder: "Введіть пропущену частину",
    combiningPlaceholder: "Напишіть об’єднане речення",
    proofreaderPlaceholder: "Виправте вибраний фрагмент",
    selectError: "Натисніть на фрагмент із помилкою",
    check: "Перевірити",
    next: "Наступна вправа",
    retry: "Спробувати ще раз",
    reset: "Почати тему заново",
    correct: "Правильно. Вправа зарахована.",
    firstError: "Поки неправильно. Скористайтеся підказкою і спробуйте вдруге.",
    finalError: "Дві спроби використано. Перегляньте правильну відповідь і пояснення.",
    hint: "Підказка",
    answer: "Правильна відповідь",
    completed: "Тему завершено",
    completedDescription: "Усі три вправи виконано. Результат збережено в цьому браузері.",
  },
  en: {
    title: "Grammar Lab",
    description: "The first working topic: concise theory and three active-practice formats.",
    progress: "Overall progress",
    theory: "Reference card",
    formula: "Formula",
    markers: "Markers",
    examples: "Examples",
    mistake: "Common mistake",
    practice: "Smart Gap-Fill",
    sentenceCombining: "Sentence Combining",
    proofreader: "Context Proofreader",
    exercise: "Exercise",
    of: "of",
    placeholder: "Enter the missing part",
    combiningPlaceholder: "Write the combined sentence",
    proofreaderPlaceholder: "Correct the selected fragment",
    selectError: "Select the fragment containing the error",
    check: "Check answer",
    next: "Next exercise",
    retry: "Try again",
    reset: "Restart topic",
    correct: "Correct. The exercise is complete.",
    firstError: "Not quite. Use the hint and try once more.",
    finalError: "Both attempts are used. Review the correct answer and explanation.",
    hint: "Hint",
    answer: "Correct answer",
    completed: "Topic complete",
    completedDescription: "All three exercises are complete. The result is saved in this browser.",
  },
} as const;

type ResultState = "idle" | "correct" | "first_error" | "final_error";
type PracticeMode = "gap_fill" | "sentence_combining" | "proofreader";

export function GrammarLab() {
  const { language } = useLanguage();
  const text = uiCopy[language];
  const [practiceMode, setPracticeMode] = useState<PracticeMode>("gap_fill");
  const [activeIndex, setActiveIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [attempts, setAttempts] = useState(0);
  const [result, setResult] = useState<ResultState>("idle");
  const [completed, setCompleted] = useState<Set<string>>(new Set());
  const [selectedSegment, setSelectedSegment] = useState<number | null>(null);

  const exercises = practiceMode === "gap_fill"
    ? topic.exercises
    : practiceMode === "sentence_combining"
      ? sentenceCombiningExercises
      : proofreaderExercises;
  const exercise = exercises[activeIndex];
  const completedCount = completed.size;
  const practiceComplete = exercises.every((item) => completed.has(item.id));
  const progress = Math.round((completedCount / validExerciseIds.size) * 100);
  const practiceLabels: Record<PracticeMode, string> = {
    gap_fill: text.practice,
    sentence_combining: text.sentenceCombining,
    proofreader: text.proofreader,
  };

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      try {
        const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]") as string[];
        setCompleted(new Set(saved.filter((id) => validExerciseIds.has(id))));
      } catch {
        setCompleted(new Set());
      }
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, []);

  const acceptedAnswers = useMemo(
    () => exercise.answers.map(normalizeGrammarAnswer),
    [exercise.answers]
  );

  function saveCompleted(next: Set<string>) {
    setCompleted(next);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(next)));
  }

  function checkAnswer() {
    const selectedCorrectFragment = exercise.type !== "proofreader" || selectedSegment === exercise.errorSegmentIndex;
    const isCorrect = selectedCorrectFragment && acceptedAnswers.includes(normalizeGrammarAnswer(answer));
    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);

    if (isCorrect) {
      const next = new Set(completed);
      next.add(exercise.id);
      saveCompleted(next);
      setResult("correct");
      return;
    }

    setResult(nextAttempts >= 2 ? "final_error" : "first_error");
  }

  function selectExercise(index: number) {
    setActiveIndex(index);
    setAnswer("");
    setAttempts(0);
    setResult("idle");
    setSelectedSegment(null);
  }

  function selectPracticeMode(mode: PracticeMode) {
    setPracticeMode(mode);
    selectExercise(0);
  }

  function resetTopic() {
    saveCompleted(new Set());
    selectExercise(0);
  }

  const locked = result === "correct" || result === "final_error";

  return (
    <div className="grid gap-6" data-native-i18n>
      <section className="grid gap-4 lg:grid-cols-[1fr_16rem]">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="rounded-full bg-indigo-100 text-indigo-800 hover:bg-indigo-100">{topic.level}</Badge>
            <Badge variant="outline" className="rounded-full">{practiceLabels[practiceMode]}</Badge>
          </div>
          <h3 className="mt-3 text-2xl font-semibold text-slate-950">{text.title}</h3>
          <p className="mt-1 max-w-3xl text-slate-600">{text.description}</p>
        </div>
        <Card size="sm">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-sm"><span className="text-slate-600">{text.progress}</span><strong>{completedCount}/{validExerciseIds.size}</strong></div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-indigo-600 transition-all" style={{ width: `${progress}%` }} /></div>
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-4 xl:grid-cols-[19rem_minmax(0,1fr)]">
        <div className="grid h-fit gap-4 xl:sticky xl:top-24">
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><BookOpenCheckIcon className="size-5 text-indigo-600" />{text.theory}</CardTitle><CardDescription>{topic.title[language]}</CardDescription></CardHeader>
            <CardContent className="grid gap-4 text-sm">
              <div><p className="font-semibold text-slate-900">{text.formula}</p><code className="mt-1 block rounded-xl bg-slate-950 px-3 py-2 text-emerald-200">{topic.formula}</code></div>
              <div><p className="font-semibold text-slate-900">{text.markers}</p><div className="mt-2 flex flex-wrap gap-1.5">{topic.markers.map((marker) => <Badge key={marker} variant="outline" className="rounded-full">{marker}</Badge>)}</div></div>
              <div><p className="font-semibold text-slate-900">{text.examples}</p><div className="mt-2 grid gap-2">{topic.examples.map((example) => <div key={example.correct} className="rounded-xl bg-emerald-50 p-3"><p className="font-medium text-emerald-950">{example.correct}</p>{language === "uk" ? <p className="mt-1 text-xs text-emerald-800">{example.translation}</p> : null}</div>)}</div></div>
              <div><p className="font-semibold text-slate-900">{text.mistake}</p><div className="mt-2 rounded-xl bg-rose-50 p-3"><p className="text-rose-800">✕ {topic.commonMistake.incorrect}</p><p className="mt-1 text-emerald-800">✓ {topic.commonMistake.correct}</p></div></div>
            </CardContent>
          </Card>
        </div>

        <div className="grid min-w-0 gap-4">
          <div className="grid gap-2 rounded-2xl border border-white/80 bg-white/80 p-2 shadow-sm sm:grid-cols-3">
            {(["gap_fill", "sentence_combining", "proofreader"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => selectPracticeMode(mode)}
                aria-pressed={practiceMode === mode}
                className={cn(
                  "rounded-xl px-4 py-3 text-sm font-semibold transition",
                  practiceMode === mode ? "bg-slate-950 text-white" : "text-slate-600 hover:bg-slate-100 hover:text-slate-950"
                )}
              >
                {practiceLabels[mode]}
              </button>
            ))}
          </div>

          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div><CardTitle>{practiceLabels[practiceMode]}</CardTitle><CardDescription>{text.exercise} {activeIndex + 1} {text.of} {exercises.length}</CardDescription></div>
                <div className="flex gap-2">{exercises.map((item, index) => <button key={item.id} type="button" onClick={() => selectExercise(index)} aria-label={`${text.exercise} ${index + 1}`} className={cn("rounded-full", index === activeIndex && "ring-2 ring-indigo-300 ring-offset-2")}>{completed.has(item.id) ? <CheckCircle2Icon className="size-6 text-emerald-600" /> : <CircleIcon className="size-6 text-slate-300" />}</button>)}</div>
              </div>
            </CardHeader>
            <CardContent className="grid gap-5">
              <div className="rounded-2xl bg-slate-50 p-5">
                <p className="text-sm leading-6 text-slate-600">{exercise.prompt[language]}</p>
                {exercise.type === "gap_fill" ? (
                  <div className="mt-4 flex flex-col gap-2 text-lg font-medium text-slate-950 sm:flex-row sm:items-center">
                    <span>{exercise.sentenceBefore}</span>
                    <Input value={answer} onChange={(event) => { setAnswer(event.target.value); if (result === "first_error") setResult("idle"); }} onKeyDown={(event) => { if (event.key === "Enter" && answer.trim() && !locked) checkAnswer(); }} disabled={locked} aria-invalid={result === "first_error" || result === "final_error"} placeholder={text.placeholder} className="h-11 max-w-md bg-white text-base" autoComplete="off" />
                    <span>{exercise.sentenceAfter}</span>
                  </div>
                ) : exercise.type === "sentence_combining" ? (
                  <div className="mt-4 grid gap-3">
                    <div className="grid gap-2 sm:grid-cols-2">{exercise.sourceSentences.map((sentence) => <div key={sentence} className="rounded-xl border border-slate-200 bg-white p-3 text-sm font-medium text-slate-800">{sentence}</div>)}</div>
                    <textarea value={answer} onChange={(event) => { setAnswer(event.target.value); if (result === "first_error") setResult("idle"); }} disabled={locked} aria-invalid={result === "first_error" || result === "final_error"} placeholder={text.combiningPlaceholder} className="min-h-28 w-full resize-y rounded-xl border border-slate-200 bg-white p-3 text-base outline-none transition focus:border-indigo-500 focus:ring-3 focus:ring-indigo-200 aria-invalid:border-rose-500" />
                  </div>
                ) : (
                  <div className="mt-4 grid gap-4">
                    <div>
                      <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">{text.selectError}</p>
                      <div className="rounded-2xl border border-slate-200 bg-white p-4 text-base leading-8 text-slate-800">
                        {exercise.segments.map((segment, index) => (
                          <button
                            key={`${segment}-${index}`}
                            type="button"
                            onClick={() => { setSelectedSegment(index); if (result === "first_error") setResult("idle"); }}
                            disabled={locked}
                            aria-pressed={selectedSegment === index}
                            className={cn(
                              "rounded-md px-1 text-left transition hover:bg-amber-100",
                              selectedSegment === index && "bg-amber-200 text-amber-950 ring-2 ring-amber-300"
                            )}
                          >
                            {segment}
                          </button>
                        ))}
                      </div>
                    </div>
                    <Input value={answer} onChange={(event) => { setAnswer(event.target.value); if (result === "first_error") setResult("idle"); }} onKeyDown={(event) => { if (event.key === "Enter" && answer.trim() && selectedSegment !== null && !locked) checkAnswer(); }} disabled={locked} aria-invalid={result === "first_error" || result === "final_error"} placeholder={text.proofreaderPlaceholder} className="h-11 max-w-xl bg-white text-base" autoComplete="off" />
                  </div>
                )}
              </div>

              {result === "correct" ? <Feedback tone="success" icon={CheckCircle2Icon} title={text.correct}><p>{exercise.explanation[language]}</p></Feedback> : null}
              {result === "first_error" ? <Feedback tone="warning" icon={LightbulbIcon} title={text.firstError}><p><strong>{text.hint}:</strong> {exercise.hint[language]}</p></Feedback> : null}
              {result === "final_error" ? <Feedback tone="error" icon={XCircleIcon} title={text.finalError}><p><strong>{text.answer}:</strong> {exercise.answers[0]}</p><p className="mt-1">{exercise.explanation[language]}</p></Feedback> : null}

              <div className="flex flex-wrap gap-2">
                {!locked ? <Button onClick={checkAnswer} disabled={!answer.trim() || (exercise.type === "proofreader" && selectedSegment === null)}>{result === "first_error" ? text.retry : text.check}</Button> : null}
                {locked && activeIndex < exercises.length - 1 ? <Button onClick={() => selectExercise(activeIndex + 1)}>{text.next}</Button> : null}
                <Button variant="outline" onClick={() => { setAnswer(""); setAttempts(0); setResult("idle"); }}><RotateCcwIcon />{text.retry}</Button>
              </div>
            </CardContent>
          </Card>

          {practiceComplete ? <Card className="border-emerald-200 bg-emerald-50"><CardContent className="flex items-start gap-3 p-5"><CheckCircle2Icon className="mt-0.5 size-6 text-emerald-700" /><div><p className="font-semibold text-emerald-950">{text.completed}</p><p className="mt-1 text-sm text-emerald-800">{text.completedDescription}</p><Button variant="outline" className="mt-3 bg-white" onClick={resetTopic}>{text.reset}</Button></div></CardContent></Card> : null}
        </div>
      </section>
    </div>
  );
}

function Feedback({ tone, icon: Icon, title, children }: { tone: "success" | "warning" | "error"; icon: typeof CheckCircle2Icon; title: string; children: ReactNode }) {
  const styles = { success: "border-emerald-200 bg-emerald-50 text-emerald-900", warning: "border-amber-200 bg-amber-50 text-amber-900", error: "border-rose-200 bg-rose-50 text-rose-900" };
  return <div role="status" className={cn("flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm leading-6", styles[tone])}><Icon className="mt-0.5 size-5 shrink-0" /><div><p className="font-semibold">{title}</p>{children}</div></div>;
}
