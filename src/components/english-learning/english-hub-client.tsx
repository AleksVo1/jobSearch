"use client";

import Link from "next/link";
import {
  ArrowRightIcon,
  BarChart3Icon,
  BookOpenCheckIcon,
  CheckCircle2Icon,
  Clock3Icon,
  HeadphonesIcon,
  LanguagesIcon,
  LockKeyholeIcon,
  Mic2Icon,
  SparklesIcon,
  TargetIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useLanguage } from "@/components/providers/language-provider";
import { cn } from "@/lib/utils";

type EnglishHubTab = "dashboard" | "grammar" | "speaking";

const copy = {
  uk: {
    nav: { dashboard: "Огляд і рівень", grammar: "Grammar Lab", speaking: "Speaking Studio" },
    eyebrow: "English Practice Hub",
    title: "Англійська для співбесід і щоденної роботи",
    description: "Єдиний цикл навчання: коротке правило, активна практика, усна відповідь і робота над власними помилками.",
    stage: "Етап 1 · основа",
    dashboardTitle: "Почніть із персонального маршруту",
    dashboardDescription: "Діагностика й історія прогресу з'являться після підключення навчальних даних. Уже зараз можна переглянути структуру майбутньої програми.",
    levelLabel: "Поточний рівень",
    levelValue: "Ще не визначено",
    levelHint: "12-хвилинна діагностика буде наступним окремим кроком.",
    weeklyTitle: "План на тиждень",
    weeklyValue: "3 короткі сесії",
    weeklyHint: "Граматика → speaking → повторення помилок.",
    grammarTitle: "Active Grammar Lab",
    grammarDescription: "Практичні теми A2–C1 у контексті QA, IT та співбесід.",
    grammarAction: "Перейти до Grammar Lab",
    speakingTitle: "Speaking Studio",
    speakingDescription: "Асинхронні відповіді, робочі рольові сценарії та звіт після запису.",
    speakingAction: "Переглянути Speaking Studio",
    flowTitle: "Як працюватиме навчальний цикл",
    flow: [
      ["01", "Вивчити правило", "Коротка шпаргалка з прикладами з робочого контексту."],
      ["02", "Скласти власну фразу", "Gap-fill, трансформація та об'єднання речень."],
      ["03", "Використати вголос", "Цільова конструкція в усній відповіді на запитання."],
      ["04", "Закріпити помилку", "Точковий міні-тренажер на основі власної відповіді."],
    ],
    grammarHeading: "Каталог Grammar Lab",
    grammarSubheading: "На цьому кроці зафіксовано структуру модуля. Інтерактивні вправи та збереження прогресу будуть додані наступною ітерацією.",
    topics: [
      ["A2", "Основи робочої комунікації", "Present/Past Simple, порядок слів, базові модальні дієслова"],
      ["B1", "Опис досвіду та результатів", "Present Perfect, герундій/інфінітив, relative clauses"],
      ["B1+", "Пояснення рішень", "Conditionals, пасивний стан, зв'язки між ідеями"],
      ["B2", "Складні ситуації на роботі", "Mixed tenses, reported speech, advanced modals"],
      ["C1", "Точність і природність", "Emphasis, inversion, nuanced professional phrasing"],
    ],
    exerciseTitle: "Формати вправ",
    exercises: ["Smart Gap-Fill", "Sentence Combining", "Context Proofreader", "Voice Grammar Sprint"],
    speakingHeading: "Speaking Studio",
    speakingSubheading: "Каркас сценаріїв готовий до наступного етапу з MediaRecorder, STT та перевіреним контрактом оцінювання.",
    modes: [
      ["Job & Tech Interview", "5–7 запитань із повторним записом до відправлення."],
      ["Daily Work Role-Plays", "Короткі робочі сценарії з трьома мовними місіями."],
      ["Monologue & Retelling", "Структурні відповіді за STAR або PREP."],
    ],
    unavailable: "Запис аудіо ще не підключено",
    unavailableHint: "Це навмисне обмеження першого кроку: сторінка не імітує аналіз, доки немає STT та бекенд-оцінювання.",
  },
  en: {
    nav: { dashboard: "Dashboard & Level", grammar: "Grammar Lab", speaking: "Speaking Studio" },
    eyebrow: "English Practice Hub",
    title: "English for interviews and everyday work",
    description: "One learning loop: a concise rule, active practice, a spoken answer, and drills based on your own mistakes.",
    stage: "Stage 1 · foundation",
    dashboardTitle: "Start with a personal learning path",
    dashboardDescription: "Assessment and progress history will appear after learning data is connected. The full programme structure is available now.",
    levelLabel: "Current level",
    levelValue: "Not assessed yet",
    levelHint: "A 12-minute assessment will be delivered as a separate next step.",
    weeklyTitle: "Weekly plan",
    weeklyValue: "3 short sessions",
    weeklyHint: "Grammar → speaking → mistake review.",
    grammarTitle: "Active Grammar Lab",
    grammarDescription: "Practical A2–C1 topics for QA, IT, and interview contexts.",
    grammarAction: "Open Grammar Lab",
    speakingTitle: "Speaking Studio",
    speakingDescription: "Asynchronous answers, workplace role-plays, and a post-recording report.",
    speakingAction: "Explore Speaking Studio",
    flowTitle: "How the learning loop will work",
    flow: [
      ["01", "Learn the rule", "A compact reference card with workplace examples."],
      ["02", "Build your own sentence", "Gap-fill, transformation, and sentence combining."],
      ["03", "Use it while speaking", "A target structure in an interview-style response."],
      ["04", "Drill the mistake", "A focused mini-drill based on your own answer."],
    ],
    grammarHeading: "Grammar Lab catalogue",
    grammarSubheading: "This step establishes the module structure. Interactive exercises and persisted progress will be added in the next iteration.",
    topics: [
      ["A2", "Work communication basics", "Present/Past Simple, word order, basic modal verbs"],
      ["B1", "Describing experience and results", "Present Perfect, gerund/infinitive, relative clauses"],
      ["B1+", "Explaining decisions", "Conditionals, passive voice, linking ideas"],
      ["B2", "Complex workplace situations", "Mixed tenses, reported speech, advanced modals"],
      ["C1", "Precision and natural phrasing", "Emphasis, inversion, nuanced professional phrasing"],
    ],
    exerciseTitle: "Exercise formats",
    exercises: ["Smart Gap-Fill", "Sentence Combining", "Context Proofreader", "Voice Grammar Sprint"],
    speakingHeading: "Speaking Studio",
    speakingSubheading: "The scenario structure is ready for the next stage with MediaRecorder, STT, and a validated evaluation contract.",
    modes: [
      ["Job & Tech Interview", "5–7 questions with unlimited retries before submission."],
      ["Daily Work Role-Plays", "Short workplace scenarios with three speaking missions."],
      ["Monologue & Retelling", "Structured STAR or PREP responses."],
    ],
    unavailable: "Audio recording is not connected yet",
    unavailableHint: "This is an intentional first-step boundary: the page does not simulate analysis before STT and backend evaluation exist.",
  },
} as const;

export function EnglishHubClient({ initialTab }: { initialTab: EnglishHubTab }) {
  const { language } = useLanguage();
  const text = copy[language];

  const tabs: Array<{ id: EnglishHubTab; label: string; icon: typeof BarChart3Icon }> = [
    { id: "dashboard", label: text.nav.dashboard, icon: BarChart3Icon },
    { id: "grammar", label: text.nav.grammar, icon: BookOpenCheckIcon },
    { id: "speaking", label: text.nav.speaking, icon: Mic2Icon },
  ];

  return (
    <div className="flex flex-col gap-6" data-native-i18n>
      <section className="overflow-hidden rounded-[1.75rem] bg-[linear-gradient(135deg,#172554_0%,#4338ca_52%,#06b6d4_100%)] px-6 py-8 text-white shadow-xl shadow-indigo-950/10 sm:px-9 sm:py-10">
        <div className="max-w-4xl space-y-4">
          <div className="flex flex-wrap gap-2">
            <Badge className="rounded-full bg-white/15 text-white hover:bg-white/15"><LanguagesIcon className="mr-1 size-3.5" />{text.eyebrow}</Badge>
            <Badge className="rounded-full bg-cyan-300/20 text-cyan-50 hover:bg-cyan-300/20"><SparklesIcon className="mr-1 size-3.5" />{text.stage}</Badge>
          </div>
          <div>
            <h2 className="max-w-3xl text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">{text.title}</h2>
            <p className="mt-3 max-w-2xl text-base leading-7 text-white/80 sm:text-lg">{text.description}</p>
          </div>
        </div>
      </section>

      <nav className="grid gap-2 rounded-[1.4rem] border border-white/80 bg-white/80 p-2 shadow-sm sm:grid-cols-3" aria-label="English learning sections">
        {tabs.map((tab) => (
          <Link
            key={tab.id}
            href={`/english-learning?tab=${tab.id}`}
            aria-current={initialTab === tab.id ? "page" : undefined}
            className={cn(
              "flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold transition",
              initialTab === tab.id ? "bg-slate-950 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100 hover:text-slate-950"
            )}
          >
            <tab.icon className="size-4" />{tab.label}
          </Link>
        ))}
      </nav>

      {initialTab === "dashboard" ? <DashboardTab text={text} /> : null}
      {initialTab === "grammar" ? <GrammarTab text={text} /> : null}
      {initialTab === "speaking" ? <SpeakingTab text={text} /> : null}
    </div>
  );
}

function DashboardTab({ text }: { text: (typeof copy)["uk"] | (typeof copy)["en"] }) {
  return (
    <div className="grid gap-6">
      <section>
        <h3 className="text-2xl font-semibold tracking-tight text-slate-950">{text.dashboardTitle}</h3>
        <p className="mt-1 max-w-3xl text-slate-600">{text.dashboardDescription}</p>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardDescription>{text.levelLabel}</CardDescription><CardTitle className="text-2xl">{text.levelValue}</CardTitle></CardHeader>
          <CardContent className="flex items-start gap-2 text-sm leading-6 text-slate-600"><TargetIcon className="mt-1 size-4 shrink-0 text-indigo-600" />{text.levelHint}</CardContent>
        </Card>
        <Card>
          <CardHeader><CardDescription>{text.weeklyTitle}</CardDescription><CardTitle className="text-2xl">{text.weeklyValue}</CardTitle></CardHeader>
          <CardContent className="flex items-start gap-2 text-sm leading-6 text-slate-600"><Clock3Icon className="mt-1 size-4 shrink-0 text-cyan-600" />{text.weeklyHint}</CardContent>
        </Card>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <ModuleCard icon={BookOpenCheckIcon} title={text.grammarTitle} description={text.grammarDescription} action={text.grammarAction} href="/english-learning?tab=grammar" tone="indigo" />
        <ModuleCard icon={Mic2Icon} title={text.speakingTitle} description={text.speakingDescription} action={text.speakingAction} href="/english-learning?tab=speaking" tone="cyan" />
      </section>

      <section className="space-y-4">
        <h3 className="text-xl font-semibold text-slate-950">{text.flowTitle}</h3>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {text.flow.map(([step, title, description]) => (
            <Card key={step} size="sm">
              <CardContent className="p-5"><span className="text-xs font-semibold tracking-[0.18em] text-indigo-600">{step}</span><p className="mt-3 font-semibold text-slate-950">{title}</p><p className="mt-1 text-sm leading-6 text-slate-600">{description}</p></CardContent>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}

function GrammarTab({ text }: { text: (typeof copy)["uk"] | (typeof copy)["en"] }) {
  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_19rem]">
      <section className="space-y-4">
        <div><h3 className="text-2xl font-semibold text-slate-950">{text.grammarHeading}</h3><p className="mt-1 max-w-3xl text-slate-600">{text.grammarSubheading}</p></div>
        <div className="grid gap-3">
          {text.topics.map(([level, title, details]) => (
            <Card key={level} size="sm"><CardContent className="flex items-start gap-4 p-5"><Badge className="mt-0.5 min-w-12 justify-center rounded-full bg-indigo-100 text-indigo-800 hover:bg-indigo-100">{level}</Badge><div><p className="font-semibold text-slate-950">{title}</p><p className="mt-1 text-sm leading-6 text-slate-600">{details}</p></div></CardContent></Card>
          ))}
        </div>
      </section>
      <Card className="h-fit xl:sticky xl:top-24">
        <CardHeader><CardTitle>{text.exerciseTitle}</CardTitle></CardHeader>
        <CardContent className="grid gap-3">
          {text.exercises.map((exercise) => <div key={exercise} className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-sm font-medium text-slate-700"><CheckCircle2Icon className="size-4 text-emerald-600" />{exercise}</div>)}
        </CardContent>
      </Card>
    </div>
  );
}

function SpeakingTab({ text }: { text: (typeof copy)["uk"] | (typeof copy)["en"] }) {
  return (
    <div className="grid gap-6">
      <div><h3 className="text-2xl font-semibold text-slate-950">{text.speakingHeading}</h3><p className="mt-1 max-w-3xl text-slate-600">{text.speakingSubheading}</p></div>
      <section className="grid gap-4 lg:grid-cols-3">
        {text.modes.map(([title, description], index) => {
          const Icon = [Mic2Icon, HeadphonesIcon, TargetIcon][index];
          return <Card key={title}><CardHeader><div className="flex size-11 items-center justify-center rounded-2xl bg-cyan-100 text-cyan-800"><Icon className="size-5" /></div><CardTitle className="mt-3">{title}</CardTitle><CardDescription className="leading-6">{description}</CardDescription></CardHeader></Card>;
        })}
      </section>
      <Card className="border-amber-200 bg-amber-50/80">
        <CardContent className="flex items-start gap-3 p-5"><LockKeyholeIcon className="mt-0.5 size-5 shrink-0 text-amber-700" /><div><p className="font-semibold text-amber-950">{text.unavailable}</p><p className="mt-1 text-sm leading-6 text-amber-900/80">{text.unavailableHint}</p></div></CardContent>
      </Card>
    </div>
  );
}

function ModuleCard({ icon: Icon, title, description, action, href, tone }: { icon: typeof BookOpenCheckIcon; title: string; description: string; action: string; href: string; tone: "indigo" | "cyan" }) {
  return (
    <Card className={cn("border-none shadow-sm ring-1", tone === "indigo" ? "bg-indigo-50/70 ring-indigo-200" : "bg-cyan-50/70 ring-cyan-200")}>
      <CardHeader><div className={cn("flex size-11 items-center justify-center rounded-2xl", tone === "indigo" ? "bg-indigo-600 text-white" : "bg-cyan-600 text-white")}><Icon className="size-5" /></div><CardTitle className="mt-3 text-xl">{title}</CardTitle><CardDescription className="leading-6">{description}</CardDescription></CardHeader>
      <CardContent><Link href={href} className={buttonVariants({ variant: "outline" })}>{action}<ArrowRightIcon data-icon="inline-end" /></Link></CardContent>
    </Card>
  );
}
