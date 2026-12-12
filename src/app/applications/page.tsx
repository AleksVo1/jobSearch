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
import { ActionMenu } from "@/components/common/action-menu";
import { ArrowLeftIcon, ArrowRightIcon } from "lucide-react";

import { ApplicationPipelineDiagnostics } from "@/components/applications/application-pipeline-diagnostics";
import { ApplicationActionButton } from "@/components/applications/application-action-button";
import { ApplicationsFilters } from "@/components/applications/applications-filters";
import { ApplicationKpiMetrics } from "@/components/applications/application-kpi-metrics";
import { ManualApplicationButton } from "@/components/applications/manual-application-button";
import { ApplicationStatusBadge } from "@/components/applications/application-status-badge";
import { EmptyState } from "@/components/common/empty-state";
import { JobText } from "@/components/common/job-text";
import { LoadMoreLink } from "@/components/common/load-more-link";
import { PageIntro } from "@/components/common/page-intro";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  applicationStatusMeta,
  type ApplicationResponseStatus,
} from "@/features/applications/constants";
import { formatVacancySource } from "@/features/vacancies/types";
import { safeExternalHref } from "@/lib/utils";
import { listApplications } from "@/server/services/application-service";
import { listCachedResumeMatchesForVacancies } from "@/server/services/resume-match-service";
import {
  getApplicationPipelineDiagnostics,
  getApplicationProgressCounts,
} from "@/server/services/application-history-service";

export const dynamic = "force-dynamic";

function formatSource(source: string, manual = false) {
  if (manual) return "Manually added";
  return formatVacancySource(source);
}

function buildKpis(items: Awaited<ReturnType<typeof listApplications>>, interviews: number) {
  const applicationsSent = items.length;
  const eligible = items.filter(item => item.responseStatus !== "withdrawn");
  const repliesReceived = eligible.filter((item) => item.responseStatus !== "no_response").length;
  const offers = items.filter((item) => item.responseStatus === "offer").length;
  const responseRate = eligible.length > 0 ? Math.round((repliesReceived / eligible.length) * 100) : null;

  const responseTimes = eligible
    .filter((item) => item.responseStatus !== "no_response" && item.responseDate)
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

  const [allApplications, initialDiagnostics] = await Promise.all([
    listApplications(),
    getApplicationPipelineDiagnostics().catch(() => null),
  ]);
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

  const visibleApplications = filtered.slice(0, visibleLimit);
  const hasMore = filtered.length > visibleLimit;
  const [matches, progress] = await Promise.all([
    listCachedResumeMatchesForVacancies(visibleApplications.map((item) => item.vacancy)),
    getApplicationProgressCounts(filtered.map((item) => item.id)),
  ]);
  const kpis = buildKpis(filtered, progress.interviews);
  const weeklyActivity = buildSelectedWeekActivity(filtered, weekOffset);
  const maxWeekly = Math.max(...weeklyActivity.days.map((item) => item.count), 1);
  const outcomeEntries = Object.entries(applicationStatusMeta).filter(([key]) => key !== "recruiter_replied").map(([key, meta]) => ({
    key: key as ApplicationResponseStatus,
    label: meta.label,
    className: meta.chartClassName,
    count: key === "screening"
      ? progress.screenings
      : key === "interview_scheduled"
        ? progress.interviewInvitations
        : key === "test_task"
          ? progress.testTasks
          : filtered.filter((item) => item.responseStatus === key).length,
  })).concat({ key: "completed_interviews" as ApplicationResponseStatus, label: "Completed interviews", className: "bg-fuchsia-700", count: progress.interviews });

  if (allApplications.length === 0) {
    return (
      <div className="flex min-w-0 flex-col gap-6">
        <PageIntro title="Applications" description="Track application status, recruiter replies, and planned follow-ups." />

        <ApplicationPipelineDiagnostics initialDiagnostics={initialDiagnostics} />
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

      <section className="grid grid-cols-2 overflow-hidden rounded-xl border border-slate-200 bg-white sm:grid-cols-3 xl:order-2 xl:col-span-2 xl:grid-cols-6">
        <ApplicationKpiMetrics {...kpis} />
      </section>

      <section className="contents">
        <aside className="grid gap-3 xl:order-5 xl:col-start-2 xl:row-span-2 xl:self-start xl:sticky xl:top-24">
        <Card size="sm">
          <CardHeader className="gap-2">
            <div className="flex items-start justify-between gap-3">
              <Link
                href={buildUrl({ nextWeekOffset: weekOffset - 1 })}
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                <ArrowLeftIcon data-icon="inline-start" />
                <span className="sr-only">Previous</span>
              </Link>
              <Link
                href={buildUrl({ nextWeekOffset: Math.min(weekOffset + 1, 0) })}
                aria-disabled={weekOffset >= 0}
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                <span className="sr-only">Next</span>
                <ArrowRightIcon data-icon="inline-end" />
              </Link>
            </div>
            <div>
              <CardTitle>Applications Over Time</CardTitle>
              <CardDescription>{weeklyActivity.label}</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="grid grid-cols-7 gap-1.5">
            {weeklyActivity.days.map((item) => (
              <div key={item.fullLabel} className="flex min-w-0 flex-col items-center gap-1.5">
                <div className="flex h-20 w-full items-end rounded-md bg-slate-100 p-1">
                  <div
                    className="w-full rounded-sm bg-slate-900"
                    style={{ height: `${item.isFuture ? 0 : Math.max((item.count / maxWeekly) * 100, item.count > 0 ? 12 : 0)}%` }}
                  />
                </div>
                <div className="text-center text-[0.65rem] leading-4 text-slate-600">
                  <div className="font-medium text-slate-900">{item.isFuture ? "—" : item.count}</div>
                  <div>{item.shortLabel}</div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card size="sm">
          <CardHeader>
            <CardTitle>Application Outcomes</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-1.5 text-xs">
              {outcomeEntries.map((item) => (
                <div key={item.key} className="flex min-w-0 items-center justify-between gap-2 rounded-lg bg-slate-50 px-2 py-1.5">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span className={`block size-2 shrink-0 rounded-full ${item.className}`} />
                    <span className="line-clamp-2">{item.label}</span>
                  </div>
                  <span className="font-medium text-slate-900">{item.count}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
        <div>
          <ApplicationPipelineDiagnostics initialDiagnostics={initialDiagnostics} />
        </div>
        </aside>
      </section>

      <Card size="sm" className="xl:order-4 xl:row-span-2">
        <CardHeader>
          <div>
            <CardTitle>Applications Table</CardTitle>
            <CardDescription>Edit or remove applications manually at any time.</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <div className="mb-3"><ApplicationsFilters search={search} status={status} source={source} workFormat={workFormat} /></div>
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
                        <th className="border-b border-slate-200 px-2 py-2 font-semibold">Job Title / Company</th>
                        <th className="border-b border-r border-slate-200 px-2 py-2 font-semibold">Resume Match</th>
                        <th className="border-b border-r border-slate-200 px-2 py-2 font-semibold">Application Date</th>
                        <th className="border-b border-r border-slate-200 px-2 py-2 font-semibold">Response Status</th>
                        <th className="border-b border-slate-200 px-2 py-2 text-center font-semibold">Notes / Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleApplications.map((item) => {
                        const match = matches.get(item.vacancyId);
                        const isManualPlaceholder = item.vacancy.vacancyUrl.startsWith("https://manual.local/");
                        const safeHref = isManualPlaceholder
                          ? `/applications/${item.id}`
                          : safeExternalHref(item.vacancy.vacancyUrl) ?? `/applications/${item.id}`;
                        const isExternal = !safeHref.startsWith("/");
                        return (
                          <tr key={item.id} className="align-top">
                            <td className="min-w-48 border-b border-slate-200 px-2 py-2 font-medium text-slate-900">
                              <a
                                href={safeHref}
                                target={isExternal ? "_blank" : undefined}
                                rel={isExternal ? "noopener noreferrer" : undefined}
                                className="transition hover:text-slate-700 hover:underline"
                              >
                                {item.vacancy.title}
                              </a>
                              <p className="mt-1 font-normal text-slate-500">{item.vacancy.companyName} · {formatSource(item.vacancy.source, !!item.vacancy.sourcePayload && typeof item.vacancy.sourcePayload === "object" && "kind" in item.vacancy.sourcePayload && item.vacancy.sourcePayload.kind === "manual_application")}</p>
                            </td>
                            <td className="border-b border-r border-slate-200 px-2 py-2 text-slate-600">{match ? `${match.matchPercentage}%` : "—"}</td>
                            <td className="whitespace-nowrap border-b border-r border-slate-200 px-2 py-2 text-slate-600">{format(item.applicationDate, "dd MMM yyyy")}</td>
                            <td className="border-b border-r border-slate-200 px-2 py-2"><ApplicationStatusBadge status={item.responseStatus} />{item.responseDate ? <span className="mt-1 block whitespace-nowrap text-slate-500">{format(item.responseDate, "dd MMM yyyy")}</span> : null}</td>
                            <td className="border-b border-slate-200 px-2 py-2 text-center">
                              {item.notes?.trim() ? <span title={item.notes} className="mr-2 inline-block max-w-32 truncate rounded bg-amber-50 px-2 py-1 text-amber-800">{item.notes}</span> : null}
                              <ActionMenu keepMounted>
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
                              </ActionMenu>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 text-sm text-slate-600"><JobText uk={`Показано ${visibleApplications.length} із ${filtered.length} відгуків`} en={`Showing ${visibleApplications.length} of ${filtered.length} applications`} />{hasMore ? <LoadMoreLink href={buildUrl({ nextVisibleLimit: visibleLimit + 10 })} /> : null}</div>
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
