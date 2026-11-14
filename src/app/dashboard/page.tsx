import Link from "next/link";
import {
  ArrowUpRightIcon,
  BookOpenCheckIcon,
  CheckCircle2Icon,
  DatabaseIcon,
  FileCheck2Icon,
  SearchCheckIcon,
  SendIcon,
} from "lucide-react";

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
      <section className="grid gap-6 rounded-2xl border border-slate-800 bg-slate-950 p-5 text-white sm:p-7 lg:grid-cols-[1fr_0.72fr] lg:items-end">
        <div className="max-w-3xl">
          <p className="text-sm font-medium text-blue-300">For QA engineers</p>
          <h2 className="mt-3 text-3xl font-normal leading-[1.05] tracking-[-0.04em] sm:text-4xl">Find QA vacancies and manage your search in one workspace.</h2>
          <p className="mt-3 max-w-2xl text-base leading-7 text-slate-300">Track relevant opportunities, check your resume for ATS compatibility, and keep every application under control.</p>
          <div className="mt-5 flex flex-wrap gap-2.5"><Link href="/vacancies" className={cn(buttonVariants({ size: "lg" }), "bg-white text-slate-950 hover:bg-slate-100")}>Explore vacancies <ArrowUpRightIcon data-icon="inline-end" /></Link><Link href="/resume" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "border-slate-700 bg-transparent text-white hover:bg-slate-900 hover:text-white")}>Check my resume</Link></div>
        </div>
        <div className="grid gap-2 border-t border-slate-800 pt-4 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
          {workflow.map((item) => <Link key={item.step} href={item.href} className="group flex items-center gap-3 rounded-lg px-2 py-2 transition-[transform,background-color] duration-150 active:scale-[0.98] hover:bg-white/7"><span className="font-mono text-xs text-blue-300">{item.step}</span><item.icon className="size-4 text-slate-400" /><span className="flex-1 text-sm font-medium">{item.title}</span><ArrowUpRightIcon className="size-4 text-slate-500 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" /></Link>)}
        </div>
      </section>

      <section className="space-y-3">
        <div><h2 className="text-xl font-medium tracking-[-0.02em] text-slate-950">Everything you need for a focused job search.</h2><p className="mt-1 text-sm text-slate-600">One workflow for finding roles, preparing your resume, and following up.</p></div>
        <div className="grid gap-3 lg:grid-cols-3">{advantages.map((item) => <Link key={item.title} href={item.href} className="group block"><Card className="h-full transition-[transform,border-color,background-color] duration-150 [transition-timing-function:var(--ease-out-ui)] active:scale-[0.99] hover:-translate-y-0.5 hover:border-primary/30 hover:bg-white"><CardHeader className="gap-3"><div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><item.icon className="size-4" /></div><div><CardTitle className="text-base text-slate-950">{item.title}</CardTitle><CardDescription className="mt-1.5 leading-6 text-slate-600">{item.description}</CardDescription></div></CardHeader><CardContent className="pt-0 text-sm font-medium text-primary">{item.action} <ArrowUpRightIcon className="ml-1 inline size-4 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" /></CardContent></Card></Link>)}</div>
      </section>

      <section className="grid gap-3 xl:grid-cols-[1.25fr_0.75fr]">
        <Card><CardHeader><CardTitle className="text-xl text-slate-950">Build a clear process instead of searching across tabs.</CardTitle><CardDescription className="mt-1 max-w-2xl text-slate-600">Move through three simple steps and keep the context of your search in one place.</CardDescription></CardHeader><CardContent className="grid gap-2 sm:grid-cols-3">{workflow.map((item) => <Link key={item.step} href={item.href} className="rounded-lg border border-border bg-white p-3 transition-[transform,border-color] duration-150 active:scale-[0.98] hover:-translate-y-0.5 hover:border-primary/30"><div className="flex items-center justify-between"><span className="font-mono text-xs text-primary">{item.step}</span><item.icon className="size-4 text-slate-500" /></div><p className="mt-3 text-sm font-medium text-slate-950">{item.title}</p><p className="mt-1 text-sm leading-5 text-slate-600">{item.description}</p></Link>)}</CardContent></Card>
        <Card className="bg-[#e2e5ea]"><CardHeader><CardTitle className="text-xl text-slate-950">Grow your QA skills alongside your search.</CardTitle><CardDescription className="mt-1 leading-6 text-slate-600">Prepare for interviews and keep your practical SQL knowledge sharp while you apply.</CardDescription></CardHeader><CardContent className="grid gap-2"><Link href="/qa-knowledge-base" className="flex items-center justify-between rounded-lg bg-white px-3 py-2.5 text-sm font-medium text-slate-900 transition-transform duration-150 active:scale-[0.98]"><span className="flex items-center gap-2"><BookOpenCheckIcon className="size-4 text-primary" />QA Knowledge Base</span><ArrowUpRightIcon className="size-4" /></Link><Link href="/sql-trainer" className="flex items-center justify-between rounded-lg bg-white px-3 py-2.5 text-sm font-medium text-slate-900 transition-transform duration-150 active:scale-[0.98]"><span className="flex items-center gap-2"><DatabaseIcon className="size-4 text-primary" />SQL Trainer</span><ArrowUpRightIcon className="size-4" /></Link></CardContent></Card>
      </section>
    </div>
  );
}
