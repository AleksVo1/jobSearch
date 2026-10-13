import { formatDistanceToNow } from "date-fns";
import Link from "next/link";
import { ChevronDownIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  listRecentParserErrors,
  listRecentParserRuns,
} from "@/server/services/source-monitoring-service";

export const dynamic = "force-dynamic";

function getRunBadgeVariant(status: string) {
  if (status === "success") return "secondary" as const;
  if (status === "failed") return "destructive" as const;
  return "outline" as const;
}

function getRunBadgeClassName(status: string) {
  if (status === "success") {
    return "bg-emerald-100 text-emerald-700 hover:bg-emerald-100";
  }

  return undefined;
}

function formatDuration(durationMs: number | null) {
  if (!durationMs || durationMs < 1000) {
    return durationMs ? `${durationMs} ms` : "n/a";
  }

  const seconds = Math.round(durationMs / 100) / 10;
  return `${seconds}s`;
}

export default async function ParserRunsPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = ((await searchParams) ?? {}) as Record<string, string | string[] | undefined>;
  const showAllRuns = params.runs === "all";
  const visibleRunLimit = 3;
  const fetchRunLimit = showAllRuns ? 20 : visibleRunLimit + 1;

  const [runs, errors] = await Promise.all([
    listRecentParserRuns(fetchRunLimit),
    listRecentParserErrors(),
  ]);
  const hasMoreRuns = !showAllRuns && runs.length > visibleRunLimit;
  const visibleRuns = showAllRuns ? runs : runs.slice(0, visibleRunLimit);

  return (
    <div className="flex flex-col gap-4">
      <section className="grid gap-4 xl:grid-cols-[1.3fr_0.7fr]">
        <Card className="border-none bg-[linear-gradient(135deg,#111827_0%,#1e3a8a_50%,#38bdf8_100%)] text-white ring-0">
          <CardHeader className="gap-2 px-5 py-5">
            <CardTitle className="text-2xl">Recent sync executions and source failures</CardTitle>
            <CardDescription className="max-w-2xl text-white/78">
              Inspect the most recent cron executions, imported counts, and source-level errors without leaving the app.
            </CardDescription>
          </CardHeader>
        </Card>

        <div className="grid grid-cols-2 gap-3 xl:grid-cols-1">
          <Card size="sm">
            <CardHeader className="px-4 pb-1 pt-3">
              <CardTitle>Visible runs</CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-3 text-2xl font-semibold">{visibleRuns.length}</CardContent>
          </Card>
          <Card size="sm">
            <CardHeader className="px-4 pb-1 pt-3">
              <CardTitle>Recent errors</CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-3 text-2xl font-semibold">{errors.length}</CardContent>
          </Card>
        </div>
      </section>

      <section className="grid gap-4">
        <Card>
          <CardHeader className="gap-1 px-5 py-4">
            <CardTitle>Run history</CardTitle>
            <CardDescription>
              Showing the latest {showAllRuns ? visibleRuns.length : Math.min(visibleRuns.length, 3)} parser executions.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2 px-5 pb-5">
            {visibleRuns.length > 0 ? (
              visibleRuns.map((run, index) => (
                <div
                  key={run.id}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap gap-2">
                        <Badge>{run.source}</Badge>
                        <Badge
                          variant={getRunBadgeVariant(run.status)}
                          className={getRunBadgeClassName(run.status)}
                        >
                          {run.status}
                        </Badge>
                        <Badge variant="outline">{run.triggerType}</Badge>
                        {!showAllRuns && index < 3 ? <Badge variant="outline">latest</Badge> : null}
                      </div>
                      <div className="text-sm text-muted-foreground">
                        Started {formatDistanceToNow(run.startedAt, { addSuffix: true })}
                      </div>
                    </div>

                    <div className="text-right text-sm text-muted-foreground">
                      Duration: {formatDuration(run.durationMs)}
                    </div>
                  </div>

                  <div className="mt-3 grid gap-2 sm:grid-cols-3 xl:grid-cols-6">
                    <Metric label="Fetched" value={run.fetchedCount} />
                    <Metric label="Accepted" value={run.acceptedCount} />
                    <Metric label="Created" value={run.createdCount} />
                    <Metric label="Updated" value={run.updatedCount} />
                    <Metric label="Duplicates" value={run.duplicateCount} />
                    <Metric label="Errors" value={run.errorCount} />
                  </div>
                </div>
              ))
            ) : (
              <EmptyCard
                title="No parser runs yet"
                description="Source sync executions will appear here after the first cron or manual run."
              />
            )}
            {hasMoreRuns ? (
              <div className="flex justify-center pt-1">
                <Link
                  href="/parser-runs?runs=all"
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  Load More
                </Link>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-4">
        <Card>
          <CardHeader className="gap-1 px-5 py-4">
            <CardTitle>Latest errors</CardTitle>
            <CardDescription>
              Collapsed by default to keep the page focused on run history.
            </CardDescription>
          </CardHeader>
          <CardContent className="px-5 pb-5">
            <details className="group rounded-xl border border-slate-200 bg-slate-50/60">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-2.5 text-sm font-medium text-slate-700">
                <span>
                  {errors.length > 0
                    ? `${errors.length} recent error${errors.length === 1 ? "" : "s"}`
                    : "No parser errors"}
                </span>
                <ChevronDownIcon className="size-4 text-slate-400 transition group-open:rotate-180" />
              </summary>
              <div className="grid gap-2 border-t border-slate-200 px-3 py-2.5">
                {errors.length > 0 ? (
                  errors.map((error) => (
                    <div
                      key={error.id}
                      className="rounded-xl border border-amber-200/70 bg-amber-50/70 px-3 py-3"
                    >
                      <div className="flex flex-wrap gap-2">
                        <Badge>{error.source}</Badge>
                        {error.code ? <Badge variant="outline">{error.code}</Badge> : null}
                        {error.retryable ? <Badge variant="outline">retryable</Badge> : null}
                      </div>
                      <p className="mt-2 text-sm text-slate-900">{error.message}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {formatDistanceToNow(error.occurredAt, { addSuffix: true })}
                      </p>
                    </div>
                  ))
                ) : (
                  <EmptyCard
                    title="No parser errors"
                    description="When a source fails, the latest error will be shown here."
                  />
                )}
              </div>
            </details>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl bg-white px-3 py-3 ring-1 ring-slate-200">
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-1 text-xl font-semibold">{value}</div>
    </div>
  );
}

function EmptyCard({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-6">
      <div className="text-base font-semibold">{title}</div>
      <p className="mt-2 text-sm text-muted-foreground">{description}</p>
    </div>
  );
}
