import Link from "next/link";
import { ActionMenu } from "@/components/common/action-menu";
import { ArrowLeftIcon, ArrowRightIcon } from "lucide-react";

import { ApplicationPipelineDiagnostics } from "@/components/applications/application-pipeline-diagnostics";
import { ApplicationProgressSummary, ApplicationProgressTrail } from "@/components/applications/application-progress";
import { ApplicationOutcomes } from "@/components/applications/application-outcomes";
import { ApplicationActionButton } from "@/components/applications/application-action-button";
import { ApplicationsFilters } from "@/components/applications/applications-filters";
import { ApplicationKpiMetrics } from "@/components/applications/application-kpi-metrics";
import {
  applicationChannelLabels,
  type ApplicationChannel,
} from "@/components/applications/application-tracking-fields";
import { ManualApplicationButton } from "@/components/applications/manual-application-button";
import { ApplicationStatusBadge } from "@/components/applications/application-status-badge";
import { EmptyState } from "@/components/common/empty-state";
import { JobDate, JobText } from "@/components/common/job-text";
import { LoadMoreLink } from "@/components/common/load-more-link";
import { PageIntro } from "@/components/common/page-intro";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  buildApplicationKpis,
  buildSelectedWeekActivity,
  toKyivDateKey,
} from "@/features/applications/metrics";
import { buildApplicationProgress } from "@/features/applications/progress";
import { formatItDomainLabel } from "@/features/vacancies/domains";
import { formatVacancySource } from "@/features/vacancies/types";
import { safeExternalHref } from "@/lib/utils";
import { listApplications } from "@/server/services/application-service";
import { listCachedResumeMatchesForVacancies } from "@/server/services/resume-match-service";
import { getApplicationPipelineSnapshot } from "@/server/services/application-history-service";

export const dynamic = "force-dynamic";

type ApplicationSort =
  | "application_desc"
  | "application_asc"
  | "response_desc"
  | "followup_asc"
  | "match_desc";

const allowedSorts: readonly ApplicationSort[] = [
  "application_desc",
  "application_asc",
  "response_desc",
  "followup_asc",
  "match_desc",
];

function SourceLabel({ source, manual }: { source: string; manual: boolean }) {
  if (manual) {
    return <JobText uk="Додано вручну" en="Manually added" />;
  }
  return <>{formatVacancySource(source)}</>;
}

function ChannelLabel({ channel }: { channel: string }) {
  const key = (channel in applicationChannelLabels ? channel : "job_board") as ApplicationChannel;
  const [uk, en] = applicationChannelLabels[key];
  return <JobText uk={uk} en={en} />;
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
  const itDomain = typeof params.itDomain === "string" ? params.itDomain : "all";
  const sort = allowedSorts.includes(params.sort as ApplicationSort)
    ? (params.sort as ApplicationSort)
    : "application_desc";
  const weekOffset = Number.isFinite(Number(params.week))
    ? Math.min(0, Math.max(-52, Math.trunc(Number(params.week))))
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

    if (search) nextParams.set("search", search);
    if (status !== "all") nextParams.set("status", status);
    if (source !== "all") nextParams.set("source", source);
    if (workFormat !== "all") nextParams.set("workFormat", workFormat);
    if (itDomain !== "all") nextParams.set("itDomain", itDomain);
    if (sort !== "application_desc") nextParams.set("sort", sort);
    if (nextWeekOffset !== 0) nextParams.set("week", String(nextWeekOffset));
    nextParams.set("visible", String(nextVisibleLimit));

    const query = nextParams.toString();
    return query ? `/applications?${query}` : "/applications";
  };

  const [allApplications, snapshot] = await Promise.all([
    listApplications(),
    getApplicationPipelineSnapshot().catch(() => null),
  ]);
  const initialDiagnostics = snapshot?.diagnostics ?? null;

  const safeTime = (value: Date | string | null | undefined, fallback = 0) => {
    if (!value) return fallback;
    const ms = value instanceof Date ? value.getTime() : Date.parse(value);
    return Number.isFinite(ms) ? ms : fallback;
  };

  const safeIso = (value: Date | string | null | undefined) => {
    if (!value) return null;
    const date = value instanceof Date ? value : new Date(value);
    return Number.isFinite(date.getTime()) ? date.toISOString() : null;
  };

  const filtered = allApplications.filter((item) => {
    if (
      search &&
      !`${item.vacancy?.title ?? ""} ${item.vacancy?.companyName ?? ""} ${item.notes ?? ""}`
        .toLowerCase()
        .includes(search)
    ) {
      return false;
    }

    if (status !== "all" && item.responseStatus !== status) {
      return false;
    }

    const manual =
      !!item.vacancy?.sourcePayload &&
      typeof item.vacancy.sourcePayload === "object" &&
      "kind" in item.vacancy.sourcePayload &&
      item.vacancy.sourcePayload.kind === "manual_application";
    if (source !== "all" && (source === "manual" ? !manual : manual || item.vacancy?.source !== source)) {
      return false;
    }

    if (workFormat !== "all" && item.vacancy?.workFormat !== workFormat) {
      return false;
    }

    if (itDomain !== "all" && (item.vacancy?.itDomain ?? "non_tech_it") !== itDomain) {
      return false;
    }

    return true;
  });

  const allFilteredMatches =
    sort === "match_desc"
      ? await listCachedResumeMatchesForVacancies(filtered.map((item) => item.vacancy)).catch(
          () => new Map(),
        )
      : null;

  const sorted = [...filtered].sort((a, b) => {
    if (sort === "application_asc") {
      return safeTime(a.applicationDate) - safeTime(b.applicationDate);
    }
    if (sort === "response_desc") {
      const aTime = safeTime(a.responseDate, -1);
      const bTime = safeTime(b.responseDate, -1);
      return bTime - aTime || safeTime(b.applicationDate) - safeTime(a.applicationDate);
    }
    if (sort === "followup_asc") {
      const aClosed = a.responseStatus === "rejected" || a.responseStatus === "offer" || a.responseStatus === "withdrawn";
      const bClosed = b.responseStatus === "rejected" || b.responseStatus === "offer" || b.responseStatus === "withdrawn";
      const aTime = !aClosed && a.nextFollowUpAt ? safeTime(a.nextFollowUpAt, Number.MAX_SAFE_INTEGER) : Number.MAX_SAFE_INTEGER;
      const bTime = !bClosed && b.nextFollowUpAt ? safeTime(b.nextFollowUpAt, Number.MAX_SAFE_INTEGER) : Number.MAX_SAFE_INTEGER;
      return aTime - bTime || safeTime(b.applicationDate) - safeTime(a.applicationDate);
    }
    if (sort === "match_desc" && allFilteredMatches) {
      const aMatch = allFilteredMatches.get(a.vacancyId)?.matchPercentage ?? -1;
      const bMatch = allFilteredMatches.get(b.vacancyId)?.matchPercentage ?? -1;
      return bMatch - aMatch || safeTime(b.applicationDate) - safeTime(a.applicationDate);
    }
    return safeTime(b.applicationDate) - safeTime(a.applicationDate);
  });

  const progress = snapshot
    ? buildApplicationProgress(filtered, snapshot.events, new Date(snapshot.diagnostics.generatedAt))
    : null;
  const visibleApplications = sorted.slice(0, visibleLimit);
  const hasMore = sorted.length > visibleLimit;
  const matches =
    allFilteredMatches ??
    (await listCachedResumeMatchesForVacancies(visibleApplications.map((item) => item.vacancy)).catch(
      () => new Map(),
    ));
  const kpis = buildApplicationKpis(filtered);
  const weeklyActivity = buildSelectedWeekActivity(filtered, weekOffset);
  const maxWeekly = Math.max(...weeklyActivity.days.map((item) => item.count), 1);
  const todayKyivKey = toKyivDateKey(new Date());

  if (allApplications.length === 0) {
    return (
      <div className="flex min-w-0 flex-col gap-6">
        <PageIntro
          title={<JobText uk="Відгуки" en="Applications" />}
          description={
            <JobText
              uk="Відстежуйте статуси відгуків, відповіді рекрутерів, співбесіди та заплановані follow-up дії."
              en="Track application status, recruiter replies, interviews, and planned follow-ups."
            />
          }
        />

        <ApplicationPipelineDiagnostics initialDiagnostics={initialDiagnostics} />
        <EmptyState
          title={<JobText uk="Ще немає відгуків" en="No applications tracked yet" />}
          description={
            <JobText
              uk="Після подачі на сайті роботодавця позначте вакансію як відгук тут або додайте запис вручну, щоб відстежувати відповіді й етапи."
              en="After applying on the employer’s site, mark the vacancy as applied here or add a manual entry to track responses and progress."
            />
          }
          action={
            <div className="flex flex-wrap gap-2">
              <ManualApplicationButton />
              <Link href="/vacancies" className={buttonVariants({ size: "sm" })}>
                <JobText uk="Переглянути вакансії" en="Browse Vacancies" />
              </Link>
            </div>
          }
        />
      </div>
    );
  }

  return (
    <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_280px]">
      <PageIntro
        className="xl:order-1 xl:col-span-2"
        title={<JobText uk="Відгуки" en="Applications" />}
        description={
          <JobText
            uk="Відстежуйте статуси відгуків, відповіді рекрутерів, співбесіди та заплановані follow-up дії."
            en="Track application status, recruiter replies, interviews, and planned follow-ups."
          />
        }
      />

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
                  aria-label="Previous week"
                >
                  <ArrowLeftIcon data-icon="inline-start" />
                  <span className="sr-only"><JobText uk="Попередній тиждень" en="Previous week" /></span>
                </Link>
                {weekOffset < 0 ? (
                  <Link
                    href={buildUrl({ nextWeekOffset: Math.min(weekOffset + 1, 0) })}
                    className={buttonVariants({ variant: "outline", size: "sm" })}
                    aria-label="Next week"
                  >
                    <span className="sr-only"><JobText uk="Наступний тиждень" en="Next week" /></span>
                    <ArrowRightIcon data-icon="inline-end" />
                  </Link>
                ) : (
                  <span
                    aria-disabled="true"
                    className={buttonVariants({
                      variant: "outline",
                      size: "sm",
                      className: "pointer-events-none opacity-45",
                    })}
                  >
                    <span className="sr-only"><JobText uk="Наступний тиждень" en="Next week" /></span>
                    <ArrowRightIcon data-icon="inline-end" />
                  </span>
                )}
              </div>
              <div>
                <CardTitle><JobText uk="Динаміка відгуків" en="Applications Over Time" /></CardTitle>
                <CardDescription>
                  <JobDate date={weeklyActivity.weekStart} pattern="dd MMM" /> – <JobDate date={weeklyActivity.weekEnd} pattern="dd MMM" />
                  {" · "}
                  <JobText uk={`за тиждень: ${weeklyActivity.weekTotal}`} en={`total: ${weeklyActivity.weekTotal}`} />
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="grid grid-cols-7 gap-1.5">
              {weeklyActivity.days.map((item) => (
                <div key={item.dateKey} className="flex min-w-0 flex-col items-center gap-1.5">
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
            <CardTitle><JobText uk="Таблиця відгуків" en="Applications Table" /></CardTitle>
            <CardDescription>
              <JobText
                uk="Редагуйте, фільтруйте або видаляйте відгуки у будь-який момент."
                en="Edit, filter, or remove applications manually at any time."
              />
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <div className="mb-3">
            <ApplicationsFilters
              search={search}
              status={status}
              source={source}
              workFormat={workFormat}
              itDomain={itDomain}
              sort={sort}
              weekOffset={weekOffset}
            />
          </div>
          {sorted.length > 0 ? (
            <>
              <div className="mb-3 flex justify-end">
                <ManualApplicationButton />
              </div>
              <div data-testid="applications-results" className="min-w-0 rounded-2xl border border-border">
                <div className="min-w-0 lg:overflow-x-auto">
                  <table role="table" className="block w-full text-xs lg:table lg:min-w-full lg:border-collapse">
                    <thead role="rowgroup" className="sr-only lg:not-sr-only">
                      <tr role="row" className="bg-muted text-left text-foreground">
                        <th role="columnheader" scope="col" className="border-b border-border px-2 py-2 font-semibold">
                          <JobText uk="Посада / Компанія" en="Job Title / Company" />
                        </th>
                        <th role="columnheader" scope="col" className="border-b border-r border-border px-2 py-2 font-semibold">
                          <JobText uk="Резюме" en="Resume Match" />
                        </th>
                        <th role="columnheader" scope="col" className="border-b border-r border-border px-2 py-2 font-semibold">
                          <JobText uk="Дата та канал" en="Date & Channel" />
                        </th>
                        <th role="columnheader" scope="col" className="border-b border-r border-border px-2 py-2 font-semibold">
                          <JobText uk="Статус і follow-up" en="Status & Follow-up" />
                        </th>
                        <th role="columnheader" scope="col" className="border-b border-border px-2 py-2 text-center font-semibold">
                          <JobText uk="Нотатки / Дії" en="Notes / Actions" />
                        </th>
                      </tr>
                    </thead>
                    <tbody role="rowgroup" className="block lg:table-row-group">
                      {visibleApplications.map((item) => {
                        const match = matches.get(item.vacancyId);
                        const stages = progress?.byApplication.get(item.id);
                        const vacancyUrl = item.vacancy?.vacancyUrl ?? "";
                        const isManual =
                          !!item.vacancy?.sourcePayload &&
                          typeof item.vacancy.sourcePayload === "object" &&
                          "kind" in item.vacancy.sourcePayload &&
                          item.vacancy.sourcePayload.kind === "manual_application";
                        const isManualPlaceholder = vacancyUrl.startsWith("https://manual.local/");
                        const safeHref = isManualPlaceholder
                          ? `/applications/${item.id}`
                          : safeExternalHref(vacancyUrl) ?? `/applications/${item.id}`;
                        const isExternal = !safeHref.startsWith("/");
                        const isClosed =
                          item.responseStatus === "rejected" ||
                          item.responseStatus === "offer" ||
                          item.responseStatus === "withdrawn";
                        const followUpKey = item.nextFollowUpAt ? toKyivDateKey(item.nextFollowUpAt) : "";
                        const followUpDue = !isClosed && !!followUpKey && followUpKey <= todayKyivKey;

                        return (
                          <tr key={item.id} role="row" className="block border-b border-border px-3 py-1 last:border-b-0 lg:table-row lg:border-0 lg:p-0 lg:align-top">
                            <td role="cell" className="block min-w-0 py-2 text-sm font-medium text-foreground [overflow-wrap:anywhere] lg:table-cell lg:min-w-48 lg:border-b lg:border-border lg:px-2 lg:text-xs">
                              <a
                                href={safeHref}
                                target={isExternal ? "_blank" : undefined}
                                rel={isExternal ? "noopener noreferrer" : undefined}
                                className="transition hover:text-primary hover:underline"
                              >
                                {item.vacancy?.title ?? "—"}
                              </a>
                              <p className="mt-1 font-normal text-muted-foreground">
                                {item.vacancy?.companyName ?? "—"} · <SourceLabel source={item.vacancy?.source ?? "manual"} manual={isManual} />
                              </p>
                              <div className="mt-1 flex flex-wrap gap-1">
                                <Badge variant="outline" className="text-[0.65rem] font-normal">
                                  <JobText
                                    uk={formatItDomainLabel(item.vacancy?.itDomain, true, true)}
                                    en={formatItDomainLabel(item.vacancy?.itDomain, false, true)}
                                  />
                                </Badge>
                              </div>
                            </td>
                            <td role="cell" className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 py-1.5 text-muted-foreground lg:table-cell lg:border-b lg:border-r lg:border-border lg:px-2 lg:py-2">
                              <span aria-hidden="true" className="lg:hidden"><JobText uk="Відповідність резюме" en="Resume match" /></span>
                              {match ? `${match.matchPercentage}%` : "—"}
                            </td>
                            <td role="cell" className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 py-1.5 text-muted-foreground lg:table-cell lg:whitespace-nowrap lg:border-b lg:border-r lg:border-border lg:px-2 lg:py-2">
                              <span aria-hidden="true" className="lg:hidden"><JobText uk="Дата відгуку" en="Application date" /></span>
                              <div>
                                <JobDate date={item.applicationDate} />
                                <span className="mt-0.5 block text-[0.68rem] text-muted-foreground">
                                  <ChannelLabel channel={item.channel ?? "job_board"} />
                                </span>
                              </div>
                            </td>
                            <td role="cell" className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 py-1.5 lg:table-cell lg:border-b lg:border-r lg:border-border lg:px-2 lg:py-2">
                              <span aria-hidden="true" className="text-muted-foreground lg:hidden"><JobText uk="Статус відповіді" en="Response status" /></span>
                              <div className="min-w-0">
                                <ApplicationStatusBadge status={item.responseStatus} />
                                {stages && <ApplicationProgressTrail applicationId={item.id} progress={stages} status={item.responseStatus} />}
                                {item.responseDate ? <span className="mt-1 block text-muted-foreground"><JobDate date={item.responseDate} /></span> : null}
                                {!isClosed && item.nextFollowUpAt ? (
                                  <span
                                    className={
                                      followUpDue
                                        ? "mt-1 inline-flex items-center rounded bg-warning px-1.5 py-0.5 text-[0.68rem] font-medium text-warning-foreground"
                                        : "mt-1 block text-[0.68rem] text-muted-foreground"
                                    }
                                  >
                                    <JobText uk="Follow-up: " en="Follow-up: " />
                                    <JobDate date={item.nextFollowUpAt} />
                                  </span>
                                ) : null}
                              </div>
                            </td>
                            <td role="cell" className="flex min-w-0 flex-wrap items-center justify-end gap-2 py-2 lg:table-cell lg:border-b lg:border-border lg:px-2 lg:text-center">
                              {item.notes?.trim() ? <span title={item.notes} className="inline-block min-w-0 max-w-full rounded bg-warning px-2 py-1 text-warning-foreground [overflow-wrap:anywhere] lg:mr-2 lg:max-w-32 lg:truncate">{item.notes}</span> : null}
                              <ActionMenu keepMounted popupClassName="bg-popover text-popover-foreground">
                                <Link href={`/applications/${item.id}`} className={buttonVariants({ variant: "ghost", size: "sm", className: "justify-start" })}>
                                  <JobText uk="Картка відгуку" en="Workspace" />
                                </Link>
                                <ApplicationActionButton
                                  vacancyId={item.vacancyId}
                                  editLabel="Edit"
                                  className="justify-start"
                                  application={{
                                    vacancyId: item.vacancyId,
                                    applicationDate: safeIso(item.applicationDate) ?? new Date().toISOString(),
                                    responseStatus: item.responseStatus,
                                    responseDate: safeIso(item.responseDate),
                                    channel: item.channel ?? "job_board",
                                    nextFollowUpAt: safeIso(item.nextFollowUpAt),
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
              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 text-sm text-muted-foreground">
                <JobText
                  uk={`Показано ${visibleApplications.length} із ${sorted.length} відгуків`}
                  en={`Showing ${visibleApplications.length} of ${sorted.length} applications`}
                />
                {hasMore ? <LoadMoreLink href={buildUrl({ nextVisibleLimit: visibleLimit + 10 })} /> : null}
              </div>
            </>
          ) : (
            <EmptyState
              title={<JobText uk="Відгуків не знайдено" en="No applications found" />}
              description={
                <JobText
                  uk="Змініть фільтри або очистіть пошуковий запит, щоб побачити більше відгуків."
                  en="Try changing your filters or clearing the search query to see more tracked applications."
                />
              }
              action={
                <Link
                  href={weekOffset !== 0 ? `/applications?week=${weekOffset}` : "/applications"}
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  <JobText uk="Скинути фільтри" en="Clear Filters" />
                </Link>
              }
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
