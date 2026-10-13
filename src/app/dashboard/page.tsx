import Link from "next/link";
import {
  ArrowUpRightIcon,
  BookOpenCheckIcon,
  CheckCircle2Icon,
  DatabaseIcon,
  FileCheck2Icon,
  SearchCheckIcon,
  SendIcon,
  SparklesIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const advantages = [
  {
    href: "/vacancies",
    icon: SearchCheckIcon,
    title: "Relevant vacancies",
    description: "Filter trusted sources by experience, work format, specialization, and source.",
    action: "Open vacancy feed",
  },
  {
    href: "/resume",
    icon: FileCheck2Icon,
    title: "An ATS-ready resume",
    description: "Check readability, strengthen content, and compare your resume with a vacancy.",
    action: "Check resume",
  },
  {
    href: "/applications",
    icon: SendIcon,
    title: "Applications without chaos",
    description: "Keep statuses, recruiter replies, and next steps together in one place.",
    action: "Open applications",
  },
];

const workflow = [
  { href: "/sources", icon: SearchCheckIcon, step: "01", title: "Set up sources", description: "Choose where your vacancy feed comes from." },
  { href: "/resume-builder", icon: FileCheck2Icon, step: "02", title: "Prepare your resume", description: "Build an ATS-friendly version for applications." },
  { href: "/applications", icon: CheckCircle2Icon, step: "03", title: "Track applications", description: "Keep every response and next step visible." },
];

export const dynamic = "force-dynamic";

export default function DashboardPage() {
  return (
    <div className="flex flex-col gap-6">
      <section className="overflow-hidden rounded-[1.75rem] bg-[linear-gradient(135deg,#0f172a_0%,#312e81_52%,#0ea5e9_100%)] px-6 py-9 text-white shadow-xl shadow-sky-950/10 sm:px-9 sm:py-12">
        <div className="max-w-4xl space-y-6">
          <Badge className="rounded-full bg-white/14 text-white hover:bg-white/14"><SparklesIcon className="mr-1 size-3.5" />For QA engineers</Badge>
          <div className="space-y-3">
            <h2 className="max-w-3xl text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">Find QA vacancies and manage your search in one workspace.</h2>
            <p className="max-w-2xl text-base leading-7 text-white/80 sm:text-lg">Track relevant opportunities, check your resume for ATS compatibility, and keep every application under control.</p>
          </div>
          <div className="flex flex-wrap gap-3"><Link href="/vacancies" className={buttonVariants({ variant: "secondary", size: "lg" })}>Explore vacancies <ArrowUpRightIcon data-icon="inline-end" /></Link><Link href="/resume" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "border-white/24 bg-white/10 text-white hover:bg-white/18 hover:text-white")}>Check my resume</Link></div>
          <div className="flex flex-wrap gap-2 pt-1 text-sm text-white/85"><span className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5">Vacancies from trusted sources</span><span className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5">ATS resume review</span><span className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5">Application tracking</span></div>
        </div>
      </section>

      <section className="space-y-4">
        <div><h2 className="text-2xl font-semibold tracking-tight text-slate-950">Everything you need for a focused job search.</h2><p className="mt-1 text-slate-600">One workflow for finding roles, preparing your resume, and following up.</p></div>
        <div className="grid gap-4 lg:grid-cols-3">{advantages.map((item) => <Link key={item.title} href={item.href} className="group block"><Card className="h-full border border-white/80 bg-white/84 shadow-sm transition hover:-translate-y-0.5 hover:border-sky-200 hover:shadow-md backdrop-blur-sm"><CardHeader className="gap-4"><div className="flex size-11 items-center justify-center rounded-2xl bg-slate-950 text-white"><item.icon className="size-5" /></div><div><CardTitle className="text-lg text-slate-950">{item.title}</CardTitle><CardDescription className="mt-2 leading-6 text-slate-600">{item.description}</CardDescription></div></CardHeader><CardContent className="pt-0 text-sm font-semibold text-sky-800">{item.action} <ArrowUpRightIcon className="ml-1 inline size-4" /></CardContent></Card></Link>)}</div>
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.25fr_0.75fr]">
        <Card className="border border-white/80 bg-white/84 shadow-sm backdrop-blur-sm"><CardHeader><Badge variant="outline" className="w-fit rounded-full border-sky-200 bg-sky-50 text-sky-800">How it works</Badge><CardTitle className="mt-3 text-2xl text-slate-950">Build a clear process instead of searching across tabs.</CardTitle><CardDescription className="mt-2 max-w-2xl text-slate-600">Move through three simple steps and keep the context of your search in one place.</CardDescription></CardHeader><CardContent className="grid gap-3 sm:grid-cols-3">{workflow.map((item) => <Link key={item.step} href={item.href} className="rounded-2xl bg-slate-50 p-4 transition hover:bg-sky-50"><div className="flex items-center justify-between"><span className="text-xs font-semibold tracking-[0.18em] text-sky-700">{item.step}</span><item.icon className="size-4 text-slate-500" /></div><p className="mt-4 font-semibold text-slate-950">{item.title}</p><p className="mt-1 text-sm leading-6 text-slate-600">{item.description}</p></Link>)}</CardContent></Card>
        <Card className="border-none bg-[linear-gradient(145deg,#e0f2fe_0%,#eef2ff_52%,#ffffff_100%)] shadow-sm ring-1 ring-sky-200/70"><CardHeader><CardTitle className="text-2xl text-slate-950">Grow your QA skills alongside your search.</CardTitle><CardDescription className="mt-2 leading-6 text-slate-600">Prepare for interviews and keep your practical SQL knowledge sharp while you apply.</CardDescription></CardHeader><CardContent className="grid gap-3"><Link href="/qa-knowledge-base" className="flex items-center justify-between rounded-2xl bg-white/80 px-4 py-3 font-semibold text-slate-900 transition hover:bg-white"><span className="flex items-center gap-2"><BookOpenCheckIcon className="size-5 text-sky-700" />QA Knowledge Base</span><ArrowUpRightIcon className="size-4" /></Link><Link href="/sql-trainer" className="flex items-center justify-between rounded-2xl bg-white/80 px-4 py-3 font-semibold text-slate-900 transition hover:bg-white"><span className="flex items-center gap-2"><DatabaseIcon className="size-5 text-sky-700" />SQL Trainer</span><ArrowUpRightIcon className="size-4" /></Link></CardContent></Card>
      </section>
    </div>
  );
}
