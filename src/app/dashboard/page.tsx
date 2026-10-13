import Link from "next/link";
import { ArrowUpRightIcon, BellRingIcon, DatabaseZapIcon, InfoIcon, SearchCheckIcon, SparklesIcon, WifiIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { getVacancyStats, listVacancies } from "@/server/services/vacancy-query-service";
import { listApplications } from "@/server/services/application-service";
import { listSavedVacancyIds } from "@/server/services/vacancy-library-service";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const [stats, topMatches, applications, savedIds] = await Promise.all([
    getVacancyStats(),
    listVacancies({ onlyRelevant: true, limit: 5, sort: "newest" }),
    listApplications(),
    listSavedVacancyIds(),
  ]);
  const replies = applications.filter((item) => item.responseStatus !== "no_response").length;
  const interviews = applications.filter((item) => ["interview_scheduled", "test_task", "offer"].includes(item.responseStatus)).length;
  const statusCards = [
    { title: "Open vacancies", tooltip: "All active vacancies from connected sources.", icon: DatabaseZapIcon, status: String(stats.total), href: "/vacancies" },
    { title: "Best matches", tooltip: "Vacancies with the strongest match to your active resume.", icon: SearchCheckIcon, status: String(stats.relevant), href: "/vacancies?onlyRelevant=true" },
    { title: "Remote roles", tooltip: "Vacancies offering remote or hybrid work.", icon: WifiIcon, status: String(stats.remote), href: "/vacancies?workFormat=remote" },
    { title: "Added today", tooltip: "Vacancies discovered in the last 24 hours.", icon: BellRingIcon, status: String(stats.fresh24h), href: "/vacancies?sort=newest" },
  ];
  const funnel = [{ label: "Saved vacancies", value: savedIds.length }, { label: "Applications sent", value: applications.length }, { label: "Replies", value: replies }, { label: "Interviews", value: interviews }];

  return (
    <TooltipProvider>
      <div className="flex flex-col gap-6">
        <section className="grid gap-4 xl:grid-cols-[1.35fr_0.95fr]">
          <Card className="overflow-hidden border-none bg-[linear-gradient(135deg,#0f172a_0%,#312e81_48%,#0ea5e9_100%)] text-white shadow-xl shadow-sky-950/10 ring-0">
            <CardHeader className="gap-3 pb-4"><div className="flex flex-wrap gap-2"><Badge className="rounded-full bg-white/14 text-white hover:bg-white/14">Daily update</Badge><Badge className="rounded-full bg-white/14 text-white hover:bg-white/14">QA careers</Badge></div><div className="space-y-2"><CardTitle className="max-w-3xl text-3xl leading-tight sm:text-4xl">Welcome back! Here’s your daily QA job market update.</CardTitle><CardDescription className="max-w-2xl text-base text-white/78">Fresh vacancies, resume matches, and application progress in one place.</CardDescription></div></CardHeader>
            <CardContent className="flex flex-wrap gap-2"><Link href="/vacancies" className={buttonVariants({ variant: "secondary" })}>Browse vacancies <ArrowUpRightIcon data-icon="inline-end" /></Link><Link href="/resume" className={cn(buttonVariants({ variant: "outline" }), "border-white/24 bg-white/10 text-white hover:bg-white/18 hover:text-white")}>Improve resume</Link></CardContent>
          </Card>
          <Card className="border border-white/70 bg-white/78 shadow-sm backdrop-blur-sm"><CardHeader className="gap-2"><Badge variant="outline" className="w-fit rounded-full border-slate-200 bg-slate-50 text-slate-700">Search activity</Badge><CardTitle className="text-2xl text-slate-950">Your progress</CardTitle><CardDescription className="text-slate-600">A live view of your saved vacancies and application funnel.</CardDescription></CardHeader><CardContent className="grid gap-3">{[{ label: "Saved vacancies", value: savedIds.length }, { label: "Applications sent", value: applications.length }, { label: "Replies received", value: replies }, { label: "Interviews and tasks", value: interviews }].map((item) => <div key={item.label} className="flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-2.5 text-sm"><span className="text-slate-600">{item.label}</span><span className="text-lg font-semibold text-slate-950">{item.value}</span></div>)}</CardContent></Card>
        </section>

        <section className="grid gap-4 md:grid-cols-2 2xl:grid-cols-4">{statusCards.map((card) => <Link key={card.title} href={card.href} className="group block"><Card className="h-full border border-white/80 bg-white/84 shadow-sm transition hover:-translate-y-0.5 hover:border-sky-200 hover:shadow-md backdrop-blur-sm"><CardHeader className="gap-4"><div className="flex items-start justify-between gap-3"><div className="inline-flex size-11 items-center justify-center rounded-2xl bg-slate-950 text-white"><card.icon className="size-5" /></div><Tooltip><TooltipTrigger render={<span className="inline-flex rounded-full text-slate-400 transition group-hover:text-slate-700" />}><InfoIcon className="size-4" /></TooltipTrigger><TooltipContent className="max-w-64">{card.tooltip}</TooltipContent></Tooltip></div><CardTitle className="text-base text-slate-950">{card.title}</CardTitle></CardHeader><CardContent className="flex items-center justify-between gap-3 pt-0"><div className="text-4xl font-semibold tracking-tight text-slate-950">{card.status}</div><Badge className="rounded-full bg-sky-100 text-sky-800 hover:bg-sky-100"><SparklesIcon className="mr-1 size-3.5" />Live</Badge></CardContent></Card></Link>)}</section>

        <section className="grid gap-4 xl:grid-cols-[1.35fr_0.65fr]">
          <Card><CardHeader><CardTitle>Recent top matches</CardTitle><CardDescription>Fresh vacancies with the strongest resume match.</CardDescription></CardHeader><CardContent className="grid gap-2">{topMatches.length ? topMatches.map((vacancy) => <Link key={vacancy.id} href={`/vacancies/${vacancy.id}`} className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 px-4 py-3 transition hover:border-sky-300 hover:bg-sky-50/50"><div className="min-w-0"><p className="truncate font-semibold text-slate-950">{vacancy.title}</p><p className="truncate text-sm text-slate-600">{vacancy.companyName} · {vacancy.source}</p></div><Badge className="shrink-0 bg-emerald-100 text-emerald-800 hover:bg-emerald-100">{Math.round(vacancy.relevanceScore)}%</Badge></Link>) : <p className="text-sm text-slate-600">No relevant vacancies yet. Try a manual source sync.</p>}</CardContent></Card>
          <Card><CardHeader><CardTitle>Application funnel</CardTitle><CardDescription>Progress from saved vacancy to interview.</CardDescription></CardHeader><CardContent className="space-y-3">{funnel.map((item, index) => <div key={item.label} className="space-y-1"><div className="flex justify-between text-sm"><span className="text-slate-600">{item.label}</span><span className="font-semibold text-slate-950">{item.value}</span></div><div className="h-2 rounded-full bg-slate-100"><div className={cn("h-2 rounded-full", index === funnel.length - 1 ? "bg-emerald-500" : "bg-sky-500")} style={{ width: `${funnel[0].value ? Math.min(100, (item.value / funnel[0].value) * 100) : 0}%` }} /></div></div>)}</CardContent></Card>
        </section>
      </div>
    </TooltipProvider>
  );
}
