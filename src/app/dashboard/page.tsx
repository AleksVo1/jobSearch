import Link from "next/link";
import { ArrowUpRightIcon, BellRingIcon, DatabaseZapIcon, SearchCheckIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getVacancyStats } from "@/server/services/vacancy-query-service";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const stats = await getVacancyStats();
  const statusCards = [
    {
      title: "Total vacancies",
      description: "All deduplicated vacancies currently stored in Neon.",
      icon: DatabaseZapIcon,
      status: String(stats.total),
    },
    {
      title: "Relevant QA",
      description: "Vacancies that passed the current QA relevance filter.",
      icon: SearchCheckIcon,
      status: String(stats.relevant),
    },
    {
      title: "Remote",
      description: "Openings detected as fully remote or remote-first.",
      icon: ArrowUpRightIcon,
      status: String(stats.remote),
    },
    {
      title: "Fresh 24h",
      description: "Recently published or discovered vacancies from all sources.",
      icon: BellRingIcon,
      status: String(stats.fresh24h),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <section className="grid gap-4 xl:grid-cols-[1.45fr_0.95fr]">
        <Card className="border-none bg-[linear-gradient(135deg,#0f172a_0%,#1d4ed8_58%,#60a5fa_100%)] text-white ring-0">
          <CardHeader>
            <CardTitle className="text-2xl">Vacancy UI is now connected to live data</CardTitle>
            <CardDescription className="max-w-2xl text-white/78">
              Connected sources feed Neon, QA filtering scores results, and the app now exposes a real vacancy list and detail view instead of static placeholders.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary">Jooble</Badge>
              <Badge variant="secondary">Arbeitnow</Badge>
              <Badge variant="secondary">Greenhouse</Badge>
              <Badge variant="secondary">DOU</Badge>
            </div>
            <Link
              href="/vacancies"
              className={buttonVariants({
                variant: "secondary",
              })}
            >
              Open vacancy feed
              <ArrowUpRightIcon data-icon="inline-end" />
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Live product summary</CardTitle>
            <CardDescription>
              Connected sources feed Neon, QA filtering scores results, and the app now exposes a real vacancy list and detail view instead of static placeholders.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm text-muted-foreground">
            <p>Vacancies are pulled from connected sources and stored in Neon.</p>
            <p>QA relevance scoring helps surface the most relevant openings first.</p>
            <p>Duplicate vacancies are merged using normalized fingerprints.</p>
            <p>The feed and detail pages are rendered from live application data.</p>
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-4 md:grid-cols-2 2xl:grid-cols-4">
        {statusCards.map((card) => (
          <Card key={card.title}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <card.icon />
                <span>{card.title}</span>
              </CardTitle>
              <CardDescription>{card.description}</CardDescription>
            </CardHeader>
            <CardContent>
              <Badge>{card.status}</Badge>
            </CardContent>
          </Card>
        ))}
      </section>
    </div>
  );
}
