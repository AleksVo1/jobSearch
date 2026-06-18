import {
  ArrowUpRightIcon,
  BellRingIcon,
  DatabaseZapIcon,
  SearchCheckIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const statusCards = [
  {
    title: "Infrastructure",
    description: "Next.js, Tailwind, shadcn/ui, and App Router are connected.",
    icon: DatabaseZapIcon,
    status: "Ready",
  },
  {
    title: "Data Layer",
    description: "Neon and Drizzle config are scaffolded for the first schema.",
    icon: SearchCheckIcon,
    status: "Scaffolded",
  },
  {
    title: "Vacancy Flow",
    description: "Source routes, feature folders, and server domains are prepared.",
    icon: ArrowUpRightIcon,
    status: "Prepared",
  },
  {
    title: "Notifications",
    description: "Header and sidebar already reserve space for UI alerts.",
    icon: BellRingIcon,
    status: "Planned",
  },
];

export default function DashboardPage() {
  return (
    <div className="flex flex-col gap-6">
      <section className="grid gap-4 xl:grid-cols-[1.45fr_0.95fr]">
        <Card className="border-none bg-[linear-gradient(135deg,#0f172a_0%,#1d4ed8_58%,#60a5fa_100%)] text-white ring-0">
          <CardHeader>
            <CardTitle className="text-2xl">Stage 1: Base Infrastructure</CardTitle>
            <CardDescription className="max-w-2xl text-white/78">
              The project now has a working application shell, initial domain
              structure, shared UI components, and a prepared database
              integration path for Neon on Vercel.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary">Next.js 16</Badge>
              <Badge variant="secondary">Tailwind CSS 4</Badge>
              <Badge variant="secondary">shadcn/ui</Badge>
              <Badge variant="secondary">Drizzle ORM</Badge>
            </div>
            <Button variant="secondary">
              Continue to stage 2
              <ArrowUpRightIcon data-icon="inline-end" />
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>What is already set up</CardTitle>
            <CardDescription>
              Core files are ready for the next implementation steps from the
              plan.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm text-muted-foreground">
            <p>App shell with responsive sidebar and top header.</p>
            <p>Environment template and Zod-based env access helpers.</p>
            <p>Drizzle config, database client, and initial schema file.</p>
            <p>Feature-first folder scaffolding for vacancies, resume, AI, and sources.</p>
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
