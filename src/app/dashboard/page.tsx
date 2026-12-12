import Link from "next/link";
import { ArrowRightIcon, ArrowUpRightIcon, BookOpenIcon, BriefcaseBusinessIcon, FileCheck2Icon, FileTextIcon, RefreshCwIcon, SparklesIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { listApplications } from "@/server/services/application-service";
import { getVacancyStats, listVacancySummaries } from "@/server/services/vacancy-query-service";
import { listCachedResumeMatchesForVacancies } from "@/server/services/resume-match-service";
import { getParserOverview } from "@/server/services/source-monitoring-service";
import { getActiveResumeBuilderSummary } from "@/server/services/resume-builder-service";
import { hasActiveResume } from "@/server/services/resume-service";
import { LearningProgress } from "@/components/dashboard/learning-progress";
import { safeExternalHref } from "@/lib/utils";

export const dynamic = "force-dynamic";
const DASHBOARD_DATA_TIMEOUT_MS = 4_000;

async function dashboardData<T>(name: string, load: () => Promise<T>, fallback: T): Promise<T> {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.resolve().then(load),
      new Promise<never>((_, reject) => {
        timeout = setTimeout(() => reject(new Error(`Timed out after ${DASHBOARD_DATA_TIMEOUT_MS}ms`)), DASHBOARD_DATA_TIMEOUT_MS);
      }),
    ]);
  } catch (error) {
    console.error(`Dashboard data unavailable: ${name}`, error);
    return fallback;
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}

export default async function DashboardPage() {
  const [stats, applications, parser, activeResume, builder, vacancies] = await Promise.all([
    dashboardData("vacancy stats", () => getVacancyStats(), { total: 0, relevant: 0, remote: 0, fresh24h: 0 }),
    dashboardData("applications", () => listApplications(), []),
    dashboardData("source status", () => getParserOverview(), { statuses: [], runs: [], errors: [], totalSources: 3, healthySources: 0 }),
    dashboardData("active resume status", () => hasActiveResume(), false),
    dashboardData("resume builder", () => getActiveResumeBuilderSummary(), null),
    dashboardData("vacancies", () => listVacancySummaries({ onlyRelevant: true, limit: 12 }), []),
  ]);
  const matches = await dashboardData("resume matches", () => listCachedResumeMatchesForVacancies(vacancies), new Map());
  const topJobs = vacancies.map((vacancy) => {
    const cardVacancy = { ...vacancy };
    delete cardVacancy.matchDescription;
    return { vacancy: cardVacancy, score: matches.get(vacancy.id)?.matchPercentage ?? 0 };
  })
    .sort((a, b) => b.score - a.score).slice(0, 3);
  const active = applications.filter((item) => ["no_response", "screening", "interview_scheduled", "test_task"].includes(item.responseStatus)).slice(0, 4);
  const activeCount = applications.filter((item) => ["screening", "interview_scheduled", "test_task"].includes(item.responseStatus)).length;
  const atsScore = builder?.atsScore ?? null;
  const lastSync = parser.runs[0]?.startedAt;
  const now = new Date();
  const ago = lastSync ? Math.max(1, Math.round((now.getTime() - lastSync.getTime()) / 60000)) : null;
  return <main className="mx-auto max-w-[1440px] space-y-5 pb-8">
    <header className="flex flex-col justify-between gap-4 border-b border-border/70 pb-5 xl:flex-row xl:items-center">
      <div><p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">Ваш пошук роботи</p><h1 className="mt-1 text-3xl font-semibold tracking-tight">Робочий простір</h1><p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground"><span className={parser.healthySources ? "size-2 rounded-full bg-emerald-500" : "size-2 rounded-full bg-amber-500"} />{ago ? `Синхронізовано ${ago} хв тому` : "Синхронізацію ще не запускали"}<span className="text-border">·</span>{parser.statuses.filter((s) => s.configured).map((s) => s.name).join(" · ") || "Немає активних джерел"}</p></div>
      <div className="grid grid-cols-2 gap-2 sm:flex"><Link href="/sources" className={buttonVariants({ variant: "outline" })}><RefreshCwIcon />Оновити джерела</Link><Link href="/resume-builder" className={buttonVariants({ variant: "outline" })}><FileTextIcon />Конструктор резюме</Link><Link href="/vacancies" className={buttonVariants({className:"col-span-2 sm:col-span-1"})}>Переглянути вакансії<ArrowRightIcon /></Link></div>
    </header>
    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {[
        {label:"Нові вакансії",value:stats.fresh24h,detail:`разом ${stats.relevant} релевантних`,icon:BriefcaseBusinessIcon,href:"/vacancies"},
        {label:"Відгуки",value:applications.length,detail:`${applications.filter((x)=>x.responseStatus!=="no_response").length} відповідей`,icon:ArrowUpRightIcon,href:"/applications"},
        {label:"Активні етапи",value:activeCount,detail:"скринінги, співбесіди й тестові",icon:SparklesIcon,href:"/applications"},
        {label:"ATS-оцінка резюме",value:atsScore == null ? "—" : `${atsScore}/100`,detail:activeResume ? "Активне резюме" : builder ? "Чернетка конструктора" : "Додайте резюме для оцінки",icon:FileCheck2Icon,href:"/resume"},
      ].map((kpi)=><Link href={kpi.href} key={kpi.label}><Card className="h-full rounded-xl shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"><CardContent className="p-5"><div className="flex items-center justify-between text-sm text-muted-foreground"><span>{kpi.label}</span><span className="flex size-9 items-center justify-center rounded-lg bg-primary/8 text-primary"><kpi.icon className="size-4"/></span></div><p className="mt-3 text-3xl font-semibold tracking-tight tabular-nums">{kpi.value}</p><p className="mt-2 text-xs text-muted-foreground">{kpi.detail}</p></CardContent></Card></Link>)}
    </section>
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-5">
        <Card className="overflow-hidden rounded-xl shadow-sm"><CardHeader className="flex-row items-center justify-between border-b bg-muted/20 px-5 py-4"><CardTitle className="text-lg">Топ релевантних вакансій</CardTitle><Link href="/vacancies" className="text-sm font-medium text-primary">Усі {stats.relevant} <ArrowRightIcon className="inline size-4"/></Link></CardHeader><CardContent className="divide-y px-5">{topJobs.length ? topJobs.map(({vacancy,score})=>{const externalHref = safeExternalHref(vacancy.vacancyUrl); return <article key={vacancy.id} className="flex items-center justify-between gap-4 py-5 first:pt-4 last:pb-4"><div className="min-w-0"><Link href={`/vacancies/${vacancy.id}`} className="text-base font-semibold hover:text-primary">{vacancy.title}</Link><p className="mt-1 truncate text-sm text-muted-foreground">{vacancy.companyName} · {vacancy.source}</p><div className="mt-3 flex flex-wrap gap-2">{score > 0 ? <Badge className="rounded-full bg-emerald-100 text-emerald-800 hover:bg-emerald-100">Match · {score}%</Badge> : <Badge variant="outline">Щойно додано</Badge>}{vacancy.salaryMin || vacancy.salaryMax ? <Badge variant="secondary">{vacancy.salaryCurrency} {vacancy.salaryMin ?? ""}{vacancy.salaryMax ? `–${vacancy.salaryMax}` : ""}</Badge>:null}<Badge variant="outline">{vacancy.workFormat==="remote"?"Віддалено":vacancy.workFormat==="hybrid"?"Гібрид":vacancy.workFormat==="office"?"Офіс":"Формат не вказаний"}</Badge></div></div>{externalHref ? <a aria-label="Відкрити вакансію" href={externalHref} target="_blank" rel="noopener noreferrer" className="shrink-0 rounded-lg px-3 py-2 text-sm font-semibold text-primary hover:bg-primary/5">Відкрити <ArrowUpRightIcon className="ml-1 inline size-4"/></a> : null}</article>;}):<p className="py-7 text-sm text-muted-foreground">Релевантних вакансій поки немає. Оновіть джерела.</p>}</CardContent></Card>
        <Card><CardHeader className="flex-row items-center justify-between"><CardTitle>Активні відгуки</CardTitle><Link href="/applications" className="text-sm font-medium text-primary">Усі відгуки →</Link></CardHeader><CardContent className="divide-y">{active.length?active.map((item)=><div key={item.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"><div className="min-w-0"><p className="truncate font-medium">{item.vacancy.companyName} · {item.vacancy.title}</p><p className="mt-1 text-xs text-muted-foreground">{new Date(item.applicationDate).toLocaleDateString("uk-UA")} · {item.responseStatus==="no_response"?"Очікує відповіді":item.responseStatus==="screening"?"Скринінг":item.responseStatus==="test_task"?"Тестове завдання":"Співбесіда"}</p></div><Link href={`/applications/${item.id}`} className="shrink-0 text-sm text-primary">Деталі →</Link></div>):<p className="py-4 text-sm text-muted-foreground">Активних відгуків поки немає.</p>}</CardContent></Card>
      </div>
      <aside className="space-y-5"><Card><CardHeader><CardTitle>Щоденна підготовка</CardTitle></CardHeader><CardContent><LearningProgress/><div className="divide-y"><Link className="flex items-center justify-between py-3 font-medium" href="/qa-knowledge-base">База знань QA <ArrowRightIcon className="size-4 text-muted-foreground"/></Link><Link className="flex items-center justify-between py-3 font-medium" href="/english-learning">English Coach <ArrowRightIcon className="size-4 text-muted-foreground"/></Link><Link className="flex items-center justify-between py-3 font-medium" href="/istqb">ISTQB CTFL 4.0 <ArrowRightIcon className="size-4 text-muted-foreground"/></Link></div></CardContent></Card>
      <Card><CardHeader><CardTitle>Швидкий доступ</CardTitle></CardHeader><CardContent className="grid grid-cols-3 gap-2"><Link href="/hr-agent" className="rounded-lg border p-3 text-center text-xs hover:bg-muted"><SparklesIcon className="mx-auto mb-2 size-5"/>HR Agent</Link><Link href="/resume" className="rounded-lg border p-3 text-center text-xs hover:bg-muted"><FileCheck2Icon className="mx-auto mb-2 size-5"/>ATS-перевірка</Link><Link href="/qa-leads" className="rounded-lg border p-3 text-center text-xs hover:bg-muted"><BookOpenIcon className="mx-auto mb-2 size-5"/>Пошук компаній</Link></CardContent></Card></aside>
    </div>
  </main>;
}
