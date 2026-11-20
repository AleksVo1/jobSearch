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
import { ArrowLeftIcon, ArrowRightIcon, MoreHorizontalIcon } from "lucide-react";

import { ApplicationPipelineDiagnostics } from "@/components/applications/application-pipeline-diagnostics";
import { ApplicationActionButton } from "@/components/applications/application-action-button";
import { ApplicationsFilters } from "@/components/applications/applications-filters";
import { ManualApplicationButton } from "@/components/applications/manual-application-button";
import { ApplicationStatusBadge } from "@/components/applications/application-status-badge";
import { EmptyState } from "@/components/common/empty-state";
import { PageIntro } from "@/components/common/page-intro";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  applicationStatusMeta,
  type ApplicationResponseStatus,
} from "@/features/applications/constants";
import { listApplications } from "@/server/services/application-service";
import { listCachedResumeMatchesForVacancies } from "@/server/services/resume-match-service";

export const dynamic = "force-dynamic";

function formatSource(source: string, manual = false) {
  if (manual) return "Manually added";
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
  const eligible = items.filter(item => item.responseStatus !== "withdrawn");
  const repliesReceived = eligible.filter((item) => item.responseStatus !== "no_response").length;
  const interviews = items.filter((item) => item.responseStatus === "interview_scheduled").length;
  const offers = items.filter((item) => item.responseStatus === "offer").length;
  const responseRate = eligible.length > 0 ? Math.round((repliesReceived / eligible.length) * 100) : null;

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

    const manual = !!item.vacancy.sourcePayload && typeof item.vacancy.sourcePayload === "object" && "kind" in item.vacancy.sourcePayload && item.vacancy.sourcePayload.kind === "manual_application";
    if (source !== "all" && (source === "manual" ? !manual : manual || item.vacancy.source !== source)) return false;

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
      <div className="flex min-w-0 flex-col gap-6">
        <PageIntro title="Applications" description="Track application status, recruiter replies, and planned follow-ups." />

        <ApplicationPipelineDiagnostics />
        <EmptyState
          title="No applications tracked yet"
          description="After applying on the employer’s site, mark the vacancy as applied here to track responses, statuses, and search progress."
          action={<div className="flex flex-wrap gap-2"><ManualApplicationButton /><Link href="/vacancies" className={buttonVariants({ size: "sm" })}>Browse Vacancies</Link></div>}
        />
      </div>
    );
  }

  return (
    <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_280px]">
      <PageIntro className="xl:order-1 xl:col-span-2" title="Applications" description="Track application status, recruiter replies, interviews, and planned follow-ups." />

      <section className="grid grid-cols-3 gap-2 xl:order-2 xl:col-span-2 xl:grid-cols-6">
        <Card size="sm"><CardHeader className="px-3 pb-0.5 pt-3"><CardTitle className="text-xs text-muted-foreground">Sent</CardTitle></CardHeader><CardContent className="px-3 pb-3 text-lg font-medium">{kpis.applicationsSent}</CardContent></Card>
        <Card size="sm"><CardHeader className="px-3 pb-0.5 pt-3"><CardTitle className="text-xs text-muted-foreground">Replies</CardTitle></CardHeader><CardContent className="px-3 pb-3 text-lg font-medium">{kpis.repliesReceived}</CardContent></Card>
        <Card size="sm"><CardHeader className="px-3 pb-0.5 pt-3"><CardTitle className="text-xs text-muted-foreground">Response rate</CardTitle></CardHeader><CardContent className="px-3 pb-3 text-lg font-medium">{kpis.responseRate === null ? "—" : `${kpis.responseRate}%`}</CardContent></Card>
        <Card size="sm"><CardHeader className="px-3 pb-0.5 pt-3"><CardTitle className="text-xs text-muted-foreground">Interviews</CardTitle></CardHeader><CardContent className="px-3 pb-3 text-lg font-medium">{kpis.interviews}</CardContent></Card>
        <Card size="sm"><CardHeader className="px-3 pb-0.5 pt-3"><CardTitle className="text-xs text-muted-foreground">Offers</CardTitle></CardHeader><CardContent className="px-3 pb-3 text-lg font-medium">{kpis.offers}</CardContent></Card>
        <Card size="sm"><CardHeader className="px-3 pb-0.5 pt-3"><CardTitle className="text-xs text-muted-foreground">Avg. response</CardTitle></CardHeader><CardContent className="px-3 pb-3 text-lg font-medium">{kpis.averageResponseTime ? `${kpis.averageResponseTime}d` : "—"}</CardContent></Card>
      </section>

      <section className="contents">
        <Card size="sm" className="xl:order-5 xl:col-start-2 xl:self-start">
          <CardHeader className="gap-2">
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
              <CardTitle>Applications Over Time</CardTitle>
              <CardDescription>{weeklyActivity.label}</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="flex items-end gap-2">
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

        <Card size="sm" className="xl:order-6 xl:col-start-2 xl:self-start">
          <CardHeader>
            <CardTitle>Application Outcomes</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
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
                <div key={item.key} className="flex items-center justify-between rounded-xl bg-slate-50 px-2.5 py-1.5">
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

        <div className="xl:order-7 xl:col-span-2">
          <ApplicationPipelineDiagnostics />
        </div>
      </section>

      <div className="xl:order-3 xl:col-span-2">
        <ApplicationsFilters
          search={search}
          status={status}
          source={source}
          workFormat={workFormat}
        />
      </div>

      <Card size="sm" className="xl:order-4 xl:row-span-2">
        <CardHeader>
          <div>
            <CardTitle>Applications Table</CardTitle>
            <CardDescription>Edit or remove applications manually at any time.</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          {filtered.length > 0 ? (
            <>
              <div className="mb-3 flex justify-end">
                <ManualApplicationButton />
              </div>
              <div className="overflow-hidden rounded-2xl border border-slate-200">
                <div className="overflow-x-auto">
                  <table className="min-w-full border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 text-left text-slate-900">
                        <th className="border-b border-r border-slate-200 px-2 py-2 font-semibold">Job Title</th>
                        <th className="border-b border-r border-slate-200 px-2 py-2 font-semibold">Company</th>
                        <th className="border-b border-r border-slate-200 px-2 py-2 font-semibold">Source</th>
                        <th className="border-b border-r border-slate-200 px-2 py-2 font-semibold">Resume Match</th>
                        <th className="border-b border-r border-slate-200 px-2 py-2 font-semibold">Application Date</th>
                        <th className="border-b border-r border-slate-200 px-2 py-2 font-semibold">Response Status</th>
                        <th className="border-b border-r border-slate-200 px-2 py-2 font-semibold">Response Date</th>
                        <th className="border-b border-r border-slate-200 px-2 py-2 font-semibold">Notes</th>
                        <th className="border-b border-slate-200 px-2 py-2 text-center font-semibold">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleApplications.map((item) => {
                        const match = matches.get(item.vacancyId);
                        return (
                          <tr key={item.id} className="align-top">
                            <td className="max-w-52 border-b border-r border-slate-200 px-2 py-2 font-medium text-slate-900">
                              <a
                                href={item.vacancy.vacancyUrl.startsWith("https://manual.local/") ? `/applications/${item.id}` : item.vacancy.vacancyUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="transition hover:text-slate-700 hover:underline"
                              >
                                {item.vacancy.title}
                              </a>
                            </td>
                            <td className="max-w-36 truncate border-b border-r border-slate-200 px-2 py-2 text-slate-600">{item.vacancy.companyName}</td>
                            <td className="border-b border-r border-slate-200 px-2 py-2 text-slate-600">{formatSource(item.vacancy.source, !!item.vacancy.sourcePayload && typeof item.vacancy.sourcePayload === "object" && "kind" in item.vacancy.sourcePayload && item.vacancy.sourcePayload.kind === "manual_application")}</td>
                            <td className="border-b border-r border-slate-200 px-2 py-2 text-slate-600">{match ? `${match.matchPercentage}%` : "—"}</td>
                            <td className="whitespace-nowrap border-b border-r border-slate-200 px-2 py-2 text-slate-600">{format(item.applicationDate, "dd MMM yyyy")}</td>
                            <td className="border-b border-r border-slate-200 px-2 py-2"><ApplicationStatusBadge status={item.responseStatus} /></td>
                            <td className="whitespace-nowrap border-b border-r border-slate-200 px-2 py-2 text-slate-600">{item.responseDate ? format(item.responseDate, "dd MMM yyyy") : "—"}</td>
                            <td className="max-w-44 truncate border-b border-r border-slate-200 px-2 py-2 text-slate-600" title={item.notes?.trim() || undefined}>{item.notes?.trim() || "—"}</td>
                            <td className="border-b border-slate-200 px-2 py-2 text-center">
                              <details className="relative inline-block text-left">
                                <summary className={`${buttonVariants({ variant: "outline", size: "icon-xs" })} list-none [&::-webkit-details-marker]:hidden`} aria-label="Actions">
                                  <MoreHorizontalIcon />
                                </summary>
                                <div className="absolute right-0 z-20 mt-1 flex min-w-32 flex-col gap-1 rounded-lg border border-slate-200 bg-white p-1 shadow-lg">
                                  <Link href={`/applications/${item.id}`} className={buttonVariants({ variant: "ghost", size: "sm", className: "justify-start" })}>Workspace</Link>
                                  <ApplicationActionButton
                                    vacancyId={item.vacancyId}
                                    editLabel="Edit"
                                    className="justify-start"
                                    application={{
                                      vacancyId: item.vacancyId,
                                      applicationDate: item.applicationDate.toISOString(),
                                      responseStatus: item.responseStatus,
                                      responseDate: item.responseDate?.toISOString() ?? null,
                                      notes: item.notes,
                                    }}
                                  />
                                </div>
                              </details>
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
