"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import {
  ArrowLeftIcon,
  BookOpenCheckIcon,
  BriefcaseBusinessIcon,
  CheckCircle2Icon,
  CircleIcon,
  CloudCheckIcon,
  HardDriveIcon,
  LightbulbIcon,
  LockKeyholeIcon,
  LoaderCircleIcon,
  PlayCircleIcon,
  RotateCcwIcon,
  XCircleIcon,
} from "lucide-react";

import { useLanguage } from "@/components/providers/language-provider";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  grammarTopics,
  grammarCatalogTopics,
  evaluateGrammarAnswer,
  getGrammarExercisesForTopic,
  proofreaderExercises,
  sentenceCombiningExercises,
} from "@/features/english-learning/grammar";
import type { GrammarLevel } from "@/features/english-learning/grammar";
import { cn } from "@/lib/utils";

const STORAGE_KEY_PREFIX = "english-grammar-completed-v2";

const uiCopy = {
  uk: {
    title: "Grammar Lab",
    description: "Коротка теорія та три формати активної практики.",
    catalogTitle: "Каталог тем A2–C1",
    catalogDescription: "Оберіть рівень і сфокусуйтеся на граматиці для співбесід та IT-комунікації.",
    allLevels: "Усі рівні",
    careerOnly: "Лише співбесіди та IT",
    available: "Доступно",
    upcoming: "Наступний крок",
    openLesson: "Відкрити урок",
    exerciseBank: "вправ у банку",
    interviewContext: "Співбесіда",
    itContext: "IT-комунікація",
    generalContext: "Загальна англійська",
    emptyCatalog: "За цими фільтрами тем поки немає.",
    progress: "Загальний прогрес",
    theory: "Шпаргалка",
    formula: "Формула",
    markers: "Маркери",
    examples: "Приклади",
    mistake: "Типова помилка",
    mistakeHint: "Верхній рядок містить помилку, нижній — правильний варіант. Порівняйте слово або конструкцію, яку потрібно замінити.",
    incorrect: "Неправильно",
    correctLabel: "Правильно",
    practice: "Заповнення пропусків",
    sentenceCombining: "Об’єднання речень",
    proofreader: "Виправлення помилки",
    exercise: "Вправа",
    of: "з",
    placeholder: "Введіть пропущену частину",
    combiningPlaceholder: "Напишіть об’єднане речення",
    proofreaderPlaceholder: "Виправте вибраний фрагмент",
    selectError: "Натисніть на фрагмент із помилкою",
    saving: "Збереження…",
    synced: "Прогрес синхронізовано",
    localOnly: "Прогрес збережено в браузері",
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
    completedDescription: "Усі вправи теми виконано. Результат збережено.",
    completedBadge: "Пройдено",
    progressBadge: "Виконано",
  },
  en: {
    title: "Grammar Lab",
    description: "Concise theory and three active-practice formats.",
    catalogTitle: "A2–C1 topic catalogue",
    catalogDescription: "Choose a level and focus on grammar for interviews and IT communication.",
    allLevels: "All levels",
    careerOnly: "Interviews and IT only",
    available: "Available",
    upcoming: "Next step",
    openLesson: "Open lesson",
    exerciseBank: "exercises in the bank",
    interviewContext: "Interview",
    itContext: "IT communication",
    generalContext: "General English",
    emptyCatalog: "No topics match these filters yet.",
    progress: "Overall progress",
    theory: "Reference card",
    formula: "Formula",
    markers: "Markers",
    examples: "Examples",
    mistake: "Common mistake",
    mistakeHint: "The top line contains the mistake; the line below shows the correct form. Compare the word or structure that changed.",
    incorrect: "Incorrect",
    correctLabel: "Correct",
    practice: "Smart Gap-Fill",
    sentenceCombining: "Sentence Combining",
    proofreader: "Context Proofreader",
    exercise: "Exercise",
    of: "of",
    placeholder: "Enter the missing part",
    combiningPlaceholder: "Write the combined sentence",
    proofreaderPlaceholder: "Correct the selected fragment",
    selectError: "Select the fragment containing the error",
    saving: "Saving…",
    synced: "Progress synced",
    localOnly: "Progress saved in this browser",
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
    completedDescription: "All topic exercises are complete. The result is saved.",
    completedBadge: "Complete",
    progressBadge: "Completed",
  },
} as const;

type ResultState = "idle" | "correct" | "first_error" | "final_error";
type PracticeMode = "gap_fill" | "sentence_combining" | "proofreader";
type SyncState = "local" | "saving" | "synced";

type ProgressPayload = {
  completedExerciseIds: string[];
};

type TopicProgress = ProgressPayload & {
  topicId: string;
  status: "not_started" | "in_progress" | "completed";
  completedCount: number;
  totalExerciseCount: number;
};

export function GrammarLab({
  initialTopicId,
  practiceOnly = false,
}: {
  initialTopicId?: string;
  practiceOnly?: boolean;
}) {
  const { language } = useLanguage();
  const text = uiCopy[language];
  const [activeTopicId] = useState(
    grammarTopics.some((item) => item.id === initialTopicId) ? initialTopicId! : grammarTopics[0].id
  );
  const [practiceMode, setPracticeMode] = useState<PracticeMode>("gap_fill");
  const [activeIndex, setActiveIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [attempts, setAttempts] = useState(0);
  const [result, setResult] = useState<ResultState>("idle");
  const [completed, setCompleted] = useState<Set<string>>(new Set());
  const [selectedSegment, setSelectedSegment] = useState<number | null>(null);
  const [syncState, setSyncState] = useState<SyncState>("saving");
  const [levelFilter, setLevelFilter] = useState<"all" | GrammarLevel>("all");
  const [careerOnly, setCareerOnly] = useState(true);
  const [catalogProgress, setCatalogProgress] = useState<Record<string, TopicProgress>>({});
  const loadGeneration = useRef(0);

  const topic = grammarTopics.find((item) => item.id === activeTopicId) ?? grammarTopics[0];
  const topicSentenceCombiningExercises = useMemo(
    () => sentenceCombiningExercises.filter((exercise) => exercise.topicId === topic.id),
    [topic.id]
  );
  const topicProofreaderExercises = useMemo(
    () => proofreaderExercises.filter((exercise) => exercise.topicId === topic.id),
    [topic.id]
  );
  const validExerciseIds = useMemo(
    () => new Set([
      ...topic.exercises.map((exercise) => exercise.id),
      ...topicSentenceCombiningExercises.map((exercise) => exercise.id),
      ...topicProofreaderExercises.map((exercise) => exercise.id),
    ]),
    [topic.exercises, topicProofreaderExercises, topicSentenceCombiningExercises]
  );
  const storageKey = `${STORAGE_KEY_PREFIX}:${topic.id}`;

  const catalogTopics = grammarCatalogTopics.filter((catalogTopic) =>
    (levelFilter === "all" || catalogTopic.level === levelFilter) &&
    (!careerOnly || catalogTopic.careerFocused)
  );

  const exercises = practiceMode === "gap_fill"
    ? topic.exercises
    : practiceMode === "sentence_combining"
      ? topicSentenceCombiningExercises
      : topicProofreaderExercises;
  const exercise = exercises[activeIndex];
  const completedCount = completed.size;
  const topicComplete = completedCount === validExerciseIds.size;
  const progress = Math.round((completedCount / validExerciseIds.size) * 100);
  const practiceLabels: Record<PracticeMode, string> = {
    gap_fill: text.practice,
    sentence_combining: text.sentenceCombining,
    proofreader: text.proofreader,
  };

  useEffect(() => {
    const generation = ++loadGeneration.current;
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => {
      let localCompleted = new Set<string>();
      try {
        const saved = JSON.parse(window.localStorage.getItem(storageKey) ?? "[]") as string[];
        localCompleted = new Set(saved.filter((id) => validExerciseIds.has(id)));
      } catch {
        localCompleted = new Set();
      }
      setCompleted(localCompleted);

      void fetch(`/api/english-learning/progress?topicId=${encodeURIComponent(topic.id)}`, {
        cache: "no-store",
        signal: controller.signal,
      })
        .then(async (response) => {
          if (!response.ok) throw new Error("Progress source unavailable.");
          const payload = (await response.json()) as { progress: ProgressPayload };
          const serverCompleted = new Set(
            payload.progress.completedExerciseIds.filter((id) => validExerciseIds.has(id))
          );
          const localOnlyIds = Array.from(localCompleted).filter(
            (id) => !serverCompleted.has(id)
          );
          let finalProgress = payload.progress;
          if (localOnlyIds.length > 0) {
            const importResponse = await fetch("/api/english-learning/progress", {
              method: "PUT",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({
                topicId: topic.id,
                completedExerciseIds: Array.from(localCompleted),
              }),
              signal: controller.signal,
            });
            if (!importResponse.ok) throw new Error("Progress import unavailable.");
            const importPayload = (await importResponse.json()) as {
              progress: ProgressPayload;
            };
            finalProgress = importPayload.progress;
          }
          if (loadGeneration.current !== generation) return;
          const synced = new Set(
            finalProgress.completedExerciseIds.filter((id) => validExerciseIds.has(id))
          );
          setCompleted(synced);
          window.localStorage.setItem(storageKey, JSON.stringify(Array.from(synced)));
          setSyncState("synced");
        })
        .catch((error: unknown) => {
          if (error instanceof DOMException && error.name === "AbortError") return;
          if (loadGeneration.current !== generation) return;
          setSyncState("local");
        });
    }, 0);

    return () => {
      controller.abort();
      window.clearTimeout(timeoutId);
    };
  }, [storageKey, topic.id, validExerciseIds]);

  useEffect(() => {
    if (practiceOnly) return;

    const controller = new AbortController();
    void fetch("/api/english-learning/progress?overview=1", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("Progress overview unavailable.");
        const payload = (await response.json()) as { progress: TopicProgress[] };
        setCatalogProgress(
          Object.fromEntries(payload.progress.map((progress) => [progress.topicId, progress]))
        );
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
      });

    return () => controller.abort();
  }, [practiceOnly]);

  function saveCompleted(next: Set<string>) {
    setCompleted(next);
    window.localStorage.setItem(storageKey, JSON.stringify(Array.from(next)));
  }

  async function checkAnswer() {
    if (syncState === "saving") return;
    const localIsCorrect = evaluateGrammarAnswer(exercise, answer, selectedSegment);
    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);
    setSyncState("saving");

    let isCorrect = localIsCorrect;
    let serverProgress: ProgressPayload | null = null;
    try {
      const response = await fetch("/api/english-learning/progress", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          topicId: topic.id,
          exerciseId: exercise.id,
          answer,
          selectedSegment: exercise.type === "proofreader" ? selectedSegment : null,
        }),
      });
      if (!response.ok) throw new Error("Progress source unavailable.");
      const payload = (await response.json()) as {
        isCorrect: boolean;
        progress: ProgressPayload;
      };
      isCorrect = payload.isCorrect;
      serverProgress = payload.progress;
      setSyncState("synced");
    } catch {
      setSyncState("local");
    }

    if (isCorrect) {
      const next = new Set([
        ...completed,
        ...(serverProgress?.completedExerciseIds ?? []),
      ]);
      next.add(exercise.id);
      saveCompleted(next);
      setResult("correct");
      return;
    }

    if (serverProgress) {
      const next = new Set([
        ...completed,
        ...serverProgress.completedExerciseIds.filter((id) => validExerciseIds.has(id)),
      ]);
      saveCompleted(next);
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

  async function resetTopic() {
    loadGeneration.current += 1;
    saveCompleted(new Set());
    selectExercise(0);
    setSyncState("saving");
    try {
      const response = await fetch(
        `/api/english-learning/progress?topicId=${encodeURIComponent(topic.id)}`,
        { method: "DELETE" }
      );
      if (!response.ok) throw new Error("Progress source unavailable.");
      setSyncState("synced");
    } catch {
      setSyncState("local");
    }
  }

  const locked = result === "correct" || result === "final_error";

  return (
    <div className="grid gap-6" data-native-i18n>
      {!practiceOnly ? <section className="grid gap-4">
        <div>
          <h3 className="text-2xl font-semibold text-foreground">{text.catalogTitle}</h3>
          <p className="mt-1 max-w-prose text-muted-foreground">{text.catalogDescription}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-card p-2 shadow-sm">
          {(["all", "A2", "B1", "B1+", "B2", "C1"] as const).map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => setLevelFilter(level)}
              aria-pressed={levelFilter === level}
              className={cn(
                "rounded-xl px-3 py-2 text-sm font-semibold transition",
                levelFilter === level
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              {level === "all" ? text.allLevels : level}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setCareerOnly((current) => !current)}
            aria-pressed={careerOnly}
            className={cn(
              "ml-auto flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition",
              careerOnly
                ? "bg-info text-info-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            <BriefcaseBusinessIcon className="size-4" />
            {text.careerOnly}
          </button>
        </div>

        {catalogTopics.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {catalogTopics.map((catalogTopic) => (
              <Card key={catalogTopic.id} className={cn(catalogTopic.status === "available" && "border-primary/40 ring-1 ring-primary/20")}>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge className="rounded-full bg-secondary text-secondary-foreground hover:bg-muted">{catalogTopic.level}</Badge>
                    <Badge variant={catalogTopic.status === "available" ? "default" : "outline"} className="rounded-full">
                      {catalogTopic.status === "available" ? text.available : text.upcoming}
                    </Badge>
                  </div>
                  <CardTitle className="mt-2 text-lg">{catalogTopic.title[language]}</CardTitle>
                  <CardDescription className="leading-6">{catalogTopic.summary[language]}</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-4">
                  <div className="flex flex-wrap gap-1.5">
                    {catalogTopic.contexts.map((context) => (
                      <Badge key={context} variant="outline" className="rounded-full text-xs">
                        {context === "interview" ? text.interviewContext : context === "it" ? text.itContext : text.generalContext}
                      </Badge>
                    ))}
                    {catalogProgress[catalogTopic.id]?.status === "completed" ? (
                      <Badge className="rounded-full bg-success text-success-foreground hover:bg-success">
                        <CheckCircle2Icon className="mr-1 size-3.5" />{text.completedBadge}
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="rounded-full text-xs">
                        {text.progressBadge} {catalogProgress[catalogTopic.id]?.completedCount ?? 0}/{getGrammarExercisesForTopic(catalogTopic.id).length}
                      </Badge>
                    )}
                  </div>
                  {catalogTopic.status === "available" ? (
                    <Link
                      href={`/english-learning/grammar/${catalogTopic.id}`}
                      className={cn(buttonVariants({ size: "sm" }), "w-fit transition-transform active:scale-[0.98]")}
                    >
                      <PlayCircleIcon />{text.openLesson}
                    </Link>
                  ) : (
                    <Button size="sm" variant="outline" className="w-fit" disabled>
                      <LockKeyholeIcon />{text.upcoming}
                    </Button>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <Card><CardContent className="p-6 text-sm text-muted-foreground">{text.emptyCatalog}</CardContent></Card>
        )}
      </section> : null}

      {practiceOnly ? <>
      <section id="active-grammar-lesson" className="grid scroll-mt-24 gap-4 lg:grid-cols-[1fr_16rem]">
        <div>
          {practiceOnly ? (
            <Link
              href="/english-learning?tab=grammar"
              className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "mb-4 -ml-2 text-muted-foreground")}
            >
              <ArrowLeftIcon />{language === "uk" ? "Усі теми" : "All topics"}
            </Link>
          ) : null}
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="rounded-full bg-info text-info-foreground hover:bg-info">{topic.level}</Badge>
            <Badge variant="outline" className="rounded-full">{practiceLabels[practiceMode]}</Badge>
          </div>
          <h3 className="mt-3 text-2xl font-semibold text-foreground">{topic.title[language]}</h3>
          <p className="mt-1 max-w-prose text-muted-foreground">{topic.summary[language]}</p>
        </div>
        <Card size="sm">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-sm"><span className="text-muted-foreground">{text.progress}</span><strong>{completedCount}/{validExerciseIds.size}</strong></div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${progress}%` }} /></div>
            <div className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
              {syncState === "saving" ? <LoaderCircleIcon className="size-3.5 animate-spin" /> : syncState === "synced" ? <CloudCheckIcon className="size-3.5 text-success-foreground" /> : <HardDriveIcon className="size-3.5" />}
              <span>{syncState === "saving" ? text.saving : syncState === "synced" ? text.synced : text.localOnly}</span>
            </div>
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-4 xl:grid-cols-[19rem_minmax(0,1fr)]">
        <div className="grid h-fit gap-4 xl:sticky xl:top-24">
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><BookOpenCheckIcon className="size-5 text-primary" />{text.theory}</CardTitle><CardDescription>{topic.title[language]}</CardDescription></CardHeader>
            <CardContent className="grid gap-4 text-sm">
              <div><p className="font-semibold text-foreground">{text.formula}</p><code className="mt-1 block rounded-xl bg-secondary px-3 py-2 text-secondary-foreground">{topic.formula}</code></div>
              <div><p className="font-semibold text-foreground">{text.markers}</p><div className="mt-2 flex flex-wrap gap-1.5">{topic.markers.map((marker) => <Badge key={marker} variant="outline" className="rounded-full">{marker}</Badge>)}</div></div>
              <div><p className="font-semibold text-foreground">{text.examples}</p><div className="mt-2 grid gap-2">{topic.examples.map((example) => <div key={example.correct} className="rounded-xl bg-success p-3"><p className="font-medium text-success-foreground">{example.correct}</p>{language === "uk" ? <p className="mt-1 text-xs text-success-foreground">{example.translation}</p> : null}</div>)}</div></div>
              <div><p className="font-semibold text-foreground">{text.mistake}</p><p className="mt-1 text-xs leading-5 text-muted-foreground">{text.mistakeHint}</p><div className="mt-2 rounded-xl bg-destructive/10 p-3"><p className="text-foreground"><strong>{text.incorrect}:</strong> {topic.commonMistake.incorrect}</p><p className="mt-2 text-success-foreground"><strong>{text.correctLabel}:</strong> {topic.commonMistake.correct}</p></div></div>
            </CardContent>
          </Card>
        </div>

        <div className="grid min-w-0 gap-4">
          <div className="flex gap-2 overflow-x-auto rounded-2xl border border-border bg-card p-2 shadow-sm">
            {(["gap_fill", "sentence_combining", "proofreader"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => selectPracticeMode(mode)}
                aria-pressed={practiceMode === mode}
                disabled={syncState === "saving"}
                className={cn(
                  "shrink-0 whitespace-nowrap rounded-xl px-3 py-2 text-sm font-semibold transition",
                  practiceMode === mode ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"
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
                <div className="flex gap-2">{exercises.map((item, index) => <button key={item.id} type="button" onClick={() => selectExercise(index)} disabled={syncState === "saving"} aria-label={`${text.exercise} ${index + 1}`} className={cn("rounded-full disabled:cursor-not-allowed disabled:opacity-60", index === activeIndex && "ring-2 ring-ring ring-offset-2 ring-offset-card")}>{completed.has(item.id) ? <CheckCircle2Icon className="size-6 text-success-foreground" /> : <CircleIcon className="size-6 text-muted-foreground" />}</button>)}</div>
              </div>
            </CardHeader>
            <CardContent className="grid gap-5">
              <div className="rounded-2xl bg-muted p-5">
                <p className="text-sm leading-6 text-muted-foreground">{exercise.prompt[language]}</p>
                {exercise.type === "gap_fill" ? (
                  <div className="mt-4 flex flex-col gap-2 text-lg font-medium text-foreground sm:flex-row sm:items-center">
                    <span>{exercise.sentenceBefore}</span>
                    <Input value={answer} onChange={(event) => { setAnswer(event.target.value); if (result === "first_error") setResult("idle"); }} onKeyDown={(event) => { if (event.key === "Enter" && answer.trim() && !locked && syncState !== "saving") void checkAnswer(); }} disabled={locked || syncState === "saving"} aria-invalid={result === "first_error" || result === "final_error"} placeholder={text.placeholder} className="h-11 max-w-md bg-card text-base text-card-foreground dark:bg-card" autoComplete="off" />
                    <span>{exercise.sentenceAfter}</span>
                  </div>
                ) : exercise.type === "sentence_combining" ? (
                  <div className="mt-4 grid gap-3">
                    <div className="grid gap-2 sm:grid-cols-2">{exercise.sourceSentences.map((sentence) => <div key={sentence} className="rounded-xl border border-border bg-card p-3 text-sm font-medium text-card-foreground">{sentence}</div>)}</div>
                    <textarea value={answer} onChange={(event) => { setAnswer(event.target.value); if (result === "first_error") setResult("idle"); }} disabled={locked || syncState === "saving"} aria-invalid={result === "first_error" || result === "final_error"} placeholder={text.combiningPlaceholder} className="min-h-28 w-full resize-y rounded-xl border border-input bg-card p-3 text-base text-card-foreground placeholder:text-muted-foreground outline-none transition focus:border-ring focus:ring-3 focus:ring-ring/30 aria-invalid:border-destructive disabled:cursor-not-allowed disabled:opacity-60" />
                  </div>
                ) : (
                  <div className="mt-4 grid gap-4">
                    <div>
                      <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">{text.selectError}</p>
                      <div className="rounded-2xl border border-border bg-card p-4 text-base leading-8 text-card-foreground">
                        {exercise.segments.map((segment, index) => (
                          <button
                            key={`${segment}-${index}`}
                            type="button"
                            onClick={() => { setSelectedSegment(index); if (result === "first_error") setResult("idle"); }}
                            disabled={locked || syncState === "saving"}
                            aria-pressed={selectedSegment === index}
                            className={cn(
                              "rounded-md px-1 text-left transition hover:bg-warning hover:text-warning-foreground",
                              selectedSegment === index && "bg-warning text-warning-foreground ring-2 ring-warning-foreground"
                            )}
                          >
                            {segment}
                          </button>
                        ))}
                      </div>
                    </div>
                    <Input value={answer} onChange={(event) => { setAnswer(event.target.value); if (result === "first_error") setResult("idle"); }} onKeyDown={(event) => { if (event.key === "Enter" && answer.trim() && selectedSegment !== null && !locked && syncState !== "saving") void checkAnswer(); }} disabled={locked || syncState === "saving"} aria-invalid={result === "first_error" || result === "final_error"} placeholder={text.proofreaderPlaceholder} className="h-11 max-w-xl bg-card text-base text-card-foreground dark:bg-card" autoComplete="off" />
                  </div>
                )}
              </div>

              {result === "correct" ? <Feedback tone="success" icon={CheckCircle2Icon} title={text.correct}><p>{exercise.explanation[language]}</p></Feedback> : null}
              {result === "first_error" ? <Feedback tone="warning" icon={LightbulbIcon} title={text.firstError}><p><strong>{text.hint}:</strong> {exercise.hint[language]}</p></Feedback> : null}
              {result === "final_error" ? <Feedback tone="error" icon={XCircleIcon} title={text.finalError}><p><strong>{text.answer}:</strong> {exercise.answers[0]}</p><p className="mt-1">{exercise.explanation[language]}</p></Feedback> : null}

              <div className="flex flex-wrap gap-2">
                {!locked ? <Button onClick={() => void checkAnswer()} disabled={syncState === "saving" || !answer.trim() || (exercise.type === "proofreader" && selectedSegment === null)}>{syncState === "saving" ? <LoaderCircleIcon className="animate-spin" /> : null}{syncState === "saving" ? text.saving : result === "first_error" ? text.retry : text.check}</Button> : null}
                {locked && activeIndex < exercises.length - 1 ? <Button onClick={() => selectExercise(activeIndex + 1)}>{text.next}</Button> : null}
                <Button variant="outline" disabled={syncState === "saving"} onClick={() => { setAnswer(""); setAttempts(0); setResult("idle"); setSelectedSegment(null); }}><RotateCcwIcon />{text.retry}</Button>
              </div>
            </CardContent>
          </Card>

          {topicComplete ? <Card className="border-success-foreground/30 bg-success"><CardContent className="flex items-start gap-3 p-5"><CheckCircle2Icon className="mt-0.5 size-6 text-success-foreground" /><div><p className="font-semibold text-success-foreground">{text.completed}</p><p className="mt-1 text-sm text-success-foreground">{text.completedDescription}</p><Button variant="outline" className="mt-3 bg-card text-card-foreground" onClick={() => void resetTopic()} disabled={syncState === "saving"}>{text.reset}</Button></div></CardContent></Card> : null}
        </div>
      </section>
      </> : null}
    </div>
  );
}

function Feedback({ tone, icon: Icon, title, children }: { tone: "success" | "warning" | "error"; icon: typeof CheckCircle2Icon; title: string; children: ReactNode }) {
  const styles = { success: "border-success-foreground/30 bg-success text-success-foreground", warning: "border-warning-foreground/30 bg-warning text-warning-foreground", error: "border-destructive/50 bg-destructive/10 text-foreground" };
  return <div role="status" className={cn("flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm leading-6", styles[tone])}><Icon className="mt-0.5 size-5 shrink-0" /><div><p className="font-semibold">{title}</p>{children}</div></div>;
}
