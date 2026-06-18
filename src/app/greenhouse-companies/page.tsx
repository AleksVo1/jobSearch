import { formatDistanceToNow } from "date-fns";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getConfiguredGreenhouseBoards } from "@/server/connectors/greenhouse/client";
import { listSourceStatuses } from "@/server/services/source-monitoring-service";

export const dynamic = "force-dynamic";

function readConfiguredBoards() {
  try {
    return getConfiguredGreenhouseBoards();
  } catch {
    return [];
  }
}

export default async function GreenhouseCompaniesPage() {
  const [boards, statuses] = await Promise.all([
    Promise.resolve(readConfiguredBoards()),
    listSourceStatuses(),
  ]);
  const greenhouse = statuses.find((item) => item.source === "greenhouse") ?? null;

  return (
    <div className="flex flex-col gap-6">
      <section className="grid gap-4 xl:grid-cols-[1.3fr_0.7fr]">
        <Card className="border-none bg-[linear-gradient(135deg,#052e16_0%,#15803d_50%,#86efac_100%)] text-white ring-0">
          <CardHeader>
            <Badge variant="secondary">Greenhouse boards</Badge>
            <CardTitle className="text-3xl">Configured employer boards for direct vacancy sync</CardTitle>
            <CardDescription className="max-w-2xl text-white/78">
              Greenhouse stays the highest-priority source because it pulls jobs directly from employer boards instead of aggregators.
            </CardDescription>
          </CardHeader>
        </Card>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
          <Card size="sm">
            <CardHeader>
              <CardTitle>Configured boards</CardTitle>
            </CardHeader>
            <CardContent className="text-3xl font-semibold">{boards.length}</CardContent>
          </Card>
          <Card size="sm">
            <CardHeader>
              <CardTitle>Last success</CardTitle>
            </CardHeader>
            <CardContent className="text-sm font-medium">
              {greenhouse?.lastSuccessAt
                ? formatDistanceToNow(greenhouse.lastSuccessAt, { addSuffix: true })
                : "No successful sync yet"}
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="grid gap-4">
        {boards.length > 0 ? (
          boards.map((board) => (
            <Card key={board.token} className="border-none shadow-sm ring-1 ring-slate-200/80">
              <CardHeader>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge>Greenhouse</Badge>
                  <Badge variant="outline">{board.companyName ?? board.token}</Badge>
                </div>
                <CardTitle className="text-xl">{board.companyName ?? "Unnamed board"}</CardTitle>
                <CardDescription>
                  Token: <span className="font-mono text-xs">{board.token}</span>
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-3 text-sm text-muted-foreground sm:grid-cols-3">
                <div className="rounded-xl bg-slate-50 px-3 py-3">
                  <div className="text-xs uppercase tracking-wide">Source priority</div>
                  <div className="mt-1 text-lg font-semibold text-slate-950">1</div>
                </div>
                <div className="rounded-xl bg-slate-50 px-3 py-3">
                  <div className="text-xs uppercase tracking-wide">Sync mode</div>
                  <div className="mt-1 text-lg font-semibold text-slate-950">direct board API</div>
                </div>
                <div className="rounded-xl bg-slate-50 px-3 py-3">
                  <div className="text-xs uppercase tracking-wide">Cron endpoint</div>
                  <div className="mt-1 text-lg font-semibold text-slate-950">/api/cron/greenhouse</div>
                </div>
              </CardContent>
            </Card>
          ))
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>No Greenhouse boards configured</CardTitle>
              <CardDescription>
                Add `GREENHOUSE_BOARDS` to the environment to enable direct employer sync.
              </CardDescription>
            </CardHeader>
          </Card>
        )}
      </section>
    </div>
  );
}
