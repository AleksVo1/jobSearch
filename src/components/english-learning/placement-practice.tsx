"use client";

import { ArrowLeftIcon, ArrowRightIcon, TargetIcon, XIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { useLanguage } from "@/components/providers/language-provider";
import {
  evaluatePlacement, placementBands, placementItems, placementOrder,
  type PlacementBand, type PlacementResponses,
} from "@/features/english-learning/placement";
import { openPracticeGoal, savePracticeGoal } from "@/features/english-learning/practice-goal";
import { practiceOwner, type PracticeIdentity } from "@/features/english-learning/practice-store";
import { cn } from "@/lib/utils";

import {
  focus, narrow, panel, PracticeMeter, primary, promptTitle, quiet, segment, segmented,
  StorageNotice, title, usePracticeReady,
} from "./practice-ui";

const skills = {
  uk: { grammar: "Граматика", vocabulary: "Лексика", reading: "Читання" },
  en: { grammar: "Grammar", vocabulary: "Vocabulary", reading: "Reading" },
};

type Quiz = {
  order: number[][];
  index: number;
  selected: number | null;
  responses: PlacementResponses;
};

type Goal = ReturnType<typeof openPracticeGoal>;
function PracticeGoal({ state, setState, busy, setBusy }: {
  state: Goal; setState: (goal: Goal) => void; busy: boolean; setBusy: (busy: boolean) => void;
}) {
  const uk = useLanguage().language === "uk";
  const disabled = busy || state.store.mode === "conflict";

  async function choose(goal: PlacementBand | null) {
    if (disabled || state.goal === goal) return;
    setBusy(true);
    setState(await savePracticeGoal(state, goal));
    setBusy(false);
  }

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex min-h-[44px] flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-muted-foreground uppercase">
          <TargetIcon size={16} aria-hidden />{uk ? "Моя ціль" : "My goal"}
        </span>
        {state.goal && (
          <button type="button" disabled={disabled} className={cn(quiet, "min-h-[44px] min-w-[44px] max-w-full")} onClick={() => void choose(null)}>
            <XIcon size={16} aria-hidden />{uk ? "Зняти ціль" : "Clear goal"}
          </button>
        )}
      </div>
      {/* Keep four columns at default text size; reflow as the text grows. */}
      <div className={segmented + " grid-cols-[repeat(auto-fit,minmax(min(100%,max(44px,2.5rem)),1fr))]"}
        role="group" aria-label={uk ? "Моя ціль" : "My goal"}>
        {placementBands.map((band) => (
          <button key={band} type="button" aria-pressed={state.goal === band} aria-disabled={disabled}
            className={cn(segment, "min-h-[44px] min-w-[44px] aria-disabled:opacity-65")} onClick={() => void choose(band)}>{band}</button>
        ))}
      </div>
      {state.store.mode === "local" && (
        <p className="text-xs leading-relaxed text-muted-foreground">
          {uk ? "Ціль зберігається лише в цьому браузері. Результат перевірки її не змінює." : "Your goal is saved only in this browser. The check won’t change it."}
        </p>
      )}
      <StorageNotice mode={state.store.mode} reload={() => setState(openPracticeGoal(state.owner))} />
    </div>
  );
}

type Result = ReturnType<typeof evaluatePlacement>;

function SkillReview({ result, responses }: { result: Result; responses: PlacementResponses }) {
  const { language } = useLanguage();
  const uk = language === "uk";
  return (
    <>
      {result.bySkill.map(({ skill, attempted, correct, total }) => (
        <div key={skill} className="flex flex-col gap-2 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-x-2">
            <strong>{skills[language][skill]}</strong>
            <span>{attempted ? (uk ? "Правильно: " : "Correct: ") + correct + " / " + attempted : uk ? "Немає відповідей" : "No answers"}</span>
          </div>
          <PracticeMeter position={correct} total={attempted} />
          {attempted < total && <span className="text-muted-foreground">{uk ? "Пропущено: " : "Skipped: "}{total - attempted}</span>}
        </div>
      ))}
      <details>
        <summary className={"min-h-11 cursor-pointer rounded-lg py-3 text-sm font-bold text-primary " + focus}>
          {uk ? "Пояснення до відповідей" : "Answer explanations"}
        </summary>
        <p className="mb-3 text-sm text-muted-foreground">
          {uk
            ? "Для рекомендації потрібно відповісти на всі запитання й мати щонайменше дві правильні відповіді з трьох на кожному рівні від A2 до рекомендованого."
            : "A recommendation requires answering every question and getting at least two of three right at each level from A2 through the suggested level."}
        </p>
        <ul className="flex flex-col gap-2.5">
          {placementItems.map((item, i) => {
            const selected = responses[item.id];
            const correct = selected === item.answer;
            const label = selected == null ? (uk ? "Пропущено" : "Skipped")
              : correct ? (uk ? "Правильно" : "Correct") : (uk ? "Варто повторити" : "Needs review");
            return (
              <li key={item.id} className={"flex flex-col gap-2 rounded-2xl p-3 text-sm leading-relaxed " +
                (correct ? "bg-success text-success-foreground" : "bg-warning text-warning-foreground")}>
                <strong>{i + 1}. {item.band} · {skills[language][item.skill]} · {label}</strong>
                <p lang="en">{item.prompt}</p>
                {selected != null && !correct && <p>{uk ? "Ваша відповідь: " : "Your answer: "}<span lang="en">{item.choices[selected]}</span></p>}
                <p>{uk ? "Правильна відповідь: " : "Correct answer: "}<strong lang="en">{item.choices[item.answer]}</strong></p>
                <p>{item.why[language]}</p>
              </li>
            );
          })}
        </ul>
      </details>
    </>
  );
}

function Placement({ owner }: { owner: string | null }) {
  const { language } = useLanguage();
  const uk = language === "uk";
  const [goal, setGoal] = useState(() => openPracticeGoal(owner));
  const [saving, setSaving] = useState(false);
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [active, setActive] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const result = quiz?.index === placementItems.length ? evaluatePlacement(quiz.responses) : null;
  const current = quiz && active ? placementItems[quiz.index] : null;
  const step = current ? current.id : result ? "result" : quiz ? "paused" : "home";

  useEffect(() => {
    if (step !== "home") heading.current?.focus();
  }, [step]);

  function start() {
    if (!quiz || result) setQuiz({ index: 0, order: placementOrder(), selected: null, responses: {} });
    setActive(true);
  }

  function answer(canonical: number | null) {
    if (!quiz || !current) return;
    const index = quiz.index + 1;
    setQuiz({
      ...quiz, index, selected: null,
      responses: { ...quiz.responses, [current.id]: canonical },
    });
    if (index === placementItems.length) setActive(false);
  }

  const recommendation = !result ? (uk ? "Орієнтир ще не визначено" : "No practice level suggested yet") : {
    incomplete: uk ? "Замало даних. Є пропущені запитання." : "Not enough evidence. Some questions were skipped.",
    mixed: uk ? "Результат неоднозначний. Варто спробувати більше вправ." : "Mixed results. Try more exercises before choosing a level.",
    start: uk ? "Почніть із вправ A2. Рівень не визначено." : "Start with A2 exercises. No level assigned.",
    practice: (uk ? "Рекомендована складність: " : "Suggested practice level: ") + result.recommendedBand,
  }[result.status];
  const startLabel = result ? (uk ? "Пройти ще раз" : "Try again")
    : quiz ? (uk ? "Продовжити " : "Continue ") + (quiz.index + 1) + "/" + placementItems.length
    : uk ? "Розпочати перевірку" : "Start level check";

  return (
    <div className={narrow} data-native-i18n>
      <div>
        {current ? (
          <button type="button" className={quiet} onClick={() => setActive(false)}>
            <ArrowLeftIcon size={16} aria-hidden />{uk ? "До огляду" : "Back to overview"}
          </button>
        ) : (
          <Link href="/english-learning?tab=dashboard" className={quiet}>
            <ArrowLeftIcon size={16} aria-hidden />{uk ? "Сьогодні" : "Today"}
          </Link>
        )}
        <h1 className={title}>{uk ? "Орієнтир для практики" : "Practice level"}</h1>
      </div>

      {current && quiz ? (
        <section className={panel}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-full bg-info px-2.5 py-1.5 text-xs font-bold text-info-foreground">{skills[language][current.skill]}</span>
            <span className="text-sm text-muted-foreground">{uk ? "Запитання " : "Question "}{quiz.index + 1} / {placementItems.length}</span>
          </div>
          <PracticeMeter position={quiz.index + 1} total={placementItems.length} />
          <h2 id="placement-prompt" tabIndex={-1} ref={heading} className={promptTitle} lang="en">{current.prompt}</h2>
          <div key={current.id} className="grid min-w-0 gap-2" role="group" aria-labelledby="placement-prompt" lang="en">
            {quiz.order[quiz.index].map((canonical, position) => (
              <button key={canonical} type="button" aria-pressed={quiz.selected === canonical}
                onClick={() => setQuiz({ ...quiz, selected: canonical })}
                className={"flex min-h-12 min-w-0 items-center gap-3 rounded-2xl border p-2.5 text-left text-sm font-semibold hover:bg-muted aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:text-accent-foreground " + focus}>
                <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-lg bg-muted text-xs text-muted-foreground">{"ABCD"[position]}</span>
                <span>{current.choices[canonical]}</span>
              </button>
            ))}
          </div>
          <button type="button" className={primary} disabled={quiz.selected === null} onClick={() => answer(quiz.selected)}>
            {quiz.index + 1 === placementItems.length ? (uk ? "Результат" : "See results") : (uk ? "Далі" : "Next")}
            <ArrowRightIcon size={18} aria-hidden />
          </button>
          <button type="button" className={quiet} onClick={() => answer(null)}>{uk ? "Не знаю" : "I’m not sure"}</button>
        </section>
      ) : (
        <section className={panel}>
          <PracticeGoal state={goal} setState={setGoal} busy={saving} setBusy={setSaving} />
          <div className="space-y-1 rounded-2xl bg-info p-3.5 text-sm leading-relaxed text-info-foreground">
            <h2 className="scroll-mt-36 font-bold" ref={heading} tabIndex={-1}>{recommendation}</h2>
            <p>{uk
              ? "12 запитань із граматики, лексики й читання. Це не сертифікат CEFR. Говоріння, письмо й аудіювання тут не оцінюємо."
              : "12 grammar, vocabulary and reading questions. This is not a CEFR certificate. Speaking, writing and listening are not assessed here."}</p>
          </div>
          {quiz && result && (
            <>
              <SkillReview result={result} responses={quiz.responses} />
              <Link className={primary} href={"/english-learning?tab=grammar" + (result.recommendedBand ? "&level=" + result.recommendedBand : "")}>
                {uk ? "До тем з граматики" : "Browse grammar topics"}<ArrowRightIcon size={18} aria-hidden />
              </Link>
            </>
          )}
          <button type="button" className={result ? quiet : primary} disabled={saving} onClick={start}>
            {startLabel}<ArrowRightIcon size={18} aria-hidden />
          </button>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {uk ? "Відповіді та результат не зберігаються після виходу з перевірки. Профіль і резюме не змінюються." : "Answers and results aren’t saved after you leave the check. Your profile and résumé stay unchanged."}
          </p>
        </section>
      )}
    </div>
  );
}

export function PlacementPractice(props: PracticeIdentity) {
  const owner = practiceOwner(props);
  return usePracticeReady() ? <Placement key={owner} owner={owner} /> : <div className="min-h-48" aria-busy="true" />;
}
