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

import { PageIntro, SectionHeader } from "@/components/common/page-intro";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const advantages = [
  {
    href: "/vacancies",
    icon: SearchCheckIcon,
    title: "Vacancy feed",
    description: "Filter connected sources by experience, work format, specialization, and source.",
    action: "View vacancies",
  },
  {
    href: "/resume",
    icon: FileCheck2Icon,
    title: "Resume and ATS checks",
    description: "Review readability, improve content, and compare the active resume with a vacancy.",
    action: "Check resume",
  },
  {
    href: "/applications",
    icon: SendIcon,
    title: "Applications and replies",
    description: "Track application status, recruiter replies, interviews, and planned follow-ups.",
    action: "View applications",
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
    <div className="flex flex-col gap-7">
      <PageIntro
        title="QA job search workspace"
        description="Collect vacancies from connected sources, prepare your resume, and track employer responses in one workflow."
        actions={<><Link href="/vacancies" className={buttonVariants({ size: "lg" })}>View vacancies <ArrowUpRightIcon data-icon="inline-end" /></Link><Link href="/resume" className={buttonVariants({ variant: "outline", size: "lg" })}>Check resume</Link></>}
      />

      <section className="space-y-4">
        <SectionHeader title="Core workflow" description="Move from discovery to application without losing the vacancy, resume, or recruiter context." />
        <div className="grid gap-3 lg:grid-cols-3">{advantages.map((item) => <Link key={item.title} href={item.href} className="group block"><Card className="h-full transition-[transform,border-color] duration-150 [transition-timing-function:var(--ease-out-ui)] active:scale-[0.99] hover:-translate-y-0.5 hover:border-primary/35"><CardHeader className="gap-3"><div className="flex size-9 items-center justify-center rounded-lg bg-accent text-accent-foreground"><item.icon className="size-4" /></div><div><CardTitle>{item.title}</CardTitle><CardDescription className="mt-1.5">{item.description}</CardDescription></div></CardHeader><CardContent className="pt-0 text-sm font-medium text-primary">{item.action} <ArrowUpRightIcon className="ml-1 inline size-4 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" /></CardContent></Card></Link>)}</div>
      </section>

      <section className="grid gap-3 xl:grid-cols-[1.25fr_0.75fr]">
        <Card><CardHeader><CardTitle className="text-lg">Three steps to a tracked application</CardTitle><CardDescription>Each step keeps its data available to the next one.</CardDescription></CardHeader><CardContent className="grid gap-2 sm:grid-cols-3">{workflow.map((item) => <Link key={item.step} href={item.href} className="rounded-lg border border-border bg-muted/45 p-3 transition-[transform,border-color,background-color] duration-150 [transition-timing-function:var(--ease-out-ui)] active:scale-[0.98] hover:-translate-y-0.5 hover:border-primary/30 hover:bg-card"><div className="flex items-center justify-between"><span className="font-mono text-xs text-primary">{item.step}</span><item.icon className="size-4 text-muted-foreground" /></div><p className="mt-3 text-sm font-medium text-foreground">{item.title}</p><p className="mt-1 text-sm leading-5 text-muted-foreground">{item.description}</p></Link>)}</CardContent></Card>
        <Card className="bg-muted/50"><CardHeader><CardTitle className="text-lg">Technical interview preparation</CardTitle><CardDescription>Review QA questions and practise SQL while applications are active.</CardDescription></CardHeader><CardContent className="grid gap-2"><Link href="/qa-knowledge-base" className="flex min-h-11 items-center justify-between rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground transition-[transform,border-color] duration-150 active:scale-[0.98] hover:border-primary/30"><span className="flex items-center gap-2"><BookOpenCheckIcon className="size-4 text-primary" />QA Knowledge Base</span><ArrowUpRightIcon className="size-4" /></Link><Link href="/sql-trainer" className="flex min-h-11 items-center justify-between rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground transition-[transform,border-color] duration-150 active:scale-[0.98] hover:border-primary/30"><span className="flex items-center gap-2"><DatabaseIcon className="size-4 text-primary" />SQL Trainer</span><ArrowUpRightIcon className="size-4" /></Link></CardContent></Card>
      </section>
    </div>
  );
}
