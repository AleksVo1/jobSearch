import { formatDistanceToNow } from "date-fns";

import { Badge } from "@/components/ui/badge";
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

function formatDuration(durationMs: number | null) {
  if (!durationMs || durationMs < 1000) {
    return durationMs ? `${durationMs} ms` : "n/a";
  }

  const seconds = Math.round(durationMs / 100) / 10;
  return `${seconds}s`;
}

export default async function ParserRunsPage() {
  const [runs, errors] = await Promise.all([
    listRecentParserRuns(),
    listRecentParserErrors(),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <section className="grid gap-4 xl:grid-cols-[1.3fr_0.7fr]">
        <Card className="border-none bg-[linear-gradient(135deg,#111827_0%,#1e3a8a_50%,#38bdf8_100%)] text-white ring-0">
          <CardHeader>
            <Badge variant="secondary">Parser runs</Badge>
            <CardTitle className="text-3xl">Recent sync executions and source failures</CardTitle>
            <CardDescription className="max-w-2xl text-white/78">
              Inspect the most recent cron executions, imported counts, and source-level errors without leaving the app.
            </CardDescription>
          </CardHeader>
        </Card>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
          <Card size="sm">
            <CardHeader>
              <CardTitle>Recent runs</CardTitle>
            </CardHeader>
            <CardContent className="text-3xl font-semibold">{runs.length}</CardContent>
          </Card>
          <Card size="sm">
            <CardHeader>
              <CardTitle>Recent errors</CardTitle>
            </CardHeader>
            <CardContent className="text-3xl font-semibold">{errors.length}</CardContent>
          </Card>
        </div>
      </section>

      <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Card>
          <CardHeader>
            <CardTitle>Run history</CardTitle>
            <CardDescription>
              Latest parser executions with per-run counters from Neon.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            {runs.length > 0 ? (
              runs.map((run) => (
                <div
                  key={run.id}
                  className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-2">
                      <div className="flex flex-wrap gap-2">
                        <Badge>{run.source}</Badge>
                        <Badge variant={getRunBadgeVariant(run.status)}>
                          {run.status}
                        </Badge>
                        <Badge variant="outline">{run.triggerType}</Badge>
                      </div>
                      <div className="text-sm text-muted-foreground">
                        Started {formatDistanceToNow(run.startedAt, { addSuffix: true })}
                      </div>
                    </div>

                    <div className="text-right text-sm text-muted-foreground">
                      Duration: {formatDuration(run.durationMs)}
                    </div>
                  </div>

                  <div className="mt-4 grid gap-3 sm:grid-cols-3 xl:grid-cols-6">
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
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Latest errors</CardTitle>
            <CardDescription>
              Source-level failures recorded by the parser pipeline.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            {errors.length > 0 ? (
              errors.map((error) => (
                <div
                  key={error.id}
                  className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-4"
                >
                  <div className="flex flex-wrap gap-2">
                    <Badge>{error.source}</Badge>
                    {error.code ? <Badge variant="outline">{error.code}</Badge> : null}
                    {error.retryable ? <Badge variant="outline">retryable</Badge> : null}
                  </div>
                  <p className="mt-3 text-sm text-slate-900">{error.message}</p>
                  <p className="mt-2 text-xs text-muted-foreground">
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
