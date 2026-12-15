"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowLeftIcon,
  BookOpenIcon,
  ChartNoAxesColumnIncreasingIcon,
  CheckCircle2Icon,
  ChevronRightIcon,
  CircleIcon,
  Clock3Icon,
  MessageSquareTextIcon,
  MicIcon,
  RefreshCwIcon,
  RepeatIcon,
  SparklesIcon,
  TargetIcon,
  type LucideIcon,
} from "lucide-react";
import { useLanguage } from "@/components/providers/language-provider";
import type { GrammarCatalog, GrammarLevel } from "@/features/english-learning/grammar";
import { cn } from "@/lib/utils";

import { columns, EnglishWorkspace, headingClass, panel, type EnglishHubTab } from "./english-workspace";
import { useGrammarOverview } from "./grammar-progress";
import { ListenButton } from "./listen-button";
import { PracticeHero } from "./practice-hero";
import { usePracticePlan } from "./use-practice-plan";

const loading = () => <div className="min-h-48 rounded-xl bg-muted motion-safe:animate-pulse" aria-hidden />;
const EnglishCoachPanel = dynamic(() => import("./english-coach-panel").then((module) => module.EnglishCoachPanel), { loading });
const LiveSpeaking = dynamic(() => import("./live-speaking").then((module) => module.LiveSpeaking), { loading });
const LiveSpeakingCoach = dynamic(() => import("./live-speaking-coach").then((module) => module.LiveSpeakingCoach), { loading });
const SpeakingStudio = dynamic(() => import("./speaking-studio").then((module) => module.SpeakingStudio), { loading });
const GrammarBrowser = dynamic(() => import("./grammar-browser").then((module) => module.GrammarBrowser), { loading });
const WordPractice = dynamic(() => import("./word-practice").then((module) => module.WordPractice), { loading });
const PlacementPractice = dynamic(() => import("./placement-practice").then((module) => module.PlacementPractice), { loading });
const MistakeBankPanel = dynamic(() => import("./mistake-bank-panel").then((module) => module.MistakeBankPanel), { loading });

type PracticeOwner = { userId?: string; guestId?: string; practiceScope?: string };
type HubProps = PracticeOwner & {
  initialTab: EnglishHubTab;
  phraseDay?: number;
  autoStart?: boolean;
  liveSpeaking?: boolean;
  initialSpeakingMode?: "live" | "studio";
  initialLevel?: GrammarLevel;
  catalog: GrammarCatalog;
};

export function EnglishHubClient({ initialTab, liveSpeaking = false, initialSpeakingMode = "live", userId, guestId, practiceScope, catalog, initialLevel, autoStart, phraseDay = 0 }: HubProps) {
  const uk = useLanguage().language === "uk";
  return (
    <EnglishWorkspace tab={initialTab} key={`${initialTab}:${autoStart}:${initialLevel}`}>
      {initialTab === "dashboard" && <Dashboard liveSpeaking={liveSpeaking} phraseDay={phraseDay} userId={userId} guestId={guestId} practiceScope={practiceScope} catalog={catalog} />}
      {initialTab === "words" && <WordPractice userId={userId} guestId={guestId} autoStart={autoStart} />}
      {initialTab === "grammar" && <GrammarBrowser catalog={catalog} practiceScope={practiceScope} initialLevel={initialLevel} />}
      {initialTab === "speaking" && (
        <>
          <h1 className="sr-only">{uk ? "Розмова" : "Speaking"}</h1>
          {liveSpeaking && userId && practiceScope
            ? <LiveSpeaking key={practiceScope} scope={practiceScope} />
            : <SpeakingTabHub initialMode={initialSpeakingMode} />}
        </>
      )}
      {initialTab === "mistakes" && <MistakeBankPanel signedIn={Boolean(userId)} />}
      {initialTab === "placement" && <PlacementPractice userId={userId} guestId={guestId} />}
      {initialTab === "coach" && userId && (
        <div className="grid min-w-0 grid-cols-1 gap-3">
          <Link href="/english-learning?tab=dashboard" className="inline-flex min-h-11 items-center gap-2 justify-self-start text-sm font-semibold text-muted-foreground hover:text-primary">
            <ArrowLeftIcon size={17} aria-hidden />{uk ? "Мій план" : "My plan"}
          </Link>
          <h1 className={headingClass}>{uk ? "Діалог із коучем" : "Coach chat"}</h1>
          <EnglishCoachPanel key={userId} userId={userId} />
        </div>
      )}
    </EnglishWorkspace>
  );
}

function SpeakingTabHub({ initialMode }: { initialMode: "live" | "studio" }) {
  const uk = useLanguage().language === "uk";
  const [mode, setMode] = useState<"live" | "studio">(initialMode);

  return (
    <div className="grid min-w-0 grid-cols-1 gap-4">
      <div
        role="tablist"
        aria-label={uk ? "Режим розмовної практики" : "Speaking practice mode"}
        className="grid grid-cols-2 gap-2 rounded-2xl border border-border bg-muted/60 p-1.5 sm:inline-grid sm:w-fit"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "live"}
          onClick={() => setMode("live")}
          className={cn(
            "min-h-10 rounded-xl px-4 py-2 text-xs font-bold transition-colors sm:text-sm",
            mode === "live"
              ? "bg-card text-primary shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          {uk ? "Живий діалог з AI-коучем" : "Live AI dialogue"}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "studio"}
          onClick={() => setMode("studio")}
          className={cn(
            "min-h-10 rounded-xl px-4 py-2 text-xs font-bold transition-colors sm:text-sm",
            mode === "studio"
              ? "bg-card text-primary shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          {uk ? "Запис відповіді (глибокий розбір)" : "Recorded answer review"}
        </button>
      </div>
      {mode === "live" ? <LiveSpeakingCoach /> : <SpeakingStudio />}
    </div>
  );
}

const phrases = [
  ["Let’s get back on track.", "Повернімося до теми. Так можна м’яко повернути розмову до головного питання.", "A gentle way to return to the main point when a discussion goes off topic."],
  ["Could you walk me through it?", "Поясніть, будь ласка, крок за кроком. Доречно, коли потрібно зрозуміти процес.", "Ask someone to explain a process step by step."],
  ["I’ll follow up tomorrow.", "Я повернуся до цього завтра. Так можна домовитися про наступний контакт.", "Use this when you plan to check in again the next day."],
  ["What’s blocking us?", "Що нам заважає? Запитайте про перешкоду, щоб знайти рішення разом.", "Ask what is getting in the way so the team can resolve it."],
  ["Let’s recap the next steps.", "Підсумуймо наступні кроки. Це зручна фраза наприкінці зустрічі.", "Use this to agree on what happens after a meeting."],
  ["Does that work for you?", "Вам це підходить? Так можна уточнити, чи зручний запропонований час.", "Check whether a proposed time or plan suits someone."],
  ["Thanks for the heads-up.", "Дякую, що попередили. Так можна подякувати за завчасне повідомлення.", "Thank someone for letting you know about something in advance."],
  ["Just to make sure we’re aligned…", "Щоб переконатися, що ми на одній хвилі… Ідеально перед фіксацією вимог.", "Confirm shared understanding before committing to scope or deadlines."],
  ["Here’s the trade-off as I see it.", "Ось компроміс, як я його бачу. Звучить зріло на технічних рев’ю та співбесідах.", "Introduce pros and cons neutrally during architecture or product discussions."],
  ["Could we push this to the next sprint?", "Чи можемо перенести це на наступний спринт? Ввічливий спосіб зменшити scope.", "Negotiate scope diplomatically when priorities collide."],
  ["I’ll look into it and get back to you.", "Я розберуся в цьому й повернуся з відповіддю. Краще, ніж гадати на дзвінку.", "Buy time to investigate accurately instead of guessing on a call."],
  ["What’s the highest-impact thing to tackle first?", "Що дасть найбільший ефект, якщо взяти це першим? Показує продуктове мислення.", "Focus a busy team on value rather than urgent noise."],
  ["To give you a quick status update…", "Коротко по статусу… Чіткий старт для дейлі або повідомлення в Slack.", "Open a standup or async update cleanly without rambling."],
  ["Let’s take this offline.", "Обговорімо це окремо після дзвінка. Економить час усієї команди.", "Move a detailed side discussion out of a group meeting."],
  ["I want to flag a potential risk early.", "Хочу завчасно підсвітити потенційний ризик. Цінується менеджерами в міжнародних командах.", "Raise a delivery or quality risk proactively before it becomes urgent."],
  ["Could you clarify the acceptance criteria?", "Уточніть, будь ласка, критерії прийняття. Прибирає двозначність до старту задачі.", "Ask for clear definition of done before starting implementation or testing."],
  ["Based on the scope of this role…", "З огляду на масштаб цієї ролі… Сильний початок для розмови про компенсацію.", "Frame salary expectations around business impact rather than personal needs."],
  ["We’re on track for Friday’s release.", "Ми йдемо за графіком до п’ятничного релізу. Короткий і впевнений статус.", "Reassure stakeholders clearly when delivery is healthy."],
  ["That’s a fair point — let’s test that assumption.", "Слушне зауваження — перевірмо це припущення. Дипломатична реакція на критику.", "Respond constructively when a colleague challenges your proposal."],
  ["Let’s narrow down the root cause first.", "Спершу звузьмо пошук першопричини. Точна фраза для інцидентів і багів.", "Guide debugging toward evidence instead of quick guesswork."],
  ["I’d love to hear your expectations for the first 90 days.", "Хотів(-ла) б почути ваші очікування на перші 90 днів. Сильне питання до наймаючого менеджера.", "A strong closing question to ask a hiring manager in an interview."],
] as const;

type RoutineStepId = "words" | "mistakes" | "speaking" | "grammar_coach";
const ROUTINE_STORAGE_PREFIX = "jobsearch.english-routine.v1";

function todayUtcKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function readRoutineState(storageKey: string): Record<RoutineStepId, boolean> {
  const empty: Record<RoutineStepId, boolean> = {
    words: false,
    mistakes: false,
    speaking: false,
    grammar_coach: false,
  };
  if (typeof window === "undefined") return empty;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<Record<RoutineStepId, boolean>>;
    return {
      words: Boolean(parsed.words),
      mistakes: Boolean(parsed.mistakes),
      speaking: Boolean(parsed.speaking),
      grammar_coach: Boolean(parsed.grammar_coach),
    };
  } catch {
    return empty;
  }
}

function Dashboard({ userId, guestId, practiceScope, catalog, phraseDay, liveSpeaking }: PracticeOwner & { catalog: GrammarCatalog; phraseDay: number; liveSpeaking: boolean }) {
  const { language } = useLanguage();
  const uk = language === "uk";
  const plan = usePracticePlan(userId, guestId);
  const { lastTopic, counts } = useGrammarOverview(catalog, practiceScope);
  const [activeMistakes, setActiveMistakes] = useState<number | null>(null);
  const [phraseOffset, setPhraseOffset] = useState(0);

  const routineKey = `${ROUTINE_STORAGE_PREFIX}:${practiceScope ?? guestId ?? userId ?? "guest"}:${todayUtcKey()}`;
  const [routine, setRoutine] = useState<Record<RoutineStepId, boolean>>({
    words: false,
    mistakes: false,
    speaking: false,
    grammar_coach: false,
  });

  useEffect(() => {
    setRoutine(readRoutineState(routineKey));
  }, [routineKey]);

  useEffect(() => {
    let active = true;
    void fetch("/api/english-learning/mistakes?status=active&limit=1", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { counts?: { active?: number } } | null) => {
        if (active && typeof data?.counts?.active === "number") {
          setActiveMistakes(data.counts.active);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  function toggleRoutineStep(stepId: RoutineStepId) {
    setRoutine((current) => {
      const next = { ...current, [stepId]: !current[stepId] };
      try {
        window.localStorage.setItem(routineKey, JSON.stringify(next));
      } catch {
        // Ignore storage restrictions.
      }
      return next;
    });
  }

  const goal = plan.ready && plan.goal ? (uk ? "Ціль: " : "Goal: ") + plan.goal : (uk ? "Обрати ціль" : "Set a goal");
  const completed = lastTopic && counts[lastTopic.id];
  const grammarStatus = lastTopic
    ? [uk ? "Граматика" : "Grammar", lastTopic.level, completed !== undefined && `${completed}/${lastTopic.total}`].filter(Boolean).join(" · ")
    : (uk ? "Теми для роботи та співбесід · A2–C1" : "Work and interview topics · A2–C1");

  const phraseIndex = ((phraseDay % phrases.length) + phrases.length + phraseOffset) % phrases.length;
  const [phrase, meaning, use] = phrases[phraseIndex];

  const routineSteps: Array<{
    id: RoutineStepId;
    minutes: string;
    title: string;
    href: string;
  }> = [
    {
      id: "words",
      minutes: uk ? "3 хв" : "3 min",
      title: uk ? "Повторити 5 слів (SRS)" : "Review 5 words (SRS)",
      href: "/english-learning?tab=words&practice=1",
    },
    {
      id: "mistakes",
      minutes: uk ? "3 хв" : "3 min",
      title:
        activeMistakes && activeMistakes > 0
          ? uk
            ? `Виправити помилки (${activeMistakes} активних)`
            : `Fix active mistakes (${activeMistakes} due)`
          : uk
            ? "Переглянути Банк помилок"
            : "Check Mistake Bank",
      href: "/english-learning?tab=mistakes",
    },
    {
      id: "speaking",
      minutes: uk ? "5 хв" : "5 min",
      title: uk ? "1 відповідь у Speaking (голос або текст) + shadowing" : "1 Speaking answer (voice or text) + shadowing",
      href: "/english-learning?tab=speaking",
    },
    {
      id: "grammar_coach",
      minutes: uk ? "4 хв" : "4 min",
      title: userId
        ? uk
          ? "Короткий діалог із Коучем або 1 тема граматики"
          : "Quick Coach roleplay or 1 grammar topic"
        : uk
          ? "Пройти 1 тему граматики"
          : "Complete 1 grammar topic",
      href: userId ? "/english-learning?tab=coach" : "/english-learning?tab=grammar",
    },
  ];
  const routineDoneCount = routineSteps.filter((step) => routine[step.id]).length;

  const mistakesMeta =
    activeMistakes === null
      ? uk
        ? "Усі ваші виправлення з Граматики, Speaking і Коуча"
        : "All corrections from Grammar, Speaking, and Coach"
      : activeMistakes > 0
        ? uk
          ? `На повторення: ${activeMistakes} · активне пригадування й shadowing`
          : `${activeMistakes} active to drill · active recall & shadowing`
        : uk
          ? "Активних помилок немає — чудова робота!"
          : "Zero active mistakes — great momentum!";

  return (
    <div className="grid min-w-0 grid-cols-1 gap-3 sm:gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className={headingClass}>{uk ? "Мій план" : "My plan"}</h1>
        <Link href="/english-learning?tab=placement" className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-[13px] font-bold text-primary hover:bg-accent">
          <TargetIcon size={17} aria-hidden />{goal}
        </Link>
      </div>
      <div className={columns}>
        <div className="grid min-w-0 grid-cols-1 gap-4">
          <PracticeHero due={plan.ready ? plan.due : null} fresh={plan.ready ? plan.fresh : null} deck={plan.deck} />
          <section className={cn(panel, "grid gap-3 p-4 sm:p-5")}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="grid size-8 place-items-center rounded-lg bg-accent text-primary">
                  <Clock3Icon size={17} aria-hidden />
                </span>
                <div>
                  <h2 className="text-base font-bold tracking-tight">
                    {uk ? "15-хвилинний план на сьогодні" : "Today’s 15-minute routine"}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {uk
                      ? "Короткі щоденні блоки дають кращий прогрес, ніж рідкісні марафони."
                      : "Short daily blocks beat rare long sessions."}
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-bold tabular-nums text-foreground">
                {routineDoneCount} / {routineSteps.length}
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-[width] duration-200"
                style={{ width: `${Math.round((routineDoneCount / routineSteps.length) * 100)}%` }}
              />
            </div>
            <ul className="divide-y divide-border">
              {routineSteps.map((step) => {
                const done = routine[step.id];
                return (
                  <li key={step.id} className="flex items-center gap-2.5 py-2.5 first:pt-1 last:pb-0">
                    <button
                      type="button"
                      onClick={() => toggleRoutineStep(step.id)}
                      aria-pressed={done}
                      aria-label={done ? (uk ? "Зняти позначку" : "Uncheck step") : (uk ? "Позначити виконаним" : "Mark step done")}
                      className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      {done ? (
                        <CheckCircle2Icon className="size-5 text-emerald-600 dark:text-emerald-400" aria-hidden />
                      ) : (
                        <CircleIcon className="size-5" aria-hidden />
                      )}
                    </button>
                    <Link
                      href={step.href}
                      className={cn(
                        "min-w-0 flex-1 text-sm font-medium leading-snug hover:text-primary",
                        done && "text-muted-foreground line-through"
                      )}
                    >
                      {step.title}
                    </Link>
                    <span className="shrink-0 rounded-md bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                      {step.minutes}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
          <section>
            <h2 className="mb-2.5 text-lg font-bold tracking-tight">{lastTopic ? (uk ? "Продовжити" : "Pick up where you left off") : (uk ? "Для початку" : "Get started")}</h2>
            <div className={cn(panel, "divide-y divide-border px-3 sm:px-4")}>
              <PracticeRow href={lastTopic ? `/english-learning/grammar/${lastTopic.id}` : "/english-learning?tab=grammar"} icon={BookOpenIcon}
                title={lastTopic?.title[language] ?? (uk ? "Граматика" : "Grammar")} meta={grammarStatus} />
              <PracticeRow href="/english-learning?tab=speaking" icon={MicIcon} tone="bg-success text-success-foreground"
                title={liveSpeaking ? (uk ? "Розмова з ШІ" : "Voice chat with AI") : (uk ? "Живий спікінг з AI-коучем" : "Live Speaking AI Coach")}
                meta={liveSpeaking ? (uk ? "Короткі діалоги англійською" : "Short conversations in English") : (uk ? "Голосовий діалог + миттєві виправлення помилок" : "Real-time voice chat + instant mistake correction")} />
            </div>
          </section>
        </div>
        <div className="grid min-w-0 grid-cols-1 gap-4">
          <section>
            <h2 className="mb-2.5 text-lg font-bold tracking-tight">{uk ? "Ще для практики" : "More practice"}</h2>
            <div className={cn(panel, "divide-y divide-border px-3 sm:px-4")}>
              <PracticeRow
                href="/english-learning?tab=mistakes"
                icon={RepeatIcon}
                tone="bg-warning text-warning-foreground"
                title={uk ? "Банк помилок" : "Mistake bank"}
                meta={mistakesMeta}
              />
              {userId && <PracticeRow href="/english-learning?tab=coach" icon={MessageSquareTextIcon} tone="bg-info text-info-foreground"
                title={uk ? "Діалог із коучем" : "Coach chat"} meta={uk ? "Рольові IT-сценарії, Slack, офери й виправлення" : "IT roleplays, Slack updates, offers & feedback"} />}
              <PracticeRow href="/english-learning?tab=placement" icon={ChartNoAxesColumnIncreasingIcon}
                title={uk ? "З чого почати?" : "Where should I start?"}
                meta={uk ? "Орієнтовна перевірка рівня за 12 запитаннями" : "Try a 12-question level check"} />
            </div>
          </section>
          <section className={cn(panel, "grid grid-cols-1 gap-3 p-4 sm:p-5")}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="inline-flex items-center gap-1.5 rounded-full bg-success px-2.5 py-1.5 text-xs font-bold text-success-foreground">
                <SparklesIcon size={14} aria-hidden />{uk ? "Фраза дня · IT" : "Phrase of the day · IT"}
              </p>
              <button
                type="button"
                onClick={() => setPhraseOffset((value) => (value + 1) % phrases.length)}
                className="inline-flex min-h-8 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
              >
                <RefreshCwIcon size={13} aria-hidden />
                {uk ? "Інша фраза" : "Next phrase"}
              </button>
            </div>
            <h2 lang="en" className="text-xl font-bold tracking-tight">“{phrase}”</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">{uk ? meaning : use}</p>
            <div className="pt-0.5">
              <ListenButton text={phrase} showSlow compact />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function PracticeRow({ href, title, icon: Icon, meta, tone = "bg-accent text-primary" }: {
  href: string; title: string; meta: string; icon: LucideIcon; tone?: string;
}) {
  return (
    <Link href={href} className="group flex min-h-16 min-w-0 items-center gap-2.5 py-4 sm:gap-3">
      <span className={cn("grid size-10 shrink-0 place-items-center rounded-[13px]", tone)}><Icon size={21} aria-hidden /></span>
      <span className="grid min-w-0 flex-1 gap-1">
        <strong className="text-[15px] leading-snug tracking-tight group-hover:text-primary">{title}</strong>
        <span className="text-[13px] leading-snug text-muted-foreground">{meta}</span>
      </span>
      <ChevronRightIcon aria-hidden size={17} className="shrink-0 text-muted-foreground" />
    </Link>
  );
}
