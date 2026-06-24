import Link from "next/link";
import {
  ArrowUpRightIcon,
  BellRingIcon,
  DatabaseZapIcon,
  InfoIcon,
  SearchCheckIcon,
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
        <section className="grid gap-4 xl:grid-cols-[1.45fr_0.95fr]">
          <Card className="border-none bg-[linear-gradient(135deg,#0f172a_0%,#1d4ed8_58%,#60a5fa_100%)] text-white ring-0">
            <CardHeader>
              <CardTitle className="text-3xl">QA Job Search Workspace</CardTitle>
              <CardDescription className="max-w-2xl text-white/78">
                Track QA vacancies from connected sources, compare them with your resume, and focus on the roles with the highest match.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div className="flex flex-wrap gap-2">
                <Badge variant="secondary">Jooble</Badge>
                <Badge variant="secondary">Djinni</Badge>
                <Badge variant="secondary">DOU</Badge>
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
                    "border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                  )}
                >
                  Update Resume
                </Link>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Overview</CardTitle>
              <CardDescription>
                A quick snapshot of your job search progress and the most relevant opportunities.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 text-sm text-muted-foreground">
              <p>Track open roles across all connected sources.</p>
              <p>Review your strongest matches first.</p>
              <p>Prioritize remote-friendly opportunities.</p>
              <p>Spot the freshest jobs added today.</p>
            </CardContent>
          </Card>
        </section>

        <section className="grid gap-4 md:grid-cols-2 2xl:grid-cols-4">
          {statusCards.map((card) => (
            <Card key={card.title}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <card.icon className="size-4" />
                  <span>{card.title}</span>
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
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Badge>{card.status}</Badge>
                <p className="mt-2 text-sm text-muted-foreground">{card.helper}</p>
              </CardContent>
            </Card>
          ))}
        </section>
      </div>
    </TooltipProvider>
  );
}
