"use client";

import { ArrowLeftIcon, ArrowRightIcon, CheckCircle2Icon, LightbulbIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { useLanguage } from "@/components/providers/language-provider";
import { practiceOwner, writePracticeStore, type PracticeIdentity, type PracticeStore } from "@/features/english-learning/practice-store";
import { openPracticeWords, suggestWordDeck } from "@/features/english-learning/practice-words";
import { wordCards, wordDeckNames, type WordDeck } from "@/features/english-learning/word-cards";
import {
  applyWordEvent, startWordSession, wordDueDate, wordFeedback, wordPrompt, wordSummary,
  type WordProgress, type WordSession,
} from "@/features/english-learning/words";

import { PracticeHero } from "./practice-hero";
import {
  focus, narrow, panel, PracticeMeter, primary, promptTitle, quiet, segment, segmented,
  StorageNotice, title, usePracticeReady,
} from "./practice-ui";

const outcomes = {
  uk: {
    recalled: "Правильно без підказки", assisted: "Правильно з підказкою", practised: "Цього разу правильно",
    alternative: "Так теж можна. Тут тренуємо інший вислів.", missed: "Варто ще раз пригадати цей вислів.",
    revealed: "Відповідь переглянуто", skipped: "Пропущено",
  },
  en: {
    recalled: "Correct without a hint", assisted: "Correct with a hint", practised: "Correct on the retry",
    alternative: "That works too. This card practises a different expression.", missed: "Try recalling this expression again.",
    revealed: "Answer shown", skipped: "Skipped",
  },
};

type Run = { session: WordSession; answer: string; phase: "challenge" | "feedback" | "summary" };
type Model = { deck: WordDeck; store: PracticeStore; choosing: boolean; runs: Record<WordDeck, Run> };

function openDeck(progress: WordProgress, deck: WordDeck, now: number): Run {
  return { session: startWordSession(progress, wordCards, deck, now), answer: "", phase: "challenge" };
}

function initialise(owner: string | null, autoStart: boolean): Model {
  const { store, progress } = openPracticeWords(owner);
  const now = Date.now();
  const deck = autoStart ? suggestWordDeck(progress, now) : "general";
  const runs = {
    general: openDeck(progress, "general", now),
    "qa-interview": openDeck(progress, "qa-interview", now),
  };
  return { deck, store, choosing: !autoStart || !runs[deck].session.queue.length, runs };
}

function HowItWorks() {
  const uk = useLanguage().language === "uk";
  const steps = uk ? [
    ["Згадайте фразу", "Спершу спробуйте заповнити пропуск без підказки."],
    ["Звірте відповідь", "Прочитайте приклад і коротке пояснення."],
    ["Повторіть складне", "Складні фрази повернуться на повторення. Якщо попереду є ще дві картки, можна спробувати знову вже в цій сесії."],
  ] : [
    ["Recall the phrase", "Try filling in the gap before asking for a hint."],
    ["Check your answer", "Read the example and a short explanation."],
    ["Review tricky phrases", "Phrases you needed help with stay in your review queue. If at least two cards follow, you’ll also get one retry."],
  ];
  return (
    <div className="space-y-3">
      <h2 className="text-lg font-bold">{uk ? "Як це працює" : "How it works"}</h2>
      <ol className={panel}>
        {steps.map(([label, text], index) => (
          <li key={index} className="flex items-start gap-3">
            <span className={"grid size-10 shrink-0 place-items-center rounded-xl font-bold " +
              ["bg-info text-info-foreground", "bg-success text-success-foreground", "bg-accent text-accent-foreground"][index]}>
              {index + 1}
            </span>
            <div className="space-y-0.5"><strong>{label}</strong><p className="text-sm leading-relaxed text-muted-foreground">{text}</p></div>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Schedule({ timeZone, canReset, reset }: { timeZone: string; canReset: boolean; reset: () => void }) {
  const uk = useLanguage().language === "uk";
  const [confirm, setConfirm] = useState(false);
  return (
    <details className="text-sm leading-relaxed text-muted-foreground" onToggle={(event) => {
      if (!event.currentTarget.open) setConfirm(false);
    }}>
      <summary className={"min-h-11 cursor-pointer rounded-lg py-3 font-semibold " + focus}>
        {uk ? "Графік повторення та дані в браузері" : "Review schedule and browser data"}
      </summary>
      <p>{uk
        ? "Після самостійної відповіді з першої спроби інтервал зростає: 1, 3, 7, далі 14 днів. Після підказки, перегляду відповіді або невдалої спроби наступне повторення заплановано на завтра."
        : "Unaided first tries increase the interval: 1, 3, 7, then 14 days. After a hint, a reveal or a missed phrase, the next review is due tomorrow."}</p>
      <p className="mt-2">{uk
        ? "У цьому браузері зберігаються лише дані для повторення, не введені відповіді. Підказка також впливає на графік. Часовий пояс: "
        : "Only review data is saved in this browser, never your typed answers. Hints also affect your schedule. Time zone: "}{timeZone}.</p>
      {canReset && (confirm ? (
        <div className="mt-3 rounded-2xl bg-warning p-3 text-warning-foreground">
          <p>{uk ? "Очистити графік і прогрес обох наборів у цьому браузері? Відновити їх буде неможливо." : "Clear the schedule and progress for both decks in this browser? This can’t be undone."}</p>
          <div className="flex flex-wrap justify-between gap-2">
            <button className={quiet} type="button" onClick={() => setConfirm(false)}>{uk ? "Скасувати" : "Cancel"}</button>
            <button className={quiet} type="button" onClick={() => { setConfirm(false); reset(); }}>{uk ? "Так, очистити" : "Yes, clear progress"}</button>
          </div>
        </div>
      ) : (
        <button type="button" className={quiet} onClick={() => setConfirm(true)}>{uk ? "Очистити прогрес слів" : "Clear word progress"}</button>
      ))}
    </details>
  );
}

function Summary({ session, switchDeck, saved }: { session: WordSession; switchDeck: () => void; saved: boolean }) {
  const uk = useLanguage().language === "uk";
  const { correctOnFirstTry, completed } = wordSummary(session);
  // A due date is a calendar label, not a midnight in the device's current zone.
  const date = new Intl.DateTimeFormat(uk ? "uk-UA" : "en-GB", { dateStyle: "medium", timeZone: "UTC" });
  return (
    <section className={panel}>
      <span className="inline-flex w-fit items-center gap-2 rounded-full bg-success px-3 py-1.5 text-sm font-semibold text-success-foreground">
        <CheckCircle2Icon size={16} aria-hidden />{uk ? "Сесію завершено" : "Session complete"}
      </span>
      <h2 tabIndex={-1} className={promptTitle}>{uk ? "Без підказок з першої спроби: " : "Unaided on your first try: "}{correctOnFirstTry} / {completed}</h2>
      <ul className="grid gap-3">
        {session.attempts.filter(({ retry }) => !retry).map(({ card, outcome }) => {
          const unaided = outcome === "recalled";
          const due = saved ? wordDueDate(session.progress, card.id) : null;
          return (
            <li key={card.id} className="flex flex-wrap items-center justify-between gap-2">
              <div><strong lang="en">{card.answer}</strong>
                {due && <p className="text-xs text-muted-foreground">{uk ? "Повторити: " : "Review: "}<time dateTime={due}>{date.format(new Date(due + "T00:00:00Z"))}</time></p>}
              </div>
              <span className={"rounded-full px-2.5 py-1.5 text-xs font-bold " +
                (unaided ? "bg-success text-success-foreground" : "bg-warning text-warning-foreground")}>
                {unaided ? (uk ? "Самостійно" : "Unaided") : (uk ? "Ще повторити" : "Review again")}
              </span>
            </li>
          );
        })}
      </ul>
      <button type="button" className={primary} onClick={switchDeck}>
        {uk ? "Спробувати інший набір" : "Try the other deck"}<ArrowRightIcon size={18} aria-hidden />
      </button>
    </section>
  );
}

function Words({ owner, autoStart }: { owner: string | null; autoStart: boolean }) {
  const { language } = useLanguage();
  const uk = language === "uk";
  const [model, setModel] = useState(() => initialise(owner, autoStart));
  const [error, setError] = useState<"input" | "clock" | null>(null);
  const [busy, setBusy] = useState(false);
  const writing = useRef(false);
  const screen = useRef<HTMLDivElement>(null);
  const { deck, store, choosing, runs } = model;
  const other = deck === "general" ? "qa-interview" : "general";
  const run = runs[deck];
  const { session, phase, answer } = run;
  const { selected, progress } = session;
  const prompt = wordPrompt(session, language);
  const feedback = phase === "feedback" ? wordFeedback(session, language) : null;
  const attempt = feedback ? session.attempts.at(-1) : null;
  const summary = wordSummary(session);
  const disabled = busy || store.mode === "conflict";
  const heading = uk ? "Слова й фрази" : "Words and phrases";
  const step = choosing ? "decks" : phase + ":" + progress.revision;

  useEffect(() => {
    if (step === "decks") return;
    const target = screen.current?.querySelector<HTMLElement>(
      phase === "feedback" ? '[role="status"]' : session.hinted ? "input" : "h2"
    );
    target?.focus();
  }, [step, phase, session.hinted]);

  function replaceRun(next: Run) {
    setModel({ ...model, runs: { ...runs, [deck]: next } });
  }

  function choose(nextDeck: WordDeck, at: number) {
    setError(null);
    const nextRuns = phase === "summary" ? { ...runs, [deck]: openDeck(progress, deck, at) } : runs;
    setModel({ ...model, choosing: true, deck: nextDeck, runs: nextRuns });
  }

  function reload() {
    setModel({ ...initialise(owner, false), deck });
    setError(null);
  }

  async function reset() {
    if (writing.current || disabled || store.mode !== "local") return;
    writing.current = true;
    setBusy(true);
    const next = await writePracticeStore(store, null);
    if (next.mode === "local") reload();
    else setModel({ ...model, store: next });
    writing.current = false;
    setBusy(false);
  }

  async function submit(type: "answer" | "hint" | "reveal", at: number) {
    if (!prompt || phase !== "challenge" || writing.current || disabled) return;
    const action = type === "answer" ? { type, value: answer } as const : { type };
    const next = applyWordEvent(session, {
      ...action, owner: progress.owner, cardId: prompt.cardId, eventId: prompt.eventId, at,
    });
    if (next === session) {
      setError(at < session.lastAt ? "clock" : "input");
      return;
    }

    writing.current = true;
    setBusy(true);
    setError(null);
    const nextStore = await writePracticeStore(store, JSON.stringify(next.progress));
    if (nextStore.mode === "conflict") {
      setModel({ ...model, store: nextStore });
    } else {
      // The other deck keeps its own ephemeral retry queue and draft, but both
      // decks share a single owner revision. Never persist the queue or draft.
      const sibling = runs[other];
      setModel({
        ...model, store: nextStore, runs: {
          ...runs,
          [deck]: { session: next, phase: type === "hint" ? "challenge" : "feedback", answer },
          [other]: { ...sibling, session: { ...sibling.session, progress: next.progress } },
        },
      });
    }
    writing.current = false;
    setBusy(false);
  }

  const notice = <StorageNotice mode={store.mode} reload={reload} />;
  if (choosing) {
    const pending = session.hinted || session.attempts.length > 0 || answer !== "";
    const remaining = pending ? session.queue.length + (feedback ? 1 : 0) : undefined;
    return (
      <div className="flex min-w-0 flex-col gap-4 [overflow-wrap:anywhere]" data-native-i18n>
        <h1 className={title}>{heading}</h1>
        {notice}
        <div className="grid min-w-0 items-start gap-6 lg:grid-cols-2">
          <div className="grid min-w-0 gap-3">
            <div role="group" aria-label={uk ? "Набір" : "Deck"} className={segmented + " grid-cols-2"}>
              {(["general", "qa-interview"] as const).map((id) => (
                <button key={id} type="button" aria-pressed={deck === id} disabled={busy} className={segment} onClick={() => choose(id, Date.now())}>
                  {wordDeckNames[id][language]}
                </button>
              ))}
            </div>
            <PracticeHero deck={deck} due={selected.due} fresh={selected.new} remaining={remaining}
              onStart={() => { if (!disabled) setModel({ ...model, choosing: false }); }} />
            {store.mode === "local" && <Schedule timeZone={progress.timeZone} canReset={store.raw !== null && !busy} reset={() => void reset()} />}
          </div>
          <HowItWorks />
        </div>
      </div>
    );
  }

  const retry = attempt?.retry ?? prompt?.retry;
  const number = summary.completed + (feedback || retry ? 0 : 1);
  const cue = attempt?.card.cue[language] ?? prompt?.cue;
  const [before, after] = (attempt?.card.gap ?? prompt?.gap ?? "").split("___");
  const badge = retry ? (uk ? "Ще одна спроба" : "One more try")
    : number <= summary.due ? (uk ? "Повторення" : "Review") : (uk ? "Нова фраза" : "New phrase");
  return (
    <div className={narrow} ref={screen} data-native-i18n>
      <div>
        <button type="button" className={quiet} disabled={busy} onClick={() => choose(deck, Date.now())}>
          <ArrowLeftIcon size={16} aria-hidden />{heading}
        </button>
        <h1 className={title}>{wordDeckNames[deck][language]}</h1>
      </div>
      {notice}
      {phase === "summary" ? (
        <Summary session={session} switchDeck={() => choose(other, Date.now())} saved={store.mode === "local"} />
      ) : (
        <section className={panel} aria-busy={busy}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className={"rounded-full px-2.5 py-1.5 text-xs font-bold " +
              (retry || number <= summary.due ? "bg-info text-info-foreground" : "bg-success text-success-foreground")}>
              {badge}
            </span>
            <span className="text-sm text-muted-foreground">
              {retry ? (uk ? "Пройдено: " : "Completed: ") : (uk ? "Картка " : "Card ")}{number} / {summary.due + summary.new}
            </span>
          </div>
          <PracticeMeter position={number} total={summary.due + summary.new} />
          <h2 tabIndex={-1} className={promptTitle}>{cue}</h2>
          <p lang="en" className="rounded-2xl bg-muted p-3.5 text-xl leading-snug font-semibold tracking-tight">
            {before}{feedback ? <strong className="text-primary">{feedback.answer}</strong>
              : <span className="inline-block w-16 border-b-2 border-primary"><span className="sr-only">blank</span></span>}{after}
          </p>
          {feedback ? (
            <>
              <div role="status" tabIndex={-1} className={"scroll-mt-36 space-y-2 rounded-2xl p-3.5 text-sm leading-relaxed " +
                (feedback.outcome === "recalled" ? "bg-success text-success-foreground" : "bg-warning text-warning-foreground")}>
                <strong>{outcomes[language][feedback.outcome]}</strong>
                {answer.trim() && (feedback.outcome === "missed" || feedback.outcome === "alternative") &&
                  <p>{uk ? "Ваш варіант: " : "Your answer: "}<span lang="en">{answer}</span></p>}
                <p>{feedback.why}</p>
                <p lang="en" className="font-bold">{feedback.example}</p>
              </div>
              <button type="button" className={primary} onClick={() => replaceRun({
                ...run, phase: summary.finished ? "summary" : "challenge", answer: "",
              })}>
                {summary.finished ? (uk ? "Переглянути результат" : "View results") : (uk ? "Далі" : "Next")}
                <ArrowRightIcon size={18} aria-hidden />
              </button>
            </>
          ) : (
            <form autoComplete="off" className="grid min-w-0 gap-3.5" onSubmit={(event) => {
              event.preventDefault();
              void submit("answer", Date.now());
            }}>
              <label htmlFor="word-answer" className="text-sm font-bold">{uk ? "Впишіть пропущені слова" : "Fill in the gap"}</label>
              <input id="word-answer" lang="en" className={"min-h-12 min-w-0 scroll-mt-36 rounded-xl border border-muted-foreground bg-card px-3 text-base placeholder:text-muted-foreground " + focus}
                autoCapitalize="none" autoComplete="off" autoCorrect="off" spellCheck={false} maxLength={120}
                enterKeyHint="done" placeholder={uk ? "Відповідь англійською" : "Your answer in English"}
                aria-invalid={error === "input"} aria-describedby={error ? "word-error" : session.hinted ? "word-hint" : undefined}
                disabled={disabled} value={answer} onChange={(event) => { setError(null); replaceRun({ ...run, answer: event.target.value }); }} />
              {prompt?.hint && <p id="word-hint" role="status" className="rounded-xl bg-warning p-3 text-sm text-warning-foreground">
                {uk ? "Перші літери: " : "First letters: "}<strong lang="en">{prompt.hint}</strong>
              </p>}
              {error && <p id="word-error" role="alert" className="rounded-xl bg-warning p-3 text-sm text-warning-foreground">
                {error === "clock" ? (uk ? "Перевірте час на пристрої та оновіть сторінку." : "Check your device clock and reload the page.")
                  : (uk ? "Введіть слово або фразу." : "Enter a word or phrase.")}
              </p>}
              <button type="submit" className={primary} disabled={disabled || !answer.trim()}>{uk ? "Перевірити" : "Check"}</button>
              <div className="flex flex-wrap items-center justify-between gap-1">
                <button type="button" className={quiet} disabled={disabled || session.hinted} onClick={() => void submit("hint", Date.now())}>
                  <LightbulbIcon size={16} aria-hidden />{uk ? "Підказка" : "Hint"}
                </button>
                <button type="button" className={quiet} disabled={disabled} onClick={() => void submit("reveal", Date.now())}>
                  {uk ? "Показати відповідь" : "Reveal answer"}
                </button>
              </div>
            </form>
          )}
        </section>
      )}
      {store.mode === "local" && phase !== "summary" && <p className="text-xs leading-relaxed text-muted-foreground">
        {uk ? "Графік повторень зберігається лише в цьому браузері. Введені відповіді не зберігаються." : "Your review schedule is saved only in this browser. Typed answers aren’t saved."}
      </p>}
    </div>
  );
}

export function WordPractice({ autoStart = false, ...identity }: PracticeIdentity & { autoStart?: boolean }) {
  const owner = practiceOwner(identity);
  return usePracticeReady()
    ? <Words key={String(owner) + ":" + autoStart} owner={owner} autoStart={autoStart} />
    : <div className="min-h-48" aria-busy="true" />;
}
