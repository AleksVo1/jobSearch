"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import {
  ArrowLeftIcon, ArrowRightIcon, BookOpenCheckIcon, CheckCircle2Icon,
  ChevronDownIcon, LightbulbIcon, RotateCcwIcon,
} from "lucide-react";

import { useLanguage } from "@/components/providers/language-provider";
import type { GrammarLesson, GrammarTopic } from "@/features/english-learning/grammar";
import { cn } from "@/lib/utils";
import { EnglishWorkspace, headingClass, panel, progressStyle } from "./english-workspace";
import { rememberStep } from "./grammar-progress";
import { useLessonProgress } from "./use-lesson-progress";

const modes = [
  { id: "exercises", uk: "Пропуски", en: "Gaps" },
  { id: "combining", uk: "Поєднання", en: "Combining" },
  { id: "proofreader", uk: "Редагування", en: "Editing" },
] as const;
type Mode = (typeof modes)[number]["id"];
type Draft = {
  answer: string;
  segment: number | null;
  attempts: number;
  hint: boolean;
  correct: boolean;
};
const blank: Draft = { answer: "", segment: null, attempts: 0, hint: false, correct: false };
const catalogHref = "/english-learning?tab=grammar";
const primary = "inline-flex min-h-12 min-w-0 items-center justify-center gap-2 rounded-xl bg-primary px-2 py-2 text-sm font-bold text-primary-foreground disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground";
const secondary = "inline-flex min-h-12 min-w-0 items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-2 py-2 text-sm font-bold text-card-foreground hover:bg-muted disabled:text-muted-foreground";
const field = "w-full min-w-0 rounded-xl border border-muted-foreground/70 bg-card px-3 py-2.5 text-base font-normal text-card-foreground focus-visible:outline-2 focus-visible:outline-ring aria-invalid:border-warning-foreground";
const statusCopy = {
  uk: {
    loading: "Завантаження прогресу…", saving: "Збереження…", synced: "Прогрес синхронізовано",
    local: "Прогрес доступний у цьому браузері. Синхронізація недоступна.",
    memory: "Синхронізація недоступна. Не закривайте сторінку під час виконання вправ.",
    changed: "Сеанс змінився. Оновіть сторінку, щоб продовжити.",
    resetFailed: "Не вдалося підтвердити скидання. Оновіть сторінку, щоб перевірити прогрес.",
  },
  en: {
    loading: "Loading progress…", saving: "Saving…", synced: "Progress synced",
    local: "Progress is available in this browser. Sync is unavailable.",
    memory: "Sync is unavailable. Keep this page open while practising.",
    changed: "Your session changed. Reload this page to continue.",
    resetFailed: "Couldn’t confirm the reset. Reload the page to check your progress.",
  },
};

export function GrammarLab({ practiceScope, ...lesson }: GrammarLesson & { practiceScope?: string }) {
  const { language } = useLanguage();
  const uk = language === "uk";
  const { topic } = lesson;
  const { resume, completed, total, busy, sync, check, reset } = useLessonProgress(lesson, practiceScope);
  const [selectedMode, setMode] = useState<Mode>();
  const [positions, setPositions] = useState<Partial<Record<Mode, number>>>({});
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [confirmReset, setConfirmReset] = useState(false);
  const chooser = useRef<HTMLDetailsElement>(null);
  const response = useRef<HTMLDivElement>(null);
  const answerField = useRef<HTMLLabelElement>(null);
  const sets = { exercises: topic.exercises, combining: lesson.combining, proofreader: lesson.proofreader };
  const mode = selectedMode ?? modes.find(({ id }) => sets[id].some((item) => item.id === resume))?.id ?? "exercises";
  const exercises = sets[mode];
  function position(id: Mode) {
    return positions[id] ?? Math.max(0, sets[id].findIndex((item) => item.id === resume));
  }
  const index = position(mode);
  const exercise = exercises[index];
  const current = drafts[exercise.id] ?? blank;
  const locked = current.correct || current.attempts >= 2;
  const last = mode === "proofreader" && index === exercises.length - 1;
  const canCheck = !busy && !locked && !!current.answer.trim()
    && (exercise.type !== "proofreader" || current.segment !== null);

  function edit(changes: Partial<Draft>) {
    setDrafts((previous) => ({ ...previous, [exercise.id]: { ...(previous[exercise.id] ?? blank), ...changes } }));
  }

  function focusAnswer() {
    requestAnimationFrame(() => answerField.current?.querySelector<HTMLInputElement | HTMLTextAreaElement>("input,textarea")?.focus());
  }

  function move(nextMode: Mode, step: number, focusStep = true) {
    if (practiceScope) rememberStep(practiceScope, topic.id, sets[nextMode][step].id);
    setMode(nextMode);
    setPositions((before) => ({ ...before, [nextMode]: step }));
    if (chooser.current) chooser.current.open = false;
    if (focusStep) requestAnimationFrame(() => chooser.current?.querySelector("summary")?.focus());
  }

  function next() {
    if (index + 1 < exercises.length) move(mode, index + 1);
    else move(mode === "exercises" ? "combining" : "proofreader", 0);
  }

  async function submit() {
    if (!canCheck) return;
    const correct = await check(exercise, current.answer, current.segment);
    if (correct === null) return;
    const attempts = current.attempts + 1;
    edit({ correct, attempts });
    if (correct || attempts >= 2) requestAnimationFrame(() => response.current?.focus());
    else focusAnswer();
  }

  function collapse(event: KeyboardEvent<HTMLDetailsElement>) {
    if (event.key !== "Escape" || !event.currentTarget.open) return;
    event.currentTarget.open = false;
    event.currentTarget.querySelector("summary")?.focus();
  }

  const inputProps = {
    lang: "en", value: current.answer, maxLength: 500, autoComplete: "off", autoCapitalize: "none",
    spellCheck: false, disabled: busy, "aria-invalid": current.attempts > 0, "aria-describedby": "grammar-prompt",
    className: field,
  };

  return (
    <EnglishWorkspace tab="grammar">
      <div className="mx-auto grid max-w-[680px] min-w-0 grid-cols-1 gap-3" data-native-i18n>
        <div>
          <Link href={catalogHref} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-primary">
            <ArrowLeftIcon size={17} aria-hidden />{uk ? "Усі теми" : "All topics"}
          </Link>
          <h1 className={headingClass}>{topic.title[language]}</h1>
        </div>
        <div className="flex min-w-0 items-center gap-3">
          <span className="rounded-xl bg-muted px-3 py-2 text-sm font-bold">{topic.level}</span>
          <progress aria-label={uk ? "Прогрес теми" : "Topic progress"} className={progressStyle} value={completed.size} max={total} />
          <span className="text-[13px] text-muted-foreground tabular-nums">{completed.size} / {total}</span>
        </div>
        <p aria-live="polite" className={cn("text-xs text-muted-foreground", (sync === "changed" || sync === "resetFailed") && "rounded-lg bg-warning p-3 text-warning-foreground")}>{statusCopy[language][sync]}</p>
        <div className="flex flex-wrap gap-1 rounded-2xl border border-border bg-muted p-1" role="group" aria-label={uk ? "Тип вправи" : "Exercise type"}>
          {modes.map((item) => (
            <button type="button" key={item.id} aria-pressed={item.id === mode} disabled={busy} onClick={() => move(item.id, position(item.id), false)}
              className="min-h-11 min-w-0 flex-auto rounded-xl px-1 py-1 text-xs font-bold text-muted-foreground aria-pressed:bg-card aria-pressed:text-primary aria-pressed:shadow-sm sm:text-sm">
              {item[language]}
            </button>
          ))}
        </div>

        <section className={cn(panel, "grid grid-cols-1 gap-4 px-[9px] py-3 min-[375px]:p-4 sm:p-5")}>
          <details ref={chooser} onKeyDown={collapse} className="group/steps -mt-1 border-b border-border pb-1">
            <summary className="flex min-h-11 cursor-pointer list-none flex-wrap items-center justify-between gap-2 text-sm font-bold [&::-webkit-details-marker]:hidden">
              <span>{uk ? "Вправа" : "Exercise"} {index + 1} / {exercises.length}</span>
              <span className="inline-flex items-center gap-1 text-primary">{uk ? "Обрати" : "Choose step"}<ChevronDownIcon size={16} aria-hidden className="group-open/steps:rotate-180" /></span>
            </summary>
            <div className="grid min-w-0 grid-cols-5 gap-[4px] py-2">
              {exercises.map((item, i) => (
                <button type="button" key={item.id} onClick={() => move(mode, i)} disabled={busy} aria-pressed={i === index}
                  aria-label={`${uk ? "Вправа" : "Exercise"} ${i + 1}${completed.has(item.id) ? (uk ? ", виконано" : ", completed") : ""}`}
                  className="relative min-h-12 rounded-xl border border-border bg-card text-[min(.875rem,26px)] font-bold whitespace-nowrap tabular-nums hover:bg-muted aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:text-primary">
                  {i + 1}
                  {completed.has(item.id) && <span aria-hidden className="absolute bottom-1 left-1/2 size-1.5 -translate-x-1/2 rounded-full bg-success-foreground" />}
                </button>
              ))}
            </div>
            <p className="mb-2 text-xs text-muted-foreground">{uk ? "Зелена крапка позначає виконані вправи." : "A green dot marks completed exercises."}</p>
          </details>

          <h2 id="grammar-prompt" className="text-[17px] leading-snug font-bold tracking-tight">{exercise.prompt[language]}</h2>
          {exercise.type === "gap_fill" ? (
            <p lang="en" className="rounded-xl bg-muted p-3 text-xl leading-snug font-semibold tracking-tight">
              {exercise.sentenceBefore} <span className="inline-block min-w-14 border-b-2 border-primary text-primary">{locked ? exercise.answers[0] : <span className="sr-only">blank</span>}</span> {exercise.sentenceAfter}
            </p>
          ) : exercise.type === "sentence_combining" ? (
            <div lang="en" className="grid grid-cols-1 gap-2 rounded-xl bg-muted p-3 text-base">
              {exercise.sourceSentences.map((sentence) => <p key={sentence}>{sentence}</p>)}
            </div>
          ) : (
            <div role="group" aria-label={uk ? "Фрагменти речення" : "Sentence fragments"} className="flex flex-wrap gap-1.5">
              {exercise.segments.map((segment, originalIndex) => segment.trim() ? (
                <button type="button" lang="en" key={originalIndex} aria-pressed={current.segment === originalIndex} disabled={locked || busy}
                  onClick={() => edit({ segment: originalIndex })}
                  className="min-h-11 max-w-full min-w-[44px] rounded-xl border border-border bg-card px-2 py-1.5 text-left text-[15px] hover:bg-warning hover:text-warning-foreground aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:text-primary">
                  {segment}
                </button>
              ) : null)}
            </div>
          )}
          {locked ? (
            <>
              <div ref={response} role="status" tabIndex={-1} className={cn("grid scroll-mt-20 grid-cols-1 gap-1.5 rounded-xl p-3 text-sm", current.correct ? "bg-success text-success-foreground" : "bg-warning text-warning-foreground")}>
                <strong>{current.correct ? (uk ? "Правильно" : "Correct") : (uk ? "Зразок відповіді" : "Sample answer")}</strong>
                <p lang="en" className="text-base">{exercise.answers[0]}</p>
                <p>{exercise.explanation[language]}</p>
              </div>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,7rem),1fr))] gap-2">
                <button type="button" className={secondary} onClick={() => { edit(blank); focusAnswer(); }}><RotateCcwIcon size={16} aria-hidden />{uk ? "Ще раз" : "Try again"}</button>
                {last ? <Link href={catalogHref} className={primary}>{uk ? "Усі теми" : "All topics"}</Link>
                  : <button type="button" className={primary} onClick={next}>{uk ? "Далі" : "Next"}<ArrowRightIcon size={16} aria-hidden /></button>}
              </div>
            </>
          ) : (
            <form className="grid min-w-0 grid-cols-1 gap-3" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
              <label ref={answerField} className="grid min-w-0 grid-cols-1 gap-2 text-sm font-bold">
                {uk ? "Ваша відповідь" : "Your answer"}
                {exercise.type === "sentence_combining"
                  ? <textarea {...inputProps} rows={3} onChange={(event) => edit({ answer: event.target.value })} />
                  : <input {...inputProps} onChange={(event) => edit({ answer: event.target.value })} />}
              </label>
              {(current.hint || current.attempts > 0) && <div role="status" className="grid gap-1 rounded-xl bg-warning p-3 text-sm text-warning-foreground">
                <strong>{current.attempts ? (uk ? "Спробуйте ще раз" : "Try again") : (uk ? "Підказка" : "Hint")}</strong>
                <p>{exercise.hint[language]}</p>
              </div>}
              <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,7rem),1fr))] gap-2">
                <button type="button" className={secondary} disabled={busy || current.hint || current.attempts > 0} onClick={() => { edit({ hint: true }); focusAnswer(); }}>
                  <LightbulbIcon size={16} aria-hidden />{uk ? "Підказка" : "Hint"}
                </button>
                <button type="submit" className={primary} disabled={!canCheck}>{uk ? "Перевірити" : "Check"}</button>
              </div>
            </form>
          )}
        </section>
        {completed.size === total && <section className="grid gap-3 rounded-xl bg-success p-4 text-success-foreground">
          <h2 className="flex items-center gap-2 font-bold"><CheckCircle2Icon size={18} aria-hidden />{uk ? "Тему завершено" : "Topic complete"}</h2>
          {confirmReset ? (
            <>
              <p className="text-sm">{uk ? "Скинути прогрес усіх вправ цієї теми?" : "Reset progress for every exercise in this topic?"}</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={secondary} disabled={busy} onClick={() => setConfirmReset(false)}>{uk ? "Скасувати" : "Cancel"}</button>
                <button type="button" disabled={busy} className={primary} onClick={async () => {
                  if (await reset()) {
                    setDrafts({});
                    setPositions({ exercises: 0, combining: 0, proofreader: 0 });
                    move("exercises", 0);
                  }
                  setConfirmReset(false);
                }}>{uk ? "Скинути прогрес" : "Reset progress"}</button>
              </div>
            </>
          ) : <button type="button" disabled={busy} className={secondary} onClick={() => setConfirmReset(true)}>{uk ? "Почати тему заново" : "Restart topic"}</button>}
        </section>}
        <ReferenceCard topic={topic} onKeyDown={collapse} />
      </div>
    </EnglishWorkspace>
  );
}

function ReferenceCard({ topic, onKeyDown }: { topic: GrammarTopic; onKeyDown: (event: KeyboardEvent<HTMLDetailsElement>) => void }) {
  const { language } = useLanguage();
  const uk = language === "uk";
  return (
    <details onKeyDown={onKeyDown} className={cn(panel, "group/reference px-4 text-sm")}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 font-bold [&::-webkit-details-marker]:hidden">
        <BookOpenCheckIcon size={18} className="text-primary" aria-hidden />{uk ? "Шпаргалка" : "Reference card"}<ChevronDownIcon size={16} aria-hidden className="ml-auto group-open/reference:rotate-180" />
      </summary>
      <div className="grid min-w-0 grid-cols-1 gap-3 pb-4">
        <p>{topic.summary[language]}</p>
        <strong>{uk ? "Формула" : "Formula"}</strong>
        <code lang="en" className="rounded-xl bg-secondary p-3 text-secondary-foreground">{topic.formula}</code>
        <strong>{uk ? "Маркери" : "Markers"}</strong>
        <p lang="en">{topic.markers.join(" · ")}</p>
        <strong>{uk ? "Приклади" : "Examples"}</strong>
        {topic.examples.map((example) => <div key={example.correct} className="rounded-xl bg-success p-3 text-success-foreground">
          <p lang="en">{example.correct}</p>{uk && <p className="mt-1">{example.translation}</p>}
        </div>)}
        <strong>{uk ? "Типова помилка" : "Common mistake"}</strong>
        <p className="rounded-xl bg-warning p-3 text-warning-foreground"><strong>{uk ? "Неправильно" : "Incorrect"}:</strong> <span lang="en">{topic.commonMistake.incorrect}</span></p>
        <p className="rounded-xl bg-success p-3 text-success-foreground"><strong>{uk ? "Правильно" : "Correct"}:</strong> <span lang="en">{topic.commonMistake.correct}</span></p>
      </div>
    </details>
  );
}
