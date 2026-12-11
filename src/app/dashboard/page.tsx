import Link from "next/link";
import { ArrowRightIcon, ArrowUpRightIcon, BookOpenIcon, BriefcaseBusinessIcon, FileCheck2Icon, FileTextIcon, RefreshCwIcon, SparklesIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { listApplications } from "@/server/services/application-service";
import { getVacancyStats, listVacancies } from "@/server/services/vacancy-query-service";
import { listCachedResumeMatchesForVacancies } from "@/server/services/resume-match-service";
import { getParserOverview } from "@/server/services/source-monitoring-service";
import { getActiveResume } from "@/server/services/resume-service";
import { getActiveResumeBuilderDocument } from "@/server/services/resume-builder-service";
import { LearningProgress } from "@/components/dashboard/learning-progress";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const [stats, applications, parser, resume, builder, vacancies] = await Promise.all([
    getVacancyStats(), listApplications(), getParserOverview(), getActiveResume(), getActiveResumeBuilderDocument(),
    listVacancies({ onlyRelevant: true, limit: 12 }),
  ]);
  const matches = await listCachedResumeMatchesForVacancies(vacancies);
  const topJobs = vacancies.map((vacancy) => ({ vacancy, score: matches.get(vacancy.id)?.matchPercentage ?? 0 }))
    .sort((a, b) => b.score - a.score).slice(0, 3);
  const active = applications.filter((item) => ["no_response", "screening", "interview_scheduled", "test_task"].includes(item.responseStatus)).slice(0, 4);
  const activeCount = applications.filter((item) => ["screening", "interview_scheduled", "test_task"].includes(item.responseStatus)).length;
  const atsScore = builder?.document.atsScore ?? null;
  const lastSync = parser.runs[0]?.startedAt;
  const now = new Date();
  const ago = lastSync ? Math.max(1, Math.round((now.getTime() - lastSync.getTime()) / 60000)) : null;
  return <main className="mx-auto max-w-7xl space-y-6 pb-8">
    <header className="flex flex-col justify-between gap-4 xl:flex-row xl:items-center">
      <div><h1 className="text-3xl font-semibold tracking-tight">Робочий простір</h1><p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground"><span className={parser.healthySources ? "size-2 rounded-full bg-emerald-500" : "size-2 rounded-full bg-amber-500"} />{ago ? `Синхронізовано ${ago} хв тому` : "Синхронізацію ще не запускали"} · {parser.statuses.filter((s) => s.configured).map((s) => s.name).join(", ") || "Немає активних джерел"}</p></div>
      <div className="flex flex-wrap gap-2"><Link href="/sources" className={buttonVariants({ variant: "outline" })}><RefreshCwIcon />Оновити джерела</Link><Link href="/resume-builder" className={buttonVariants({ variant: "outline" })}><FileTextIcon />Конструктор резюме</Link><Link href="/vacancies" className={buttonVariants()} >Переглянути вакансії<ArrowRightIcon /></Link></div>
    </header>
    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {[
        {label:"Нові вакансії",value:stats.fresh24h,detail:`разом ${stats.relevant} релевантних`,icon:BriefcaseBusinessIcon,href:"/vacancies"},
        {label:"Відгуки",value:applications.length,detail:`${applications.filter((x)=>x.responseStatus!=="no_response").length} відповідей`,icon:ArrowUpRightIcon,href:"/applications"},
        {label:"Активні етапи",value:activeCount,detail:"скринінги, співбесіди й тестові",icon:SparklesIcon,href:"/applications"},
        {label:"ATS-оцінка резюме",value:atsScore == null ? "—" : `${atsScore}/100`,detail:resume ? "Активне резюме" : builder ? "Чернетка конструктора" : "Додайте резюме для оцінки",icon:FileCheck2Icon,href:"/resume"},
      ].map((kpi)=><Link href={kpi.href} key={kpi.label}><Card className="h-full transition-colors hover:border-primary/40"><CardContent className="p-5"><div className="flex items-center justify-between text-sm text-muted-foreground"><span>{kpi.label}</span><kpi.icon className="size-4"/></div><p className="mt-3 text-3xl font-semibold tabular-nums">{kpi.value}</p><p className="mt-2 text-xs text-muted-foreground">{kpi.detail}</p></CardContent></Card></Link>)}
    </section>
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-5">
        <Card><CardHeader className="flex-row items-center justify-between"><CardTitle>Топ релевантних вакансій</CardTitle><Link href="/vacancies" className="text-sm font-medium text-primary">Усі {stats.relevant} <ArrowRightIcon className="inline size-4"/></Link></CardHeader><CardContent className="divide-y">{topJobs.length ? topJobs.map(({vacancy,score})=><div key={vacancy.id} className="flex items-center justify-between gap-3 py-4 first:pt-0 last:pb-0"><div className="min-w-0"><Link href={`/vacancies/${vacancy.id}`} className="font-medium hover:underline">{vacancy.title}</Link><p className="mt-1 truncate text-sm text-muted-foreground">{vacancy.companyName} · {vacancy.source}</p><div className="mt-2 flex flex-wrap gap-2"><Badge variant="outline">{score ? `Match · ${score}%` : "Нові вакансії"}</Badge>{vacancy.salaryMin || vacancy.salaryMax ? <Badge variant="secondary">{vacancy.salaryCurrency} {vacancy.salaryMin ?? ""}{vacancy.salaryMax ? `–${vacancy.salaryMax}` : ""}</Badge>:null}</div></div><Link aria-label="Відкрити вакансію" href={vacancy.vacancyUrl} target="_blank" className="shrink-0 text-sm font-medium text-primary">Відкрити ↗</Link></div>):<p className="py-5 text-sm text-muted-foreground">Релевантних вакансій поки немає. Оновіть джерела.</p>}</CardContent></Card>
        <Card><CardHeader className="flex-row items-center justify-between"><CardTitle>Активні відгуки</CardTitle><Link href="/applications" className="text-sm font-medium text-primary">Усі відгуки →</Link></CardHeader><CardContent className="divide-y">{active.length?active.map((item)=><div key={item.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"><div className="min-w-0"><p className="truncate font-medium">{item.vacancy.companyName} · {item.vacancy.title}</p><p className="mt-1 text-xs text-muted-foreground">{new Date(item.applicationDate).toLocaleDateString("uk-UA")} · {item.responseStatus==="no_response"?"Очікує відповіді":item.responseStatus==="screening"?"Скринінг":item.responseStatus==="test_task"?"Тестове завдання":"Співбесіда"}</p></div><Link href={`/applications/${item.id}`} className="shrink-0 text-sm text-primary">Деталі →</Link></div>):<p className="py-4 text-sm text-muted-foreground">Активних відгуків поки немає.</p>}</CardContent></Card>
      </div>
      <aside className="space-y-5"><Card><CardHeader><CardTitle>Щоденна підготовка</CardTitle></CardHeader><CardContent><LearningProgress/><div className="divide-y"><Link className="flex items-center justify-between py-3 font-medium" href="/qa-knowledge-base">База знань QA <ArrowRightIcon className="size-4 text-muted-foreground"/></Link><Link className="flex items-center justify-between py-3 font-medium" href="/english-learning">English Coach <ArrowRightIcon className="size-4 text-muted-foreground"/></Link><Link className="flex items-center justify-between py-3 font-medium" href="/istqb">ISTQB CTFL 4.0 <ArrowRightIcon className="size-4 text-muted-foreground"/></Link></div></CardContent></Card>
      <Card><CardHeader><CardTitle>Швидкий доступ</CardTitle></CardHeader><CardContent className="grid grid-cols-3 gap-2"><Link href="/hr-agent" className="rounded-lg border p-3 text-center text-xs hover:bg-muted"><SparklesIcon className="mx-auto mb-2 size-5"/>HR Agent</Link><Link href="/resume" className="rounded-lg border p-3 text-center text-xs hover:bg-muted"><FileCheck2Icon className="mx-auto mb-2 size-5"/>ATS-перевірка</Link><Link href="/qa-leads" className="rounded-lg border p-3 text-center text-xs hover:bg-muted"><BookOpenIcon className="mx-auto mb-2 size-5"/>Пошук компаній</Link></CardContent></Card></aside>
    </div>
  </main>;
}
