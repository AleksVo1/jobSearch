"use client";

import { ArrowLeftIcon, ArrowRightIcon, CheckCircle2Icon, LightbulbIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { useLanguage } from "@/components/providers/language-provider";
import { practiceOwner, writePracticeStore, type PracticeIdentity, type PracticeStore } from "@/features/english-learning/practice-store";
import { availableDecks, openPracticeWords, suggestWordDeck, vocabularyIndex } from "@/features/english-learning/practice-words";
import { loadVocabulary, type VocabularySlot } from "@/features/english-learning/vocabulary";
import { wordCards, wordDeckNames, type WordDeck } from "@/features/english-learning/word-cards";
import { wordChoices } from "@/features/english-learning/word-choices";
import {
  applyWordEvent, planWordSession, startWordSession, wordDueDate, wordFeedback, wordPrompt, wordSummary,
  type WordProgress, type WordSession,
} from "@/features/english-learning/words";

import { ListenButton } from "./listen-button";
import { PracticeHero } from "./practice-hero";
import {
  focus, narrow, panel, PracticeMeter, primary, promptTitle, quiet, segment, segmented,
  StorageNotice, title, usePracticeReady,
} from "./practice-ui";

const outcomes = {
  uk: {
    recalled: "Правильно без підказки", assisted: "Правильно з підказкою", practised: "Цього разу правильно",
    alternative: "Так теж можна. Тут тренуємо інший вислів.", missed: "Не зовсім. Погляньте на правильний варіант.",
    revealed: "Відповідь переглянуто", skipped: "Пропущено",
  },
  en: {
    recalled: "Correct without a hint", assisted: "Correct with a hint", practised: "Correct on the retry",
    alternative: "That works too. This card practises a different expression.", missed: "Not quite. Check the correct answer.",
    revealed: "Answer shown", skipped: "Skipped",
  },
};

type Submission = { type: "answer"; value: string } | { type: "hint" | "reveal" };

type Run = {
  session: WordSession;
  answer: string;
  phase: "challenge" | "feedback" | "summary";
  pending?: VocabularySlot[];
  orderSeed?: string;
};
type Model = { deck: WordDeck; store: PracticeStore; choosing: boolean; runs: Record<WordDeck, Run> };

function openDeck(progress: WordProgress, deck: WordDeck, now: number): Run {
  const session = startWordSession(progress, wordCards, deck, now);
  if (deck !== "vocabulary") return { session, answer: "", phase: "challenge" };
  const { cards, selected } = planWordSession(progress, vocabularyIndex, deck, now);
  return {
    session: { ...session, selected }, pending: cards, orderSeed: ":" + progress.revision,
    answer: "", phase: "challenge",
  };
}

function initialise(owner: string | null, autoStart: boolean): Model {
  const { store, progress } = openPracticeWords(owner);
  const now = Date.now();
  const deck = autoStart ? suggestWordDeck(progress, now).deck : availableDecks[0];
  const runs = {
    vocabulary: openDeck(progress, "vocabulary", now),
    general: openDeck(progress, "general", now),
    "qa-interview": openDeck(progress, "qa-interview", now),
  };
  const current = runs[deck];
  return { deck, store, choosing: !autoStart || !(current.pending ?? current.session.queue).length, runs };
}

function VocabularyCredit() {
  const uk = useLanguage().language === "uk";
  return (
    <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
      <a className={"inline-flex min-h-11 items-center rounded underline " + focus}
        href="https://www.newgeneralservicelist.com/new-general-service-list" target="_blank" rel="noreferrer">
        {uk ? "Джерело добору слів: NGSL 1.2" : "Word selection: NGSL 1.2"}
      </a>
      <span lang="en">C. Browne, B. Culligan, J. Phillips</span>
      <a className={"inline-flex min-h-11 items-center rounded underline " + focus}
        href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">
        {uk ? "Адаптовано, CC BY-SA 4.0" : "Adapted, CC BY-SA 4.0"}
      </a>
    </div>
  );
}

function TranslationCue({ text }: { text: string }) {
  const match = text.match(/^(.*?)(«.+?»)(.*)$/u);
  return match ? <>{match[1]}<span lang="uk">{match[2]}</span>{match[3]}</> : text;
}

function HowItWorks({ vocabulary }: { vocabulary: boolean }) {
  const uk = useLanguage().language === "uk";
  const steps = uk ? [
    ["Заповніть пропуск", vocabulary ? "Прочитайте переклад та оберіть одне з чотирьох англійських слів."
      : "Оберіть фразу або введіть її самостійно. Спершу спробуйте без підказки."],
    ["Звірте відповідь", "Прочитайте приклад і коротке пояснення."],
    ["Повторіть складне", "Складні картки повернуться на повторення. Якщо попереду є ще дві картки, можна спробувати знову вже в цій сесії."],
  ] : [
    ["Fill the gap", vocabulary ? "Read the Ukrainian translation and choose one of four English words."
      : "Choose a phrase or type it yourself. Try without a hint first."],
    ["Check your answer", "Read the example and a short explanation."],
    ["Review tricky cards", "Cards you needed help with stay in your review queue. If at least two cards follow, you’ll also get one retry."],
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
        : "Unaided first tries increase the interval: 1, 3, 7, then 14 days. After a hint, a reveal or a missed answer, the next review is due tomorrow."}</p>
      <p className="mt-2">{uk
        ? "У цьому браузері зберігається лише графік повторень, а не відповіді. Підказка також впливає на графік. Часовий пояс: "
        : "Only review data is saved in this browser, never your answers. Hints also affect your schedule. Time zone: "}{timeZone}.</p>
      {canReset && (confirm ? (
        <div className="mt-3 rounded-2xl bg-warning p-3 text-warning-foreground">
          <p>{uk ? "Очистити графік і прогрес усіх наборів у цьому браузері? Відновити їх буде неможливо." : "Clear the schedule and progress for all decks in this browser? This can’t be undone."}</p>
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

function Summary({ session, switchDeck, saved, anotherRound }: {
  session: WordSession; switchDeck: () => void; saved: boolean; anotherRound?: () => void;
}) {
  const uk = useLanguage().language === "uk";
  const { correctOnFirstTry, completed } = wordSummary(session);
  // A due date is a calendar label, not a midnight in the device's current zone.
  const date = new Intl.DateTimeFormat(uk ? "uk-UA" : "en-GB", { dateStyle: "medium", timeZone: "UTC" });
  return (
    <section className={panel}>
      <span className="inline-flex w-fit items-center gap-2 rounded-full bg-success px-3 py-1.5 text-sm font-semibold text-success-foreground">
        <CheckCircle2Icon size={16} aria-hidden />{uk ? "Сесію завершено" : "Session complete"}
      </span>
      <h2 tabIndex={-1} className={promptTitle}>{uk ? "Правильно з першої спроби без підказки: " : "Correct first try without a hint: "}{correctOnFirstTry} / {completed}</h2>
      <ul className="grid gap-3">
        {session.attempts.filter(({ retry }) => !retry).map(({ card, outcome }) => {
          const unaided = outcome === "recalled";
          const due = saved ? wordDueDate(session.progress, card.id) : null;
          return (
            <li key={card.id} className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <div>
                  <strong lang="en">{card.answer}</strong>
                  {due && <p className="text-xs text-muted-foreground">{uk ? "Повторити: " : "Review: "}<time dateTime={due}>{date.format(new Date(due + "T00:00:00Z"))}</time></p>}
                </div>
                <ListenButton text={card.answer} compact />
              </div>
              <span className={"rounded-full px-2.5 py-1.5 text-xs font-bold " +
                (unaided ? "bg-success text-success-foreground" : "bg-warning text-warning-foreground")}>
                {unaided ? (uk ? "Правильно без підказки" : "Correct without a hint") : (uk ? "Ще повторити" : "Review again")}
              </span>
            </li>
          );
        })}
      </ul>
      {anotherRound && (
        <button type="button" className={primary} onClick={anotherRound}>
          {uk ? "Наступні слова" : "Next words"}<ArrowRightIcon size={18} aria-hidden />
        </button>
      )}
      <button type="button" className={anotherRound ? quiet : primary} onClick={switchDeck}>
        {uk ? "Спробувати інший набір" : "Try another deck"}<ArrowRightIcon size={18} aria-hidden />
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
  const [typing, setTyping] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const lastTyping = useRef(typing);
  const writing = useRef(false);
  const screen = useRef<HTMLDivElement>(null);
  const { deck, store, choosing, runs } = model;
  const other = deck === "general" ? "qa-interview" : "general";
  const run = runs[deck];
  const { session, phase, answer, pending } = run;
  const vocabulary = deck === "vocabulary";
  const { selected, progress } = session;
  const prompt = wordPrompt(session, language);
  const turn = session.queue[0];
  const choices = turn ? wordChoices(turn.card, turn.retry, run.orderSeed) : null;
  const showChoices = choices !== null && (vocabulary || !typing);
  const feedback = phase === "feedback" ? wordFeedback(session, language) : null;
  const attempt = feedback ? session.attempts.at(-1) : null;
  const summary = wordSummary(session);
  const disabled = busy || store.mode === "conflict";
  const heading = uk ? "Слова й фрази" : "Words and phrases";
  const step = choosing ? "decks" : pending ? "loading" : phase + ":" + progress.revision;

  useEffect(() => {
    if (choosing || !pending || loadFailed) return;
    let live = true;
    void loadVocabulary(pending).then(cards => {
      if (!live) return;
      setModel(current => {
        const previous = current.runs.vocabulary;
        if (current.choosing || current.deck !== "vocabulary" || previous.pending !== pending) return current;
        const loaded = startWordSession(previous.session.progress, cards, "vocabulary", previous.session.lastAt);
        return { ...current, runs: { ...current.runs, vocabulary: { ...previous, pending: undefined, session: loaded } } };
      });
    }).catch(() => { if (live) setLoadFailed(true); });
    return () => { live = false; };
  }, [choosing, pending, loadFailed]);

  useEffect(() => {
    const changedMode = lastTyping.current !== typing;
    lastTyping.current = typing;
    if (step === "decks") return;
    const target = screen.current?.querySelector<HTMLElement>(
      phase === "feedback" ? "#word-feedback"
        : phase === "challenge" && (session.hinted || changedMode)
          ? showChoices ? "[data-word-choice]" : "#word-answer"
          : "h2",
    );
    target?.focus();
  }, [step, phase, session.hinted, showChoices, typing]);

  function replaceRun(next: Run) {
    setModel({ ...model, runs: { ...runs, [deck]: next } });
  }

  function choose(nextDeck: WordDeck, at: number) {
    setError(null);
    setLoadFailed(false);
    const nextRuns = phase === "summary" ? { ...runs, [deck]: openDeck(progress, deck, at) } : runs;
    setModel({ ...model, choosing: true, deck: nextDeck, runs: nextRuns });
  }

  function nextVocabularyRound() {
    const next = openDeck(progress, "vocabulary", Date.now());
    setModel({ ...model, choosing: !next.pending?.length, runs: { ...runs, vocabulary: next } });
  }

  function reload() {
    setModel({ ...initialise(owner, false), deck });
    setLoadFailed(false);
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

  async function submit(action: Submission, at: number) {
    if (!prompt || phase !== "challenge" || writing.current || disabled) return;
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
      // All runs share one revision. Retry queues and drafts stay local to each deck.
      const nextRuns = { ...runs };
      for (const id of availableDecks) {
        const sibling = runs[id];
        nextRuns[id] = { ...sibling, session: { ...sibling.session, progress: next.progress } };
      }
      nextRuns[deck] = {
        ...run, session: next, phase: action.type === "hint" ? "challenge" : "feedback",
        answer: action.type === "answer" ? action.value : answer,
      };
      setModel({ ...model, store: nextStore, runs: nextRuns });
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
            <div role="group" aria-label={uk ? "Набір" : "Deck"} className={segmented + (vocabularyIndex.length ? " grid-cols-3" : " grid-cols-2")}>
              {availableDecks.map(id => (
                <button key={id} type="button" aria-pressed={deck === id} disabled={busy} className={segment} onClick={() => choose(id, Date.now())}>
                  {wordDeckNames[id][language]}
                </button>
              ))}
            </div>
            <PracticeHero deck={deck} due={selected.due} fresh={selected.new} remaining={remaining} disabled={disabled}
              onStart={() => { if (!disabled) setModel({ ...model, choosing: false }); }} />
            {vocabulary && (
              <p className="text-sm text-muted-foreground">
                {uk ? "Уже бачили: " : "Seen: "}
                {vocabularyIndex.filter(slot => Object.hasOwn(progress.cards, slot.id)).length}
                {" / "}{vocabularyIndex.length.toLocaleString(uk ? "uk-UA" : "en-US")}
              </p>
            )}
            {store.mode === "local" && <Schedule timeZone={progress.timeZone} canReset={store.raw !== null && !busy} reset={() => void reset()} />}
          </div>
          <HowItWorks vocabulary={vocabulary} />
        </div>
        {vocabulary && <VocabularyCredit />}
      </div>
    );
  }

  if (pending || (vocabulary && phase === "challenge" && !choices)) {
    const failed = loadFailed || !pending;
    return (
      <div className={narrow} data-native-i18n>
        <h1 className={title}>{wordDeckNames.vocabulary[language]}</h1>
        <p role={failed ? "alert" : "status"}>
          {failed ? (uk ? "Не вдалося завантажити слова. Прогрес не змінено." : "Couldn’t load the words. Your progress hasn’t changed.")
            : (uk ? "Завантажуємо слова…" : "Loading words…")}
        </p>
        {loadFailed && <button type="button" className={primary} onClick={() => setLoadFailed(false)}>
          {uk ? "Спробувати ще раз" : "Try again"}
        </button>}
        <button type="button" className={quiet} onClick={() => choose(deck, Date.now())}>
          <ArrowLeftIcon size={16} aria-hidden />{heading}
        </button>
      </div>
    );
  }

  const retry = attempt?.retry ?? prompt?.retry;
  const number = summary.completed + (feedback || retry ? 0 : 1);
  const cue = attempt?.card.cue[language] ?? prompt?.cue;
  const [before, after] = (attempt?.card.gap ?? prompt?.gap ?? "").split("___");
  const badge = retry ? (uk ? "Ще одна спроба" : "One more try")
    : number <= summary.due ? (uk ? "Повторення" : "Review") : vocabulary ? (uk ? "Нове слово" : "New word") : (uk ? "Нова фраза" : "New phrase");
  const help = <>
    {prompt?.hint && <p id="word-hint" role="status" className="rounded-xl bg-warning p-3 text-sm text-warning-foreground">
      {uk ? "Перші літери: " : "First letters: "}<strong lang="en">{prompt.hint}</strong>
    </p>}
    {error && <p id="word-error" role="alert" className="rounded-xl bg-warning p-3 text-sm text-warning-foreground">
      {error === "clock" ? (uk ? "Перевірте час на пристрої та оновіть сторінку." : "Check your device clock and reload the page.")
        : vocabulary ? (uk ? "Не вдалося записати відповідь. Перевірте збережені дані." : "Couldn’t record the answer. Check the saved data.")
        : (uk ? "Введіть слово або фразу." : "Enter a word or phrase.")}
    </p>}
  </>;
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
        <Summary session={session} switchDeck={() => choose(other, Date.now())} saved={store.mode === "local"}
          anotherRound={vocabulary && planWordSession(progress, vocabularyIndex, deck, session.lastAt).cards.length
            ? nextVocabularyRound : undefined} />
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
          <h2 tabIndex={-1} className={promptTitle}>{vocabulary ? <TranslationCue text={cue ?? ""} /> : cue}</h2>
          <p lang="en" className="rounded-2xl bg-muted p-3.5 text-xl leading-snug font-semibold tracking-tight">
            {before}{feedback ? <strong className="text-primary">{feedback.answer}</strong>
              : <span className="inline-block w-16 border-b-2 border-primary"><span className="sr-only">blank</span></span>}{after}
          </p>
          {feedback ? (
            <>
              <div id="word-feedback" role="status" tabIndex={-1} className={"scroll-mt-36 space-y-2 rounded-2xl p-3.5 text-sm leading-relaxed " +
                (feedback.outcome === "recalled" ? "bg-success text-success-foreground" : "bg-warning text-warning-foreground")}>
                <strong>{outcomes[language][feedback.outcome]}</strong>
                {answer.trim() && (feedback.outcome === "missed" || feedback.outcome === "alternative") &&
                  <p>{uk ? "Ваш варіант: " : "Your answer: "}<span lang="en">{answer}</span></p>}
                <p>{vocabulary ? <TranslationCue text={feedback.why} /> : feedback.why}</p>
                <p lang="en" className="font-bold">{feedback.example}</p>
                <div className="pt-1">
                  <ListenButton
                    text={feedback.example || feedback.answer}
                    showSlow
                    compact
                    label={uk ? "Прослухати приклад" : "Listen to example"}
                  />
                </div>
              </div>
              <button type="button" className={primary} onClick={() => replaceRun({
                ...run, phase: summary.finished ? "summary" : "challenge", answer: "",
              })}>
                {summary.finished ? (uk ? "Переглянути результат" : "View results") : (uk ? "Далі" : "Next")}
                <ArrowRightIcon size={18} aria-hidden />
              </button>
            </>
          ) : (
            <div className="grid min-w-0 gap-3.5">
              {showChoices ? (
                <>
                  <fieldset className="min-w-0" aria-describedby={prompt?.hint ? "word-hint" : undefined}>
                    <legend className="mb-2 text-sm font-bold">{uk ? "Оберіть, чим заповнити пропуск" : "Choose what fits the gap"}</legend>
                    <div className={"grid min-w-0 gap-2 " +
                      (vocabulary && choices.every(value => value.length <= 9) ? "grid-cols-2" : "sm:grid-cols-2")}>
                      {choices.map((value) => (
                        <button key={value} type="button" data-word-choice lang="en" disabled={disabled}
                          className={"min-h-12 min-w-0 scroll-mt-36 rounded-xl border border-border bg-card py-2 font-semibold text-card-foreground enabled:hover:border-primary enabled:hover:bg-accent enabled:hover:text-accent-foreground disabled:opacity-60 " +
                            (vocabulary ? "px-2 text-center text-sm sm:text-base " : "px-3 text-start ") + focus}
                          onClick={() => void submit({ type: "answer", value }, Date.now())}>{value}</button>
                      ))}
                    </div>
                  </fieldset>
                  {help}
                </>
              ) : (
                <form autoComplete="off" className="grid min-w-0 gap-3.5" onSubmit={(event) => {
                  event.preventDefault();
                  void submit({ type: "answer", value: answer }, Date.now());
                }}>
                  <label htmlFor="word-answer" className="text-sm font-bold">{uk ? "Впишіть пропущені слова" : "Fill in the gap"}</label>
                  <input id="word-answer" lang="en" className={"min-h-12 min-w-0 scroll-mt-36 rounded-xl border border-muted-foreground bg-card px-3 text-base placeholder:text-muted-foreground " + focus}
                    autoCapitalize="none" autoComplete="off" autoCorrect="off" spellCheck={false} maxLength={120}
                    enterKeyHint="done" placeholder={uk ? "Відповідь англійською" : "Your answer in English"}
                    aria-invalid={error === "input"} aria-describedby={error ? "word-error" : session.hinted ? "word-hint" : undefined}
                    disabled={disabled} value={answer} onChange={(event) => { setError(null); replaceRun({ ...run, answer: event.target.value }); }} />
                  {help}
                  <button type="submit" className={primary} disabled={disabled || !answer.trim()}>{uk ? "Перевірити" : "Check"}</button>
                </form>
              )}
              {choices && !vocabulary && (
                <button type="button" className={quiet + " justify-self-start"} disabled={disabled}
                  onClick={() => { setError(null); setTyping(!typing); }}>
                  {showChoices ? (uk ? "Ввести відповідь вручну" : "Type your answer") : (uk ? "Повернутися до варіантів" : "Back to choices")}
                </button>
              )}
              <div className="flex flex-wrap items-center justify-between gap-1">
                <button type="button" className={quiet} disabled={disabled || session.hinted} onClick={() => void submit({ type: "hint" }, Date.now())}>
                  <LightbulbIcon size={16} aria-hidden />{uk ? "Підказка" : "Hint"}
                </button>
                <button type="button" className={quiet} disabled={disabled} onClick={() => void submit({ type: "reveal" }, Date.now())}>
                  {uk ? "Показати відповідь" : "Reveal answer"}
                </button>
              </div>
            </div>
          )}
        </section>
      )}
      {store.mode === "local" && phase !== "summary" && <p className="text-xs leading-relaxed text-muted-foreground">
        {uk ? "Графік повторень зберігається лише в цьому браузері. Відповіді не зберігаються." : "Your review schedule is saved only in this browser. Answers aren’t saved."}
      </p>}
      {vocabulary && <VocabularyCredit />}
    </div>
  );
}

export function WordPractice({ autoStart = false, ...identity }: PracticeIdentity & { autoStart?: boolean }) {
  const owner = practiceOwner(identity);
  return usePracticeReady()
    ? <Words key={String(owner) + ":" + autoStart} owner={owner} autoStart={autoStart} />
    : <div className="min-h-48" aria-busy="true" />;
}
