import Link from "next/link";
import {
  ArrowUpRightIcon,
  BellRingIcon,
  DatabaseZapIcon,
  InfoIcon,
  SearchCheckIcon,
  SparklesIcon,
  WifiIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { getVacancyStats } from "@/server/services/vacancy-query-service";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const stats = await getVacancyStats();
  const statusCards = [
    {
      title: "Open Vacancies",
      tooltip: "Total number of open positions aggregated from your selected sources.",
      icon: DatabaseZapIcon,
      status: String(stats.total),
      helper: "All active roles collected from connected sources.",
    },
    {
      title: "Best Matches",
      tooltip: "Vacancies with the strongest match to your resume based on the current relevance and match logic in the app.",
      icon: SearchCheckIcon,
      status: String(stats.relevant),
      helper: "Vacancies with the strongest match to your resume.",
    },
    {
      title: "Remote Roles",
      tooltip: "Positions offering fully remote or hybrid work environments.",
      icon: WifiIcon,
      status: String(stats.remote),
      helper: "Jobs that support remote or hybrid work.",
    },
    {
      title: "New Today",
      tooltip: "Fresh listings parsed within the last 24 hours.",
      icon: BellRingIcon,
      status: String(stats.fresh24h),
      helper: "Fresh vacancies added in the last 24 hours.",
    },
  ];

  return (
    <TooltipProvider>
      <div className="flex flex-col gap-6">
        <section className="grid gap-4 xl:grid-cols-[1.5fr_0.9fr]">
          <Card className="overflow-hidden border-none bg-[linear-gradient(135deg,#0f172a_0%,#312e81_48%,#0ea5e9_100%)] text-white shadow-xl shadow-sky-950/10 ring-0">
            <CardHeader className="gap-4 pb-4">
              <div className="flex flex-wrap gap-2">
                <Badge className="rounded-full bg-white/14 text-white hover:bg-white/14">
                  QA Focused
                </Badge>
                <Badge className="rounded-full bg-white/14 text-white hover:bg-white/14">
                  Connected Sources
                </Badge>
              </div>
              <div className="space-y-3">
                <CardTitle className="max-w-3xl text-3xl leading-tight sm:text-4xl">
                  QA Job Search Workspace
                </CardTitle>
                <CardDescription className="max-w-2xl text-base text-white/78">
                  Track QA vacancies from connected sources, compare them with your resume, and focus on the roles with the highest match.
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-white/12 bg-white/10 px-4 py-3 backdrop-blur-sm">
                  <div className="text-xs uppercase tracking-[0.22em] text-white/60">
                    Connected boards
                  </div>
                  <div className="mt-2 text-lg font-semibold">Jooble, Djinni, DOU</div>
                </div>
                <div className="rounded-2xl border border-white/12 bg-white/10 px-4 py-3 backdrop-blur-sm">
                  <div className="text-xs uppercase tracking-[0.22em] text-white/60">
                    Match engine
                  </div>
                  <div className="mt-2 text-lg font-semibold">Resume-first ranking</div>
                </div>
                <div className="rounded-2xl border border-white/12 bg-white/10 px-4 py-3 backdrop-blur-sm">
                  <div className="text-xs uppercase tracking-[0.22em] text-white/60">
                    Daily focus
                  </div>
                  <div className="mt-2 text-lg font-semibold">Fresh QA roles</div>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  href="/vacancies"
                  className={buttonVariants({
                    variant: "secondary",
                  })}
                >
                  Explore Job Feed
                  <ArrowUpRightIcon data-icon="inline-end" />
                </Link>
                <Link
                  href="/resume"
                  className={cn(
                    buttonVariants({ variant: "outline" }),
                    "border-white/24 bg-white/10 text-white hover:bg-white/18 hover:text-white"
                  )}
                >
                  Update Resume
                </Link>
              </div>
            </CardContent>
          </Card>

          <Card className="border border-white/70 bg-white/78 shadow-sm backdrop-blur-sm">
            <CardHeader className="gap-4">
              <Badge variant="outline" className="w-fit rounded-full border-slate-200 bg-slate-50 text-slate-700">
                Overview
              </Badge>
              <div>
                <CardTitle className="text-2xl text-slate-950">Your search at a glance</CardTitle>
                <CardDescription className="mt-2 text-slate-600">
                  A quick snapshot of your job search progress and the most relevant opportunities.
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="grid gap-3 text-sm text-slate-600">
              <div className="rounded-2xl bg-slate-50 px-4 py-3">Track open roles across all connected sources.</div>
              <div className="rounded-2xl bg-slate-50 px-4 py-3">Review your strongest matches first.</div>
              <div className="rounded-2xl bg-slate-50 px-4 py-3">Prioritize remote-friendly opportunities.</div>
              <div className="rounded-2xl bg-slate-50 px-4 py-3">Spot the freshest jobs added today.</div>
            </CardContent>
          </Card>
        </section>

        <section className="grid gap-4 md:grid-cols-2 2xl:grid-cols-4">
          {statusCards.map((card) => (
            <Card
              key={card.title}
              className="border border-white/80 bg-white/84 shadow-sm backdrop-blur-sm"
            >
              <CardHeader className="gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="inline-flex size-11 items-center justify-center rounded-2xl bg-slate-950 text-white">
                    <card.icon className="size-5" />
                  </div>
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <button
                          type="button"
                          aria-label={`About ${card.title}`}
                          className="inline-flex rounded-full text-slate-400 transition hover:text-slate-700"
                        />
                      }
                    >
                      <InfoIcon className="size-4" />
                    </TooltipTrigger>
                    <TooltipContent className="max-w-64">
                      {card.tooltip}
                    </TooltipContent>
                  </Tooltip>
                </div>
                <div>
                  <CardTitle className="text-base text-slate-950">{card.title}</CardTitle>
                  <CardDescription className="mt-1 text-slate-600">{card.helper}</CardDescription>
                </div>
              </CardHeader>
              <CardContent className="flex items-center justify-between gap-3 pt-0">
                <div className="text-4xl font-semibold tracking-tight text-slate-950">
                  {card.status}
                </div>
                <Badge className="rounded-full bg-sky-100 text-sky-800 hover:bg-sky-100">
                  <SparklesIcon className="mr-1 size-3.5" />
                  Live
                </Badge>
              </CardContent>
            </Card>
          ))}
        </section>
      </div>
    </TooltipProvider>
  );
}
