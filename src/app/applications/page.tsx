import Link from "next/link";
import { format, differenceInCalendarDays, startOfWeek, subWeeks } from "date-fns";

import { ApplicationActionButton } from "@/components/applications/application-action-button";
import { ApplicationStatusBadge } from "@/components/applications/application-status-badge";
import { EmptyState } from "@/components/common/empty-state";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  applicationStatusMeta,
  type ApplicationResponseStatus,
} from "@/features/applications/constants";
import { listApplications } from "@/server/services/application-service";
import { listCachedResumeMatchesForVacancies } from "@/server/services/resume-match-service";

export const dynamic = "force-dynamic";

function formatSource(source: string) {
  switch (source) {
    case "djinni":
      return "Djinni";
    case "dou":
      return "DOU";
    case "jooble":
      return "Jooble";
    default:
      return source;
  }
}

function formatWorkFormat(value: string) {
  switch (value) {
    case "remote":
      return "Remote";
    case "hybrid":
      return "Hybrid";
    case "office":
      return "Office";
    default:
      return "Not specified";
  }
}

function buildKpis(items: Awaited<ReturnType<typeof listApplications>>) {
  const applicationsSent = items.length;
  const repliesReceived = items.filter((item) => item.responseStatus !== "no_response").length;
  const interviews = items.filter((item) => ["interview_scheduled", "test_task", "offer"].includes(item.responseStatus)).length;
  const offers = items.filter((item) => item.responseStatus === "offer").length;
  const responseRate = applicationsSent > 0 ? Math.round((repliesReceived / applicationsSent) * 100) : 0;

  const responseTimes = items
    .filter((item) => item.responseDate)
    .map((item) => differenceInCalendarDays(item.responseDate!, item.applicationDate))
    .filter((value) => Number.isFinite(value) && value >= 0);

  const averageResponseTime =
    responseTimes.length > 0
      ? (responseTimes.reduce((sum, value) => sum + value, 0) / responseTimes.length).toFixed(1)
      : null;

  return {
    applicationsSent,
    repliesReceived,
    interviews,
    offers,
    responseRate,
    averageResponseTime,
  };
}

function buildWeeklyActivity(items: Awaited<ReturnType<typeof listApplications>>) {
  const startPoints = Array.from({ length: 6 }, (_, index) =>
    startOfWeek(subWeeks(new Date(), 5 - index), { weekStartsOn: 1 })
  );

  return startPoints.map((start) => {
    const end = new Date(start);
    end.setDate(end.getDate() + 6);

    return {
      label: format(start, "dd MMM"),
      count: items.filter((item) => item.applicationDate >= start && item.applicationDate <= end).length,
    };
  });
}

function buildFunnel(items: Awaited<ReturnType<typeof listApplications>>) {
  return [
    { label: "Applications Sent", count: items.length },
    {
      label: "Replies Received",
      count: items.filter((item) => item.responseStatus !== "no_response").length,
    },
    {
      label: "Screenings",
      count: items.filter((item) => ["screening", "interview_scheduled", "test_task", "offer"].includes(item.responseStatus)).length,
    },
    {
      label: "Interviews",
      count: items.filter((item) => ["interview_scheduled", "test_task", "offer"].includes(item.responseStatus)).length,
    },
    {
      label: "Test Tasks",
      count: items.filter((item) => ["test_task", "offer"].includes(item.responseStatus)).length,
    },
    {
      label: "Offers",
      count: items.filter((item) => item.responseStatus === "offer").length,
    },
  ];
}

export default async function ApplicationsPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = ((await searchParams) ?? {}) as Record<string, string | string[] | undefined>;
  const search = typeof params.search === "string" ? params.search.trim().toLowerCase() : "";
  const status = typeof params.status === "string" ? params.status : "all";
  const source = typeof params.source === "string" ? params.source : "all";
  const workFormat = typeof params.workFormat === "string" ? params.workFormat : "all";

  const allApplications = await listApplications();
  const filtered = allApplications.filter((item) => {
    if (
      search &&
      !`${item.vacancy.title} ${item.vacancy.companyName}`.toLowerCase().includes(search)
    ) {
      return false;
    }

    if (status !== "all" && item.responseStatus !== status) {
      return false;
    }

    if (source !== "all" && item.vacancy.source !== source) {
      return false;
    }

    if (workFormat !== "all" && item.vacancy.workFormat !== workFormat) {
      return false;
    }

    return true;
  });

  const matches = await listCachedResumeMatchesForVacancies(filtered.map((item) => item.vacancy));
  const kpis = buildKpis(filtered);
  const weeklyActivity = buildWeeklyActivity(filtered);
  const funnel = buildFunnel(filtered);
  const maxWeekly = Math.max(...weeklyActivity.map((item) => item.count), 1);
  const outcomeEntries = Object.entries(applicationStatusMeta).map(([key, meta]) => ({
    key: key as ApplicationResponseStatus,
    label: meta.label,
    className: meta.chartClassName,
    count: filtered.filter((item) => item.responseStatus === key).length,
  }));
  const totalOutcomes = outcomeEntries.reduce((sum, item) => sum + item.count, 0);

  const queryWithout = (next: Record<string, string>) => {
    const query = new URLSearchParams();
    if (next.search) query.set("search", next.search);
    if (next.status && next.status !== "all") query.set("status", next.status);
    if (next.source && next.source !== "all") query.set("source", next.source);
    if (next.workFormat && next.workFormat !== "all") query.set("workFormat", next.workFormat);
    const value = query.toString();
    return value ? `/applications?${value}` : "/applications";
  };

  if (allApplications.length === 0) {
    return (
      <div className="flex flex-col gap-6">
        <section className="grid gap-4 xl:grid-cols-[1.35fr_0.65fr]">
          <Card className="border-none bg-[linear-gradient(135deg,#082f49_0%,#0f766e_55%,#d1fae5_100%)] text-white ring-0">
            <CardHeader>
              <Badge variant="secondary">Applications</Badge>
              <CardTitle className="text-3xl">Applications</CardTitle>
              <CardDescription className="max-w-2xl text-white/80">
                Track submitted applications, responses, and hiring progress manually.
              </CardDescription>
            </CardHeader>
          </Card>
        </section>

        <EmptyState
          title="No applications tracked yet"
          description="Mark a vacancy as applied after submitting your application externally. You’ll be able to track response dates, statuses, and job-search statistics here."
          action={<Link href="/vacancies" className={buttonVariants({ size: "sm" })}>Open Job Feed</Link>}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="grid gap-4 xl:grid-cols-[1.35fr_0.65fr]">
        <Card className="border-none bg-[linear-gradient(135deg,#082f49_0%,#0f766e_55%,#d1fae5_100%)] text-white ring-0">
          <CardHeader>
            <Badge variant="secondary">Applications</Badge>
            <CardTitle className="text-3xl">Applications</CardTitle>
            <CardDescription className="max-w-2xl text-white/80">
              Track submitted applications, responses, and hiring progress manually.
            </CardDescription>
          </CardHeader>
        </Card>
      </section>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-6">
        <Card size="sm"><CardHeader><CardTitle>Applications Sent</CardTitle></CardHeader><CardContent className="text-3xl font-semibold">{kpis.applicationsSent}</CardContent></Card>
        <Card size="sm"><CardHeader><CardTitle>Replies Received</CardTitle></CardHeader><CardContent className="text-3xl font-semibold">{kpis.repliesReceived}</CardContent></Card>
        <Card size="sm"><CardHeader><CardTitle>Response Rate</CardTitle></CardHeader><CardContent className="text-3xl font-semibold">{kpis.responseRate}%</CardContent></Card>
        <Card size="sm"><CardHeader><CardTitle>Interviews</CardTitle></CardHeader><CardContent className="text-3xl font-semibold">{kpis.interviews}</CardContent></Card>
        <Card size="sm"><CardHeader><CardTitle>Offers</CardTitle></CardHeader><CardContent className="text-3xl font-semibold">{kpis.offers}</CardContent></Card>
        <Card size="sm"><CardHeader><CardTitle>Average Response Time</CardTitle></CardHeader><CardContent className="text-3xl font-semibold">{kpis.averageResponseTime ? `${kpis.averageResponseTime}d` : "—"}</CardContent></Card>
      </section>

      <section className="grid gap-4 xl:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Applications Sent Over Time</CardTitle>
          </CardHeader>
          <CardContent className="flex items-end gap-3">
            {weeklyActivity.map((item) => (
              <div key={item.label} className="flex flex-1 flex-col items-center gap-2">
                <div className="flex h-40 w-full items-end rounded-2xl bg-slate-100 p-2">
                  <div
                    className="w-full rounded-xl bg-slate-900"
                    style={{ height: `${Math.max((item.count / maxWeekly) * 100, item.count > 0 ? 12 : 0)}%` }}
                  />
                </div>
                <div className="text-center text-xs text-slate-600">
                  <div className="font-medium text-slate-900">{item.count}</div>
                  <div>{item.label}</div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Application Outcomes</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex h-4 overflow-hidden rounded-full bg-slate-100">
              {outcomeEntries.map((item) => (
                <div
                  key={item.key}
                  className={item.className}
                  style={{ width: `${totalOutcomes > 0 ? (item.count / totalOutcomes) * 100 : 0}%` }}
                />
              ))}
            </div>
            <div className="grid gap-2 text-sm">
              {outcomeEntries.map((item) => (
                <div key={item.key} className="flex items-center justify-between rounded-2xl bg-slate-50 px-3 py-2">
                  <div className="flex items-center gap-2">
                    <span className={`block size-2.5 rounded-full ${item.className}`} />
                    <span>{item.label}</span>
                  </div>
                  <span className="font-medium text-slate-900">{item.count}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Hiring Funnel</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {funnel.map((item, index) => (
              <div key={item.label} className="space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-600">{item.label}</span>
                  <span className="font-medium text-slate-900">{item.count}</span>
                </div>
                <div className="h-3 rounded-full bg-slate-100">
                  <div
                    className={`h-3 rounded-full ${index === 0 ? "bg-slate-900" : index === funnel.length - 1 ? "bg-emerald-500" : "bg-sky-500"}`}
                    style={{ width: `${funnel[0].count > 0 ? (item.count / funnel[0].count) * 100 : 0}%` }}
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Filters</CardTitle>
          <CardDescription>Search by company, status, source, or work format.</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="grid gap-3 lg:grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,1fr))]" action="/applications">
            <input
              type="search"
              name="search"
              defaultValue={search}
              placeholder="Search by title or company"
              className="h-10 rounded-xl border border-slate-200 px-3 outline-none focus:border-slate-400"
            />
            <select name="status" defaultValue={status} className="h-10 rounded-xl border border-slate-200 bg-white px-3 outline-none focus:border-slate-400">
              <option value="all">All statuses</option>
              {Object.entries(applicationStatusMeta).map(([key, meta]) => (
                <option key={key} value={key}>{meta.label}</option>
              ))}
            </select>
            <select name="source" defaultValue={source} className="h-10 rounded-xl border border-slate-200 bg-white px-3 outline-none focus:border-slate-400">
              <option value="all">All sources</option>
              <option value="djinni">Djinni</option>
              <option value="dou">DOU</option>
              <option value="jooble">Jooble</option>
            </select>
            <select name="workFormat" defaultValue={workFormat} className="h-10 rounded-xl border border-slate-200 bg-white px-3 outline-none focus:border-slate-400">
              <option value="all">All formats</option>
              <option value="remote">Remote</option>
              <option value="hybrid">Hybrid</option>
              <option value="office">Office</option>
            </select>
          </form>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href={queryWithout({ search, status, source, workFormat })} className={buttonVariants({ size: "sm" })}>Apply Filters</Link>
            <Link href="/applications" className={buttonVariants({ variant: "outline", size: "sm" })}>Clear Filters</Link>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Applications Table</CardTitle>
          <CardDescription>Track submitted jobs, responses, and hiring progress.</CardDescription>
        </CardHeader>
        <CardContent>
          {filtered.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-slate-500">
                    <th className="px-3 py-3 font-medium">Job Title</th>
                    <th className="px-3 py-3 font-medium">Company</th>
                    <th className="px-3 py-3 font-medium">Source</th>
                    <th className="px-3 py-3 font-medium">Resume Match</th>
                    <th className="px-3 py-3 font-medium">Work Format</th>
                    <th className="px-3 py-3 font-medium">Application Date</th>
                    <th className="px-3 py-3 font-medium">Response Status</th>
                    <th className="px-3 py-3 font-medium">Response Date</th>
                    <th className="px-3 py-3 font-medium">Notes</th>
                    <th className="px-3 py-3 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((item) => {
                    const match = matches.get(item.vacancyId);
                    return (
                      <tr key={item.id} className="border-b border-slate-100 align-top">
                        <td className="px-3 py-3 font-medium text-slate-900">{item.vacancy.title}</td>
                        <td className="px-3 py-3 text-slate-600">{item.vacancy.companyName}</td>
                        <td className="px-3 py-3 text-slate-600">{formatSource(item.vacancy.source)}</td>
                        <td className="px-3 py-3 text-slate-600">{match ? `${match.matchPercentage}%` : "—"}</td>
                        <td className="px-3 py-3 text-slate-600">{formatWorkFormat(item.vacancy.workFormat)}</td>
                        <td className="px-3 py-3 text-slate-600">{format(item.applicationDate, "dd MMM yyyy")}</td>
                        <td className="px-3 py-3"><ApplicationStatusBadge status={item.responseStatus} /></td>
                        <td className="px-3 py-3 text-slate-600">{item.responseDate ? format(item.responseDate, "dd MMM yyyy") : "—"}</td>
                        <td className="max-w-[240px] px-3 py-3 text-slate-600">{item.notes?.trim() || "—"}</td>
                        <td className="px-3 py-3">
                          <div className="flex flex-wrap gap-2">
                            <ApplicationActionButton
                              vacancyId={item.vacancyId}
                              editLabel="Edit"
                              application={{
                                vacancyId: item.vacancyId,
                                applicationDate: item.applicationDate.toISOString(),
                                responseStatus: item.responseStatus,
                                responseDate: item.responseDate?.toISOString() ?? null,
                                notes: item.notes,
                              }}
                            />
                            <Link href={`/vacancies/${item.vacancyId}`} className={buttonVariants({ variant: "outline", size: "sm" })}>Open Vacancy</Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              title="No applications found"
              description="Try changing your filters or clearing the search query to see more tracked applications."
              action={<Link href="/applications" className={buttonVariants({ variant: "outline", size: "sm" })}>Clear Filters</Link>}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
