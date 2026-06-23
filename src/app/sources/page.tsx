import { formatDistanceToNow } from "date-fns";
import {
  ChevronDownIcon,
  CircleAlertIcon,
  CircleCheckBigIcon,
  Clock3Icon,
  Link2Icon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { listSourceStatuses } from "@/server/services/source-monitoring-service";

export const dynamic = "force-dynamic";

function getStateBadgeVariant(state: string) {
  if (state === "healthy") return "secondary" as const;
  if (state === "error") return "destructive" as const;
  return "outline" as const;
}

function getStateBadgeClassName(state: string) {
  if (state === "healthy") {
    return "bg-emerald-100 text-emerald-700 hover:bg-emerald-100";
  }

  return undefined;
}

export default async function SourcesPage() {
  const sources = await listSourceStatuses();
  const healthyCount = sources.filter((item) => item.state === "healthy").length;

  return (
    <div className="flex flex-col gap-6">
      <section className="grid gap-4 xl:grid-cols-[1.3fr_0.7fr]">
        <Card className="border-none bg-[linear-gradient(135deg,#082f49_0%,#155e75_48%,#67e8f9_100%)] text-white ring-0">
          <CardHeader>
            <Badge variant="secondary">Sources</Badge>
            <CardTitle className="text-3xl">Connector health and feed coverage</CardTitle>
            <CardDescription className="max-w-2xl text-white/78">
              Track which vacancy sources are configured, when they last ran, and how much feed coverage they currently contribute.
            </CardDescription>
          </CardHeader>
        </Card>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
          <Card size="sm">
            <CardHeader>
              <CardTitle>Healthy sources</CardTitle>
            </CardHeader>
            <CardContent className="text-3xl font-semibold">{healthyCount}</CardContent>
          </Card>
          <Card size="sm">
            <CardHeader>
              <CardTitle>Total sources</CardTitle>
            </CardHeader>
            <CardContent className="text-3xl font-semibold">{sources.length}</CardContent>
          </Card>
        </div>
      </section>

      <section className="grid gap-3">
        {sources.map((source) => (
          <details
            key={source.source}
            className="group rounded-xl border border-slate-200 bg-white shadow-sm"
          >
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge>{source.name}</Badge>
                  <Badge
                    variant={getStateBadgeVariant(source.state)}
                    className={getStateBadgeClassName(source.state)}
                  >
                    {source.state}
                  </Badge>
                  <Badge variant={source.configured ? "secondary" : "outline"}>
                    {source.configured ? "configured" : "not configured"}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">{source.description}</p>
              </div>

              <div className="flex items-center gap-3">
                {source.state === "healthy" ? (
                  <CircleCheckBigIcon className="size-4 shrink-0 text-emerald-600" />
                ) : (
                  <CircleAlertIcon className="size-4 shrink-0 text-amber-600" />
                )}
                <ChevronDownIcon className="size-4 shrink-0 text-slate-400 transition group-open:rotate-180" />
              </div>
            </summary>

            <div className="grid gap-3 border-t border-slate-200 px-4 py-3 text-sm">
              <div className="flex flex-wrap gap-2">
                <Badge variant="outline">{source.mode}</Badge>
                <Badge variant="outline">Priority {source.priority}</Badge>
                {source.latestRunStatus ? (
                  <Badge variant="outline">Last run: {source.latestRunStatus}</Badge>
                ) : null}
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg bg-slate-50 px-3 py-2.5">
                  <div className="text-xs uppercase tracking-wide text-muted-foreground">
                    Stored vacancies
                  </div>
                  <div className="mt-1 text-lg font-semibold">{source.vacancyCount}</div>
                </div>
                <div className="rounded-lg bg-slate-50 px-3 py-2.5">
                  <div className="text-xs uppercase tracking-wide text-muted-foreground">
                    Last run
                  </div>
                  <div className="mt-1 text-sm font-medium">
                    {source.lastRunAt
                      ? formatDistanceToNow(source.lastRunAt, { addSuffix: true })
                      : "No runs yet"}
                  </div>
                </div>
                <div className="rounded-lg bg-slate-50 px-3 py-2.5">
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

              <div className="space-y-2 text-muted-foreground">
                <div className="flex items-center gap-2">
                  <Clock3Icon className="size-4" />
                  <span>
                    {source.lastRunAt
                      ? `Last run ${formatDistanceToNow(source.lastRunAt, { addSuffix: true })}`
                      : "No recorded runs yet"}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Link2Icon className="size-4" />
                  <span>
                    {source.lastSuccessAt
                      ? `Last success ${formatDistanceToNow(source.lastSuccessAt, { addSuffix: true })}`
                      : "No successful runs yet"}
                  </span>
                </div>
                {source.latestErrorMessage ? (
                  <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-900">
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
