"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import {
  ArrowRightIcon,
  BarChart3Icon,
  BookOpenCheckIcon,
  Clock3Icon,
  Mic2Icon,
  TargetIcon,
} from "lucide-react";

import { PageIntro, SectionHeader } from "@/components/common/page-intro";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useLanguage } from "@/components/providers/language-provider";
import { cn } from "@/lib/utils";

const ModuleLoading = () => <div className="min-h-48 animate-pulse rounded-xl bg-muted" aria-hidden="true" />;
const EnglishCoachPanel = dynamic(() => import("@/components/english-learning/english-coach-panel").then((module) => module.EnglishCoachPanel), { loading: ModuleLoading });
const GrammarLab = dynamic(() => import("@/components/english-learning/grammar-lab").then((module) => module.GrammarLab), { loading: ModuleLoading });
const SpeakingStudio = dynamic(() => import("@/components/english-learning/speaking-studio").then((module) => module.SpeakingStudio), { loading: ModuleLoading });

type EnglishHubTab = "dashboard" | "grammar" | "speaking";

const copy = {
  uk: {
    nav: { dashboard: "Огляд і рівень", grammar: "Grammar Lab", speaking: "Speaking Studio" },
    title: "Англійська для роботи в міжнародній команді",
    description: "Відпрацьовуйте граматику A2–C1, записуйте усні відповіді та закріплюйте помилки з персонального AI-звіту.",
    dashboardTitle: "Ваш план навчання",
    dashboardDescription: "Оберіть Grammar Lab для письмової практики або Speaking Studio для усних відповідей і персонального розбору.",
    levelLabel: "Поточний рівень",
    levelValue: "Рівень не визначено",
    levelHint: "Діагностичний тест поки недоступний. Практику можна почати з будь-якого рівня.",
    weeklyTitle: "Рекомендований цикл",
    weeklyValue: "Grammar + Speaking",
    weeklyHint: "Правило → власна фраза → усна відповідь → робота над помилкою.",
    grammarTitle: "Active Grammar Lab",
    grammarDescription: "Практичні теми A2–C1 у контексті QA, IT та співбесід.",
    grammarAction: "Перейти до Grammar Lab",
    speakingTitle: "Speaking Studio",
    speakingDescription: "Асинхронні відповіді, робочі рольові сценарії та звіт після запису.",
    speakingAction: "Переглянути Speaking Studio",
    flowTitle: "Навчальний цикл",
    flow: [
      ["01", "Вивчити правило", "Коротка шпаргалка з прикладами з робочого контексту."],
      ["02", "Скласти власну фразу", "Gap-fill, трансформація та об'єднання речень."],
      ["03", "Використати вголос", "Цільова конструкція в усній відповіді на запитання."],
      ["04", "Закріпити помилку", "Точковий міні-тренажер на основі власної відповіді."],
    ],
  },
  en: {
    nav: { dashboard: "Dashboard & Level", grammar: "Grammar Lab", speaking: "Speaking Studio" },
    title: "English for international work",
    description: "Practise A2–C1 grammar, record spoken answers, and drill mistakes from your personal AI report.",
    dashboardTitle: "Your learning plan",
    dashboardDescription: "Use Grammar Lab for written practice or Speaking Studio for spoken answers and personalised feedback.",
    levelLabel: "Current level",
    levelValue: "Level not assessed",
    levelHint: "The diagnostic test is not available yet. You can start practising at any level.",
    weeklyTitle: "Recommended cycle",
    weeklyValue: "Grammar + Speaking",
    weeklyHint: "Rule → own sentence → spoken answer → mistake drill.",
    grammarTitle: "Active Grammar Lab",
    grammarDescription: "Practical A2–C1 topics for QA, IT, and interview contexts.",
    grammarAction: "Open Grammar Lab",
    speakingTitle: "Speaking Studio",
    speakingDescription: "Asynchronous answers, workplace role-plays, and a post-recording report.",
    speakingAction: "Explore Speaking Studio",
    flowTitle: "Learning cycle",
    flow: [
      ["01", "Learn the rule", "A compact reference card with workplace examples."],
      ["02", "Build your own sentence", "Gap-fill, transformation, and sentence combining."],
      ["03", "Use it while speaking", "A target structure in an interview-style response."],
      ["04", "Drill the mistake", "A focused mini-drill based on your own answer."],
    ],
  },
} as const;

export function EnglishHubClient({ initialTab, userId }: { initialTab: EnglishHubTab; userId?: string }) {
  const { language } = useLanguage();
  const text = copy[language];

  const tabs: Array<{ id: EnglishHubTab; label: string; icon: typeof BarChart3Icon }> = [
    { id: "dashboard", label: text.nav.dashboard, icon: BarChart3Icon },
    { id: "grammar", label: text.nav.grammar, icon: BookOpenCheckIcon },
    { id: "speaking", label: text.nav.speaking, icon: Mic2Icon },
  ];

  return (
    <div className="flex flex-col gap-6" data-native-i18n>
      <PageIntro title={text.title} description={text.description} meta={<><Badge variant="outline">Grammar A2–C1</Badge><Badge variant="outline">Speaking + AI report</Badge><Badge variant="outline">English Coach v2</Badge></>} />

      <nav className="inline-flex w-fit flex-wrap gap-1 rounded-xl border border-border bg-card p-1" aria-label="English learning sections">
        {tabs.map((tab) => (
          <Link
            key={tab.id}
            href={`/english-learning?tab=${tab.id}`}
            aria-current={initialTab === tab.id ? "page" : undefined}
            className={cn(
              "flex min-h-10 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-[transform,background-color,color] duration-150 [transition-timing-function:var(--ease-out-ui)] active:scale-[0.98]",
              initialTab === tab.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            <tab.icon className="size-4" />{tab.label}
          </Link>
        ))}
      </nav>

      {initialTab === "dashboard" ? <DashboardTab text={text} userId={userId} /> : null}
      {initialTab === "grammar" ? <GrammarTab /> : null}
      {initialTab === "speaking" ? <SpeakingTab text={text} /> : null}
    </div>
  );
}

function DashboardTab({ text, userId }: { text: (typeof copy)["uk"] | (typeof copy)["en"]; userId?: string }) {
  return (
    <div className="grid max-w-5xl gap-6">
      {userId ? <EnglishCoachPanel key={userId} userId={userId} /> : null}

      <SectionHeader title={text.dashboardTitle} description={text.dashboardDescription} />

      <section className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardDescription>{text.levelLabel}</CardDescription><CardTitle className="text-2xl">{text.levelValue}</CardTitle></CardHeader>
          <CardContent className="flex items-start gap-2 text-sm leading-6 text-muted-foreground"><TargetIcon className="mt-1 size-4 shrink-0 text-primary" />{text.levelHint}</CardContent>
        </Card>
        <Card>
          <CardHeader><CardDescription>{text.weeklyTitle}</CardDescription><CardTitle className="text-2xl">{text.weeklyValue}</CardTitle></CardHeader>
          <CardContent className="flex items-start gap-2 text-sm leading-6 text-muted-foreground"><Clock3Icon className="mt-1 size-4 shrink-0 text-primary" />{text.weeklyHint}</CardContent>
        </Card>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <ModuleCard icon={BookOpenCheckIcon} title={text.grammarTitle} description={text.grammarDescription} action={text.grammarAction} href="/english-learning?tab=grammar" tone="indigo" />
        <ModuleCard icon={Mic2Icon} title={text.speakingTitle} description={text.speakingDescription} action={text.speakingAction} href="/english-learning?tab=speaking" tone="cyan" />
      </section>

      <section className="space-y-4">
        <SectionHeader title={text.flowTitle} />
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {text.flow.map(([step, title, description]) => (
            <Card key={step} size="sm">
              <CardContent className="p-4"><span className="font-mono text-xs text-primary">{step}</span><p className="mt-3 font-medium text-foreground">{title}</p><p className="mt-1 text-sm leading-6 text-muted-foreground">{description}</p></CardContent>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}

function GrammarTab() {
  return <GrammarLab />;
}

function SpeakingTab({ text }: { text: (typeof copy)["uk"] | (typeof copy)["en"] }) {
  void text;
  return <SpeakingStudio />;
}

function ModuleCard({ icon: Icon, title, description, action, href, tone }: { icon: typeof BookOpenCheckIcon; title: string; description: string; action: string; href: string; tone: "indigo" | "cyan" }) {
  void tone;
  return (
    <Card className="bg-card">
      <CardHeader><div className="flex size-10 items-center justify-center rounded-lg bg-accent text-accent-foreground"><Icon className="size-5" /></div><CardTitle className="mt-3 text-lg">{title}</CardTitle><CardDescription>{description}</CardDescription></CardHeader>
      <CardContent><Link href={href} className={buttonVariants({ variant: "outline" })}>{action}<ArrowRightIcon data-icon="inline-end" /></Link></CardContent>
    </Card>
  );
}
