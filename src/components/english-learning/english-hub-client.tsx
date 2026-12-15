"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import {
  ArrowLeftIcon, BookOpenIcon, ChartNoAxesColumnIncreasingIcon, ChevronRightIcon,
  MessageSquareTextIcon, MicIcon, SparklesIcon, TargetIcon, type LucideIcon,
} from "lucide-react";
import { useLanguage } from "@/components/providers/language-provider";
import type { GrammarCatalog, GrammarLevel } from "@/features/english-learning/grammar";
import { cn } from "@/lib/utils";

import { columns, EnglishWorkspace, headingClass, panel, type EnglishHubTab } from "./english-workspace";
import { useGrammarOverview } from "./grammar-progress";
import { PracticeHero } from "./practice-hero";
import { usePracticePlan } from "./use-practice-plan";

const loading = () => <div className="min-h-48 rounded-xl bg-muted motion-safe:animate-pulse" aria-hidden />;
const EnglishCoachPanel = dynamic(() => import("./english-coach-panel").then((module) => module.EnglishCoachPanel), { loading });
const LiveSpeaking = dynamic(() => import("./live-speaking").then((module) => module.LiveSpeaking), { loading });
const SpeakingStudio = dynamic(() => import("./speaking-studio").then((module) => module.SpeakingStudio), { loading });
const GrammarBrowser = dynamic(() => import("./grammar-browser").then((module) => module.GrammarBrowser), { loading });
const WordPractice = dynamic(() => import("./word-practice").then((module) => module.WordPractice), { loading });
const PlacementPractice = dynamic(() => import("./placement-practice").then((module) => module.PlacementPractice), { loading });

type PracticeOwner = { userId?: string; guestId?: string; practiceScope?: string };
type HubProps = PracticeOwner & {
  initialTab: EnglishHubTab;
  phraseDay?: number;
  autoStart?: boolean;
  liveSpeaking?: boolean;
  initialLevel?: GrammarLevel;
  catalog: GrammarCatalog;
};

export function EnglishHubClient({ initialTab, liveSpeaking = false, userId, guestId, practiceScope, catalog, initialLevel, autoStart, phraseDay = 0 }: HubProps) {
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
            : <SpeakingStudio />}
        </>
      )}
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

const phrases = [
  ["Let’s get back on track.", "Повернімося до теми. Так можна м’яко повернути розмову до головного питання.", "A gentle way to return to the main point when a discussion goes off topic."],
  ["Could you walk me through it?", "Поясніть, будь ласка, крок за кроком. Доречно, коли потрібно зрозуміти процес.", "Ask someone to explain a process step by step."],
  ["I’ll follow up tomorrow.", "Я повернуся до цього завтра. Так можна домовитися про наступний контакт.", "Use this when you plan to check in again the next day."],
  ["What’s blocking us?", "Що нам заважає? Запитайте про перешкоду, щоб знайти рішення разом.", "Ask what is getting in the way so the team can resolve it."],
  ["Let’s recap the next steps.", "Підсумуймо наступні кроки. Це зручна фраза наприкінці зустрічі.", "Use this to agree on what happens after a meeting."],
  ["Does that work for you?", "Вам це підходить? Так можна уточнити, чи зручний запропонований час.", "Check whether a proposed time or plan suits someone."],
  ["Thanks for the heads-up.", "Дякую, що попередили. Так можна подякувати за завчасне повідомлення.", "Thank someone for letting you know about something in advance."],
] as const;

function Dashboard({ userId, guestId, practiceScope, catalog, phraseDay, liveSpeaking }: PracticeOwner & { catalog: GrammarCatalog; phraseDay: number; liveSpeaking: boolean }) {
  const { language } = useLanguage();
  const uk = language === "uk";
  const plan = usePracticePlan(userId, guestId);
  const { lastTopic, counts } = useGrammarOverview(catalog, practiceScope);
  const goal = plan.ready && plan.goal ? (uk ? "Ціль: " : "Goal: ") + plan.goal : (uk ? "Обрати ціль" : "Set a goal");
  const completed = lastTopic && counts[lastTopic.id];
  const grammarStatus = lastTopic
    ? [uk ? "Граматика" : "Grammar", lastTopic.level, completed !== undefined && `${completed}/${lastTopic.total}`].filter(Boolean).join(" · ")
    : (uk ? "Теми для роботи та співбесід · A2–C1" : "Work and interview topics · A2–C1");
  const [phrase, meaning, use] = phrases[phraseDay];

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
          <section>
            <h2 className="mb-2.5 text-lg font-bold tracking-tight">{lastTopic ? (uk ? "Продовжити" : "Pick up where you left off") : (uk ? "Для початку" : "Get started")}</h2>
            <div className={cn(panel, "divide-y divide-border px-3 sm:px-4")}>
              <PracticeRow href={lastTopic ? `/english-learning/grammar/${lastTopic.id}` : "/english-learning?tab=grammar"} icon={BookOpenIcon}
                title={lastTopic?.title[language] ?? (uk ? "Граматика" : "Grammar")} meta={grammarStatus} />
              <PracticeRow href="/english-learning?tab=speaking" icon={MicIcon} tone="bg-success text-success-foreground"
                title={liveSpeaking ? (uk ? "Розмова з ШІ" : "Voice chat with AI") : (uk ? "Пробна співбесіда" : "Mock interview")}
                meta={liveSpeaking ? (uk ? "Короткі діалоги англійською" : "Short conversations in English") : (uk ? "Оберіть роль і запитання" : "Choose a role and a question")} />
            </div>
          </section>
        </div>
        <div className="grid min-w-0 grid-cols-1 gap-4">
          <section>
            <h2 className="mb-2.5 text-lg font-bold tracking-tight">{uk ? "Ще для практики" : "More practice"}</h2>
            <div className={cn(panel, "divide-y divide-border px-3 sm:px-4")}>
              {userId && <PracticeRow href="/english-learning?tab=coach" icon={MessageSquareTextIcon} tone="bg-info text-info-foreground"
                title={uk ? "Діалог із коучем" : "Coach chat"} meta={uk ? "Практика робочого листування" : "Practise writing at work"} />}
              <PracticeRow href="/english-learning?tab=placement" icon={ChartNoAxesColumnIncreasingIcon}
                title={uk ? "З чого почати?" : "Where should I start?"}
                meta={uk ? "Орієнтовна перевірка рівня за 12 запитаннями" : "Try a 12-question level check"} />
            </div>
          </section>
          <section className={cn(panel, "grid grid-cols-1 gap-3 p-4 sm:p-5")}>
            <p className="inline-flex items-center gap-1.5 justify-self-start rounded-full bg-success px-2.5 py-1.5 text-xs font-bold text-success-foreground">
              <SparklesIcon size={14} aria-hidden />{uk ? "Фраза дня" : "Phrase of the day"}
            </p>
            <h2 lang="en" className="text-xl font-bold tracking-tight">“{phrase}”</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">{uk ? meaning : use}</p>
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
