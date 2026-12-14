import { formatDistanceToNow } from "date-fns";
import Link from "next/link";
import {
  ActivityIcon,
  ChevronDownIcon,
  CircleAlertIcon,
  CircleCheckBigIcon,
  Clock3Icon,
  Link2Icon,
} from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { listSourceStatuses } from "@/server/services/source-monitoring-service";

export const dynamic = "force-dynamic";

function getStateBadgeVariant(state: string) {
  if (state === "healthy") return "secondary" as const;
  return "outline" as const;
}

function getStateBadgeClassName(state: string) {
  if (state === "healthy") {
    return "bg-success text-success-foreground";
  }

  if (state === "error") return "border-destructive/40 bg-destructive/10 text-card-foreground";
  return undefined;
}

function formatStateLabel(state: string) {
  switch (state) {
    case "healthy":
      return "Active";
    case "idle":
      return "Ready";
    case "error":
      return "Needs attention";
    default:
      return state;
  }
}

export default async function SourcesPage() {
  const sources = await listSourceStatuses();
  const healthyCount = sources.filter((item) => item.state === "healthy").length;

  return (
    <div className="flex flex-col gap-6">
      <section className="grid gap-4 xl:grid-cols-[1.3fr_0.7fr]">
        <Card className="overflow-hidden">
          <CardHeader>
            <Badge variant="secondary" className="w-fit">
              Джерела вакансій
            </Badge>
            <CardTitle className="text-2xl">Стан джерел та покриття вакансій</CardTitle>
            <CardDescription className="max-w-2xl">
              Перевіряйте підключені джерела, час останньої синхронізації та внесок кожного каналу.
            </CardDescription>
            <div className="pt-1">
              <Link
                href="/parser-runs"
                className={cn(buttonVariants(), "h-auto min-h-11 max-w-full whitespace-normal py-2 text-center")}
              >
                <ActivityIcon aria-hidden="true" className="size-4" />
                <span>Історія синхронізації</span>
              </Link>
            </div>
          </CardHeader>
        </Card>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
          <Card size="sm">
            <CardHeader>
              <CardTitle>Активні джерела</CardTitle>
            </CardHeader>
            <CardContent className="text-3xl font-semibold">{healthyCount}</CardContent>
          </Card>
          <Card size="sm">
            <CardHeader>
              <CardTitle>Усього джерел</CardTitle>
            </CardHeader>
            <CardContent className="text-3xl font-semibold">{sources.length}</CardContent>
          </Card>
        </div>
      </section>

      <section className="grid gap-3">
        {sources.map((source) => (
          <details
            key={source.source}
            className="group rounded-xl border border-border bg-card text-card-foreground"
          >
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-4 py-3.5 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="secondary" className="rounded-full">
                    {source.name}
                  </Badge>
                  <Badge
                    variant={getStateBadgeVariant(source.state)}
                    className={getStateBadgeClassName(source.state)}
                  >
                    {formatStateLabel(source.state)}
                  </Badge>
                  <Badge variant={source.configured ? "secondary" : "outline"}>
                    {source.configured ? "Connected" : "Not set up"}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground wrap-anywhere">{source.description}</p>
              </div>

              <div className="flex items-center gap-3">
                {source.state === "healthy" ? (
                  <CircleCheckBigIcon aria-hidden="true" className="size-4 shrink-0 rounded-sm bg-success text-success-foreground" />
                ) : (
                  <CircleAlertIcon aria-hidden="true" className="size-4 shrink-0 rounded-sm bg-warning text-warning-foreground" />
                )}
                <ChevronDownIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground transition group-open:rotate-180" />
              </div>
            </summary>

            <div className="grid gap-3 border-t border-border px-4 py-3 text-sm">
              <div className="flex flex-wrap gap-2">
                <Badge variant="outline">{source.mode}</Badge>
                <Badge variant="outline">Priority {source.priority}</Badge>
                {source.latestRunStatus ? (
                  <Badge variant="outline" className={source.latestRunStatus === "failed" ? getStateBadgeClassName("error") : undefined}>Last run: {source.latestRunStatus}</Badge>
                ) : null}
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl bg-muted text-foreground px-3 py-2.5">
                  <div className="text-xs uppercase tracking-wide text-muted-foreground">
                    Stored vacancies
                  </div>
                  <div className="mt-1 text-lg font-semibold">{source.vacancyCount}</div>
                </div>
                <div className="rounded-2xl bg-muted text-foreground px-3 py-2.5">
                  <div className="text-xs uppercase tracking-wide text-muted-foreground">
                    Last run
                  </div>
                  <div className="mt-1 text-sm font-medium">
                    {source.lastRunAt
                      ? formatDistanceToNow(source.lastRunAt, { addSuffix: true })
                      : "No runs yet"}
                  </div>
                </div>
                <div className="rounded-2xl bg-muted text-foreground px-3 py-2.5">
                  <div className="text-xs uppercase tracking-wide text-muted-foreground">
                    Last success
                  </div>
                  <div className="mt-1 text-sm font-medium">
                    {source.lastSuccessAt
                      ? formatDistanceToNow(source.lastSuccessAt, { addSuffix: true })
                      : "No successful runs yet"}
                  </div>
                </div>
              </div>

              <div className="space-y-2 text-muted-foreground wrap-anywhere">
                <div className="flex items-center gap-2">
                  <Clock3Icon aria-hidden="true" className="size-4" />
                  <span>
                    {source.lastRunAt
                      ? `Last run ${formatDistanceToNow(source.lastRunAt, { addSuffix: true })}`
                      : "No recorded runs yet"}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Link2Icon aria-hidden="true" className="size-4" />
                  <span>
                    {source.lastSuccessAt
                      ? `Last success ${formatDistanceToNow(source.lastSuccessAt, { addSuffix: true })}`
                      : "No successful runs yet"}
                  </span>
                </div>
                {source.latestErrorMessage ? (
                  <p className="rounded-2xl bg-warning px-3 py-2 text-warning-foreground">
                    Latest error: {source.latestErrorMessage}
                  </p>
                ) : null}
              </div>
            </div>
          </details>
        ))}
      </section>
    </div>
  );
}
