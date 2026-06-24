import Link from "next/link";
import {
  addWeeks,
  endOfWeek,
  format,
  differenceInCalendarDays,
  isAfter,
  startOfWeek,
  eachDayOfInterval,
} from "date-fns";
import { ArrowLeftIcon, ArrowRightIcon } from "lucide-react";

import { ApplicationActionButton } from "@/components/applications/application-action-button";
import { ApplicationsFilters } from "@/components/applications/applications-filters";
import { ManualApplicationButton } from "@/components/applications/manual-application-button";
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

function buildSelectedWeekActivity(
  items: Awaited<ReturnType<typeof listApplications>>,
  weekOffset: number
) {
  const now = new Date();
  const weekStart = startOfWeek(addWeeks(now, weekOffset), { weekStartsOn: 1 });
  const weekEnd = endOfWeek(weekStart, { weekStartsOn: 1 });
  const visibleWeekEnd = isAfter(weekEnd, now) ? now : weekEnd;
  const days = eachDayOfInterval({ start: weekStart, end: weekEnd }).map((day) => ({
    shortLabel: format(day, "EEE"),
    fullLabel: format(day, "dd MMM"),
    count: items.filter((item) => format(item.applicationDate, "yyyy-MM-dd") === format(day, "yyyy-MM-dd")).length,
    isFuture: isAfter(day, now),
  }));

  return {
    label: `${format(weekStart, "dd MMM")} - ${format(visibleWeekEnd, "dd MMM")}`,
    weekStart,
    weekEnd: visibleWeekEnd,
    days,
  };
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
  const weekOffset = Number.isFinite(Number(params.week))
    ? Math.min(0, Math.max(-52, Number(params.week)))
    : 0;
  const visibleLimit = Math.max(
    10,
    Number.isFinite(Number(params.visible))
      ? Number(params.visible)
      : 10
  );

  const buildUrl = ({
    nextVisibleLimit = visibleLimit,
    nextWeekOffset = weekOffset,
  }: {
    nextVisibleLimit?: number;
    nextWeekOffset?: number;
  }) => {
    const nextParams = new URLSearchParams();

    if (search) {
      nextParams.set("search", search);
    }
    if (status !== "all") {
      nextParams.set("status", status);
    }
    if (source !== "all") {
      nextParams.set("source", source);
    }
    if (workFormat !== "all") {
      nextParams.set("workFormat", workFormat);
    }
    if (nextWeekOffset !== 0) {
      nextParams.set("week", String(nextWeekOffset));
    }
    nextParams.set("visible", String(nextVisibleLimit));

    const query = nextParams.toString();
    return query ? `/applications?${query}` : "/applications";
  };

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
  const visibleApplications = filtered.slice(0, visibleLimit);
  const hasMore = filtered.length > visibleLimit;
  const kpis = buildKpis(filtered);
  const weeklyActivity = buildSelectedWeekActivity(filtered, weekOffset);
  const funnel = buildFunnel(filtered);
  const maxWeekly = Math.max(...weeklyActivity.days.map((item) => item.count), 1);
  const outcomeEntries = Object.entries(applicationStatusMeta).map(([key, meta]) => ({
    key: key as ApplicationResponseStatus,
    label: meta.label,
    className: meta.chartClassName,
    count: filtered.filter((item) => item.responseStatus === key).length,
  }));
  const totalOutcomes = outcomeEntries.reduce((sum, item) => sum + item.count, 0);

  if (allApplications.length === 0) {
    return (
      <div className="flex flex-col gap-6">
        <section className="grid gap-4 xl:grid-cols-[1.35fr_0.65fr]">
          <Card className="border-none bg-[linear-gradient(135deg,#082f49_0%,#0f766e_55%,#d1fae5_100%)] text-white ring-0">
            <CardHeader className="gap-4">
              <div>
                <Badge variant="secondary">Applications</Badge>
                <CardTitle className="mt-3 text-3xl">Applications</CardTitle>
                <CardDescription className="max-w-2xl text-white/80">
                  Keep your job applications in one place, follow recruiter responses, and stay on top of every next step.
                </CardDescription>
              </div>
            </CardHeader>
          </Card>
        </section>

        <EmptyState
          title="No applications tracked yet"
          description="Mark a vacancy as applied after submitting your application externally. You’ll be able to track response dates, statuses, and job-search statistics here."
          action={<div className="flex flex-wrap gap-2"><ManualApplicationButton /><Link href="/vacancies" className={buttonVariants({ size: "sm" })}>Open Job Feed</Link></div>}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="grid gap-4 xl:grid-cols-[1.35fr_0.65fr]">
        <Card className="border-none bg-[linear-gradient(135deg,#082f49_0%,#0f766e_55%,#d1fae5_100%)] text-white ring-0">
          <CardHeader className="gap-4">
            <div>
              <Badge variant="secondary">Applications</Badge>
              <CardTitle className="mt-3 text-3xl">Applications</CardTitle>
              <CardDescription className="max-w-2xl text-white/80">
                Keep your job applications in one place, follow recruiter responses, and stay on top of every next step.
              </CardDescription>
            </div>
          </CardHeader>
        </Card>
      </section>

      <section className="grid grid-cols-3 gap-2 xl:grid-cols-6">
        <Card size="sm"><CardHeader className="px-2.5 pb-0.5 pt-2.5"><CardTitle className="text-[0.58rem] uppercase tracking-[0.14em] text-slate-500">Sent</CardTitle></CardHeader><CardContent className="px-2.5 pb-2.5 text-base font-semibold sm:text-lg">{kpis.applicationsSent}</CardContent></Card>
        <Card size="sm"><CardHeader className="px-2.5 pb-0.5 pt-2.5"><CardTitle className="text-[0.58rem] uppercase tracking-[0.14em] text-slate-500">Replies</CardTitle></CardHeader><CardContent className="px-2.5 pb-2.5 text-base font-semibold sm:text-lg">{kpis.repliesReceived}</CardContent></Card>
        <Card size="sm"><CardHeader className="px-2.5 pb-0.5 pt-2.5"><CardTitle className="text-[0.58rem] uppercase tracking-[0.14em] text-slate-500">Rate</CardTitle></CardHeader><CardContent className="px-2.5 pb-2.5 text-base font-semibold sm:text-lg">{kpis.responseRate}%</CardContent></Card>
        <Card size="sm"><CardHeader className="px-2.5 pb-0.5 pt-2.5"><CardTitle className="text-[0.58rem] uppercase tracking-[0.14em] text-slate-500">Interviews</CardTitle></CardHeader><CardContent className="px-2.5 pb-2.5 text-base font-semibold sm:text-lg">{kpis.interviews}</CardContent></Card>
        <Card size="sm"><CardHeader className="px-2.5 pb-0.5 pt-2.5"><CardTitle className="text-[0.58rem] uppercase tracking-[0.14em] text-slate-500">Offers</CardTitle></CardHeader><CardContent className="px-2.5 pb-2.5 text-base font-semibold sm:text-lg">{kpis.offers}</CardContent></Card>
        <Card size="sm"><CardHeader className="px-2.5 pb-0.5 pt-2.5"><CardTitle className="text-[0.58rem] uppercase tracking-[0.14em] text-slate-500">Average</CardTitle></CardHeader><CardContent className="px-2.5 pb-2.5 text-base font-semibold sm:text-lg">{kpis.averageResponseTime ? `${kpis.averageResponseTime}d` : "—"}</CardContent></Card>
      </section>

      <section className="grid gap-4 xl:grid-cols-3">
        <Card>
          <CardHeader className="gap-3">
            <div className="flex items-start justify-between gap-3">
              <Link
                href={buildUrl({ nextWeekOffset: weekOffset - 1 })}
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                <ArrowLeftIcon data-icon="inline-start" />
                Previous
              </Link>
              <Link
                href={buildUrl({ nextWeekOffset: Math.min(weekOffset + 1, 0) })}
                aria-disabled={weekOffset >= 0}
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                Next
                <ArrowRightIcon data-icon="inline-end" />
              </Link>
            </div>
            <div>
              <CardTitle>Applications Sent Over Time</CardTitle>
              <CardDescription>{weeklyActivity.label}</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="flex items-end gap-3">
            {weeklyActivity.days.map((item) => (
              <div key={item.fullLabel} className="flex flex-1 flex-col items-center gap-2">
                <div className="flex h-40 w-full items-end rounded-2xl bg-slate-100 p-2">
                  <div
                    className="w-full rounded-xl bg-slate-900"
                    style={{ height: `${item.isFuture ? 0 : Math.max((item.count / maxWeekly) * 100, item.count > 0 ? 12 : 0)}%` }}
                  />
                </div>
                <div className="text-center text-xs text-slate-600">
                  <div className="font-medium text-slate-900">{item.isFuture ? "—" : item.count}</div>
                  <div>{item.shortLabel}</div>
                  <div>{item.fullLabel}</div>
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
            <div className="group relative">
              <div className="pointer-events-none absolute left-1/2 top-full z-20 mt-2 hidden -translate-x-1/2 rounded-lg bg-slate-950 px-2.5 py-1.5 text-xs text-white shadow-lg group-hover:block" id="outcome-tooltip">
                Hover a segment to see the status
              </div>
              <div className="flex h-4 overflow-hidden rounded-full bg-slate-100">
              {outcomeEntries.map((item) => (
                <div key={item.key} className="group/segment relative" style={{ width: `${totalOutcomes > 0 ? (item.count / totalOutcomes) * 100 : 0}%` }}>
                  <div
                    className={`${item.className} h-4 w-full cursor-pointer`}
                    aria-label={item.label}
                  />
                  <div className="pointer-events-none absolute left-1/2 top-full z-30 mt-2 hidden -translate-x-1/2 whitespace-nowrap rounded-lg bg-slate-950 px-2.5 py-1.5 text-xs text-white shadow-lg group-hover/segment:block">
                    {item.label}
                  </div>
                </div>
              ))}
              </div>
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

      <ApplicationsFilters
        search={search}
        status={status}
        source={source}
        workFormat={workFormat}
      />

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Applications Table</CardTitle>
            <CardDescription>Edit or remove applications manually at any time.</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          {filtered.length > 0 ? (
            <>
              <div className="mb-4 flex justify-end">
                <ManualApplicationButton />
              </div>
              <div className="overflow-hidden rounded-2xl border border-slate-200">
                <div className="overflow-x-auto">
                  <table className="min-w-full border-collapse text-sm">
                    <thead>
                      <tr className="bg-slate-50 text-left text-slate-900">
                        <th className="border-b border-r border-slate-200 px-3 py-3 font-semibold">Job Title</th>
                        <th className="border-b border-r border-slate-200 px-3 py-3 font-semibold">Company</th>
                        <th className="border-b border-r border-slate-200 px-3 py-3 font-semibold">Source</th>
                        <th className="border-b border-r border-slate-200 px-3 py-3 font-semibold">Resume Match</th>
                        <th className="border-b border-r border-slate-200 px-3 py-3 font-semibold">Application Date</th>
                        <th className="border-b border-r border-slate-200 px-3 py-3 font-semibold">Response Status</th>
                        <th className="border-b border-r border-slate-200 px-3 py-3 font-semibold">Response Date</th>
                        <th className="border-b border-r border-slate-200 px-3 py-3 font-semibold">Notes</th>
                        <th className="border-b border-slate-200 px-3 py-3 font-semibold">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleApplications.map((item) => {
                        const match = matches.get(item.vacancyId);
                        return (
                          <tr key={item.id} className="align-top">
                            <td className="border-b border-r border-slate-200 px-3 py-3 font-medium text-slate-900">
                              <a
                                href={item.vacancy.vacancyUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="transition hover:text-slate-700 hover:underline"
                              >
                                {item.vacancy.title}
                              </a>
                            </td>
                            <td className="border-b border-r border-slate-200 px-3 py-3 text-slate-600">{item.vacancy.companyName}</td>
                            <td className="border-b border-r border-slate-200 px-3 py-3 text-slate-600">{formatSource(item.vacancy.source)}</td>
                            <td className="border-b border-r border-slate-200 px-3 py-3 text-slate-600">{match ? `${match.matchPercentage}%` : "—"}</td>
                            <td className="border-b border-r border-slate-200 px-3 py-3 text-slate-600">{format(item.applicationDate, "dd MMM yyyy")}</td>
                            <td className="border-b border-r border-slate-200 px-3 py-3"><ApplicationStatusBadge status={item.responseStatus} /></td>
                            <td className="border-b border-r border-slate-200 px-3 py-3 text-slate-600">{item.responseDate ? format(item.responseDate, "dd MMM yyyy") : "—"}</td>
                            <td className="max-w-[240px] border-b border-r border-slate-200 px-3 py-3 text-slate-600">{item.notes?.trim() || "—"}</td>
                            <td className="border-b border-slate-200 px-3 py-3">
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
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
              {hasMore ? (
                <div className="flex justify-center pt-4">
                  <Link
                    href={buildUrl({ nextVisibleLimit: visibleLimit + 10 })}
                    className={buttonVariants({ variant: "outline" })}
                  >
                    Load more
                  </Link>
                </div>
              ) : null}
            </>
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
