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
import { ApplicationProgressSummary, ApplicationProgressTrail } from "@/components/applications/application-progress";
import { ApplicationOutcomes } from "@/components/applications/application-outcomes";
import { ApplicationActionButton } from "@/components/applications/application-action-button";
import { ApplicationsFilters } from "@/components/applications/applications-filters";
import { ApplicationKpiMetrics } from "@/components/applications/application-kpi-metrics";
import { ManualApplicationButton } from "@/components/applications/manual-application-button";
import { ApplicationStatusBadge } from "@/components/applications/application-status-badge";
import { EmptyState } from "@/components/common/empty-state";
import { JobDate, JobText } from "@/components/common/job-text";
import { LoadMoreLink } from "@/components/common/load-more-link";
import { PageIntro } from "@/components/common/page-intro";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { buildApplicationProgress } from "@/features/applications/progress";
import { formatVacancySource } from "@/features/vacancies/types";
import { safeExternalHref } from "@/lib/utils";
import { listApplications } from "@/server/services/application-service";
import { listCachedResumeMatchesForVacancies } from "@/server/services/resume-match-service";
import { getApplicationPipelineSnapshot } from "@/server/services/application-history-service";

export const dynamic = "force-dynamic";

function formatSource(source: string, manual = false) {
  if (manual) return "Manually added";
  return formatVacancySource(source);
}

function buildKpis(items: Awaited<ReturnType<typeof listApplications>>) {
  const applicationsSent = items.length;
  const eligible = items.filter(item => item.responseStatus !== "withdrawn");
  const repliesReceived = eligible.filter((item) => item.responseStatus !== "no_response").length;
  const scheduledInterviews = items.filter((item) => item.responseStatus === "interview_scheduled").length;
  const offerStatus = items.filter((item) => item.responseStatus === "offer").length;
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
    scheduledInterviews,
    offerStatus,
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
    day,
    fullLabel: format(day, "dd MMM"),
    count: items.filter((item) => format(item.applicationDate, "yyyy-MM-dd") === format(day, "yyyy-MM-dd")).length,
    isFuture: isAfter(day, now),
  }));

  return {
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

  const [allApplications, snapshot] = await Promise.all([
    listApplications(),
    getApplicationPipelineSnapshot().catch(() => null),
  ]);
  const initialDiagnostics = snapshot?.diagnostics ?? null;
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

  const progress = snapshot
    ? buildApplicationProgress(filtered, snapshot.events, new Date(snapshot.diagnostics.generatedAt))
    : null;
  const visibleApplications = filtered.slice(0, visibleLimit);
  const hasMore = filtered.length > visibleLimit;
  const matches = await listCachedResumeMatchesForVacancies(visibleApplications.map((item) => item.vacancy));
  const kpis = buildKpis(filtered);
  const weeklyActivity = buildSelectedWeekActivity(filtered, weekOffset);
  const maxWeekly = Math.max(...weeklyActivity.days.map((item) => item.count), 1);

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

      <section className="grid grid-cols-2 overflow-hidden rounded-xl border border-border bg-card text-card-foreground sm:grid-cols-3 xl:order-2 xl:col-span-2 xl:grid-cols-6">
        <ApplicationKpiMetrics {...kpis} />
        <ApplicationProgressSummary counts={progress?.counts ?? null} retryHref={buildUrl({})} />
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
              <CardDescription><JobDate date={weeklyActivity.weekStart} pattern="dd MMM" /> – <JobDate date={weeklyActivity.weekEnd} pattern="dd MMM" /></CardDescription>
            </div>
          </CardHeader>
          <CardContent className="grid grid-cols-7 gap-1.5">
            {weeklyActivity.days.map((item) => (
              <div key={item.fullLabel} className="flex min-w-0 flex-col items-center gap-1.5">
                <div className="flex h-20 w-full items-end rounded-md bg-muted p-1">
                  <div
                    className="w-full rounded-sm bg-primary"
                    style={{ height: `${item.isFuture ? 0 : Math.max((item.count / maxWeekly) * 100, item.count > 0 ? 12 : 0)}%` }}
                  />
                </div>
                <div className="text-center text-[0.65rem] leading-4 text-muted-foreground">
                  <div className="font-medium text-foreground">{item.isFuture ? "—" : item.count}</div>
                  <div><JobDate date={item.day} pattern="EEE" /></div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <ApplicationOutcomes statuses={filtered.map(item => item.responseStatus)} />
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
              <div data-testid="applications-results" className="min-w-0 rounded-2xl border border-border">
                <div className="min-w-0 lg:overflow-x-auto">
                  <table role="table" className="block w-full text-xs lg:table lg:min-w-full lg:border-collapse">
                    <thead role="rowgroup" className="sr-only lg:not-sr-only">
                      <tr role="row" className="bg-muted text-left text-foreground">
                        <th role="columnheader" scope="col" className="border-b border-border px-2 py-2 font-semibold">Job Title / Company</th>
                        <th role="columnheader" scope="col" className="border-b border-r border-border px-2 py-2 font-semibold">Resume Match</th>
                        <th role="columnheader" scope="col" className="border-b border-r border-border px-2 py-2 font-semibold">Application Date</th>
                        <th role="columnheader" scope="col" className="border-b border-r border-border px-2 py-2 font-semibold">Response Status</th>
                        <th role="columnheader" scope="col" className="border-b border-border px-2 py-2 text-center font-semibold">Notes / Actions</th>
                      </tr>
                    </thead>
                    <tbody role="rowgroup" className="block lg:table-row-group">
                      {visibleApplications.map((item) => {
                        const match = matches.get(item.vacancyId);
                        const stages = progress?.byApplication.get(item.id);
                        const isManualPlaceholder = item.vacancy.vacancyUrl.startsWith("https://manual.local/");
                        const safeHref = isManualPlaceholder
                          ? `/applications/${item.id}`
                          : safeExternalHref(item.vacancy.vacancyUrl) ?? `/applications/${item.id}`;
                        const isExternal = !safeHref.startsWith("/");
                        return (
                          <tr key={item.id} role="row" className="block border-b border-border px-3 py-1 last:border-b-0 lg:table-row lg:border-0 lg:p-0 lg:align-top">
                            <td role="cell" className="block min-w-0 py-2 text-sm font-medium text-foreground [overflow-wrap:anywhere] lg:table-cell lg:min-w-48 lg:border-b lg:border-border lg:px-2 lg:text-xs">
                              <a
                                href={safeHref}
                                target={isExternal ? "_blank" : undefined}
                                rel={isExternal ? "noopener noreferrer" : undefined}
                                className="transition hover:text-primary hover:underline"
                              >
                                {item.vacancy.title}
                              </a>
                              <p className="mt-1 font-normal text-muted-foreground">{item.vacancy.companyName} · {formatSource(item.vacancy.source, !!item.vacancy.sourcePayload && typeof item.vacancy.sourcePayload === "object" && "kind" in item.vacancy.sourcePayload && item.vacancy.sourcePayload.kind === "manual_application")}</p>
                            </td>
                            <td role="cell" className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 py-1.5 text-muted-foreground lg:table-cell lg:border-b lg:border-r lg:border-border lg:px-2 lg:py-2"><span aria-hidden="true" className="lg:hidden"><JobText uk="Відповідність резюме" en="Resume match" /></span>{match ? `${match.matchPercentage}%` : "—"}</td>
                            <td role="cell" className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 py-1.5 text-muted-foreground lg:table-cell lg:whitespace-nowrap lg:border-b lg:border-r lg:border-border lg:px-2 lg:py-2"><span aria-hidden="true" className="lg:hidden"><JobText uk="Дата відгуку" en="Application date" /></span><JobDate date={item.applicationDate} /></td>
                            <td role="cell" className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 py-1.5 lg:table-cell lg:border-b lg:border-r lg:border-border lg:px-2 lg:py-2">
                              <span aria-hidden="true" className="text-muted-foreground lg:hidden"><JobText uk="Статус відповіді" en="Response status" /></span>
                              <div className="min-w-0">
                                <ApplicationStatusBadge status={item.responseStatus} />
                                {stages && <ApplicationProgressTrail applicationId={item.id} progress={stages} status={item.responseStatus} />}
                                {item.responseDate ? <span className="mt-1 block text-muted-foreground"><JobDate date={item.responseDate} /></span> : null}
                              </div>
                            </td>
                            <td role="cell" className="flex min-w-0 flex-wrap items-center justify-end gap-2 py-2 lg:table-cell lg:border-b lg:border-border lg:px-2 lg:text-center">
                              {item.notes?.trim() ? <span title={item.notes} className="inline-block min-w-0 max-w-full rounded bg-warning px-2 py-1 text-warning-foreground [overflow-wrap:anywhere] lg:mr-2 lg:max-w-32 lg:truncate">{item.notes}</span> : null}
                              <ActionMenu keepMounted popupClassName="bg-popover text-popover-foreground">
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
              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 text-sm text-muted-foreground"><JobText uk={`Показано ${visibleApplications.length} із ${filtered.length} відгуків`} en={`Showing ${visibleApplications.length} of ${filtered.length} applications`} />{hasMore ? <LoadMoreLink href={buildUrl({ nextVisibleLimit: visibleLimit + 10 })} /> : null}</div>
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
