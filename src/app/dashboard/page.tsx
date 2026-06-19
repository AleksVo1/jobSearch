import Link from "next/link";
import {
  ArrowUpRightIcon,
  BellRingIcon,
  DatabaseZapIcon,
  SearchCheckIcon,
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
import { getVacancyStats } from "@/server/services/vacancy-query-service";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const stats = await getVacancyStats();
  const statusCards = [
    {
      title: "Open roles",
      description: "All vacancies available in the app right now.",
      icon: DatabaseZapIcon,
      status: String(stats.total),
    },
    {
      title: "Good matches",
      description: "Roles that look most relevant for QA candidates.",
      icon: SearchCheckIcon,
      status: String(stats.relevant),
    },
    {
      title: "Remote",
      description: "Remote-friendly roles currently available.",
      icon: ArrowUpRightIcon,
      status: String(stats.remote),
    },
    {
      title: "New today",
      description: "Recently added vacancies you may want to check first.",
      icon: BellRingIcon,
      status: String(stats.fresh24h),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <section className="grid gap-4 xl:grid-cols-[1.45fr_0.95fr]">
        <Card className="border-none bg-[linear-gradient(135deg,#0f172a_0%,#1d4ed8_58%,#60a5fa_100%)] text-white ring-0">
          <CardHeader>
            <CardTitle className="text-2xl">Your job search in one workspace</CardTitle>
            <CardDescription className="max-w-2xl text-white/78">
              Track fresh openings, review the most relevant roles faster, and manage everything from search to resume matching in one place.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary">Jooble</Badge>
              <Badge variant="secondary">Djinni</Badge>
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
            <CardTitle>Overview</CardTitle>
            <CardDescription>
              A quick view of what matters most right now.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm text-muted-foreground">
            <p>Check how many roles are currently available.</p>
            <p>See the most relevant matches first.</p>
            <p>Keep an eye on remote opportunities.</p>
            <p>Start with the newest vacancies added today.</p>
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
