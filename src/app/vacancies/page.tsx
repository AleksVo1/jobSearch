import Link from "next/link";

import { VacancyFeedEmpty } from "@/components/vacancies/vacancy-feed-empty";
import { vacancyFeedEmptyMode } from "@/features/vacancies/feed-empty";
import { PageIntro } from "@/components/common/page-intro";
import { ApplicationActionButton } from "@/components/applications/application-action-button";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { vacancyDetailsHref } from "@/features/vacancies/list-navigation";
import { VacancyCardWithActions } from "@/components/vacancies/vacancy-card";
import { JobText } from "@/components/common/job-text";
import { VacancyFilters } from "@/components/vacancies/vacancy-filters";
import { getVacancyFacetCounts, getVacancyStats, listVacancySummaries } from "@/server/services/vacancy-query-service";
import { listCachedResumeMatchesForVacancies } from "@/server/services/resume-match-service";
import { findRelatedVacancyStatuses } from "@/server/services/vacancy-duplicate-status";
import {
  listAppliedVacancyIds,
  listApplicationsByVacancyIds,
} from "@/server/services/application-service";
import { listHiddenVacancyIds } from "@/server/services/vacancy-library-service";

export const dynamic = "force-dynamic";

function formatFacetLabel(value: string) {
  switch (value) {
    case "dou":
      return "DOU";
    case "djinni":
      return "Djinni";
    case "robota":
      return "robota.ua";
    case "unknown":
      return "Not specified";
    case "mixed":
      return "Manual + Automation";
    default:
      return value.split("_").map((item) => item.charAt(0).toUpperCase() + item.slice(1)).join(" ");
  }
}

export default async function VacanciesPage({ searchParams }: { searchParams?: Promise<Record<string, string | string[] | undefined>>; }) {
  const params = ((await searchParams) ?? {}) as Record<string, string | string[] | undefined>;
  const search = typeof params.search === "string" ? params.search : undefined;
  const qaType = typeof params.qaType === "string" ? params.qaType : undefined;
  const experienceLevel = typeof params.experienceLevel === "string" ? params.experienceLevel : undefined;
  const workFormat = typeof params.workFormat === "string" ? params.workFormat : undefined;
  const source = typeof params.source === "string" ? params.source : undefined;
  const onlyRelevant = params.onlyRelevant === "true";
  const sort = typeof params.sort === "string" && params.sort === "oldest" ? "oldest" : "newest";
  const limitParam = typeof params.limit === "string" ? Number.parseInt(params.limit, 10) : NaN;
  const visibleLimit = Number.isFinite(limitParam) ? Math.max(10, Math.min(limitParam, 100)) : 10;

  const pageParam = typeof params.page === "string" ? Number(params.page) : 1;
  const page = Number.isSafeInteger(pageParam) && pageParam > 0 ? pageParam : 1;

  const hiddenIdsPromise = listHiddenVacancyIds();
  const [vacancyItems, stats, facets, appliedIds, hiddenIds] = await Promise.all([
    hiddenIdsPromise.then((hiddenVacancyIds) => listVacancySummaries({ search, qaType: qaType as never, experienceLevel: experienceLevel as never, workFormat: workFormat as never, source: source as never, onlyRelevant, sort, limit: visibleLimit + 1, offset: (page - 1) * visibleLimit, hiddenVacancyIds })),
    getVacancyStats(),
    getVacancyFacetCounts(),
    listAppliedVacancyIds(),
    hiddenIdsPromise,
  ]);
  const hasMore = vacancyItems.length > visibleLimit;
  const visibleVacancies = hasMore ? vacancyItems.slice(0, visibleLimit) : vacancyItems;
  const [cachedResumeMatches, applicationsMap, relatedStatuses] = await Promise.all([
    listCachedResumeMatchesForVacancies(visibleVacancies),
    listApplicationsByVacancyIds(visibleVacancies.map((item) => item.id)),
    findRelatedVacancyStatuses(visibleVacancies, appliedIds, hiddenIds),
  ]);

  const buildVacanciesUrl = (nextPage: number) => {
    const query = new URLSearchParams();
    if (search) query.set("search", search);
    if (qaType && qaType !== "all") query.set("qaType", qaType);
    if (experienceLevel && experienceLevel !== "all") query.set("experienceLevel", experienceLevel);
    if (workFormat && workFormat !== "all") query.set("workFormat", workFormat);
    if (source && source !== "all") query.set("source", source);
    if (onlyRelevant) query.set("onlyRelevant", "true");
    if (sort !== "newest") query.set("sort", sort);
    query.set("limit", String(visibleLimit));
    query.set("page", String(nextPage));
    return `/vacancies?${query.toString()}#vacancy-list`;
  };

  return (
    <div className="flex flex-col gap-6">
      <PageIntro
        title="Relevant Vacancies"
        description="Browse new vacancies, compare them with your resume, and save interesting opportunities."
        meta={<><span className="inline-flex items-center gap-2 text-sm text-muted-foreground"><strong className="text-lg font-medium text-foreground">{stats.relevant}</strong> <JobText uk="релевантних" en="relevant" /></span><span className="text-border">·</span><span className="inline-flex items-center gap-2 text-sm text-muted-foreground"><strong className="text-lg font-medium text-foreground">{hiddenIds.length}</strong> <JobText uk="приховано" en="hidden" /></span></>}
      />

      <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_280px]">
        <div className="contents xl:sticky xl:top-24 xl:col-start-2 xl:row-start-1 xl:grid xl:content-start xl:gap-4 xl:self-start">
          <div className="order-1 xl:order-none">
            <VacancyFilters search={search} qaType={qaType} experienceLevel={experienceLevel} workFormat={workFormat} source={source} sort={sort} />
          </div>
          <aside className="order-3 grid content-start gap-4 xl:order-none">
            <Card size="sm">
              <CardHeader className="pb-2"><CardTitle>Джерела</CardTitle><CardDescription>Кількість вакансій у базі.</CardDescription></CardHeader>
              <CardContent className="divide-y divide-border">{facets.sources.map((item) => <div key={item.value} className="flex min-h-10 items-center justify-between py-2 text-sm"><span>{formatFacetLabel(item.value)}</span><Badge variant="outline">{item.count}</Badge></div>)}</CardContent>
            </Card>

            <Card size="sm">
              <CardHeader className="pb-2"><CardTitle>Напрям QA</CardTitle><CardDescription>Розподіл за напрямами тестування.</CardDescription></CardHeader>
              <CardContent className="divide-y divide-border">{facets.qaTypes.map((item) => <div key={item.value} className="flex min-h-10 items-center justify-between py-2 text-sm"><span>{formatFacetLabel(item.value)}</span><Badge variant="outline">{item.count}</Badge></div>)}</CardContent>
            </Card>

            <Card size="sm">
              <CardHeader className="pb-2"><CardTitle>Формат роботи</CardTitle><CardDescription>Віддалено, офіс або гібрид.</CardDescription></CardHeader>
              <CardContent className="divide-y divide-border">{facets.workFormats.map((item) => <div key={item.value} className="flex min-h-10 items-center justify-between py-2 text-sm"><span>{formatFacetLabel(item.value)}</span><Badge variant="outline">{item.count}</Badge></div>)}</CardContent>
            </Card>
          </aside>
        </div>
        <div id="vacancy-list" className="order-2 grid min-w-0 content-start scroll-mt-24 gap-3 xl:order-none xl:col-start-1 xl:row-start-1">
          {visibleVacancies.length > 0 ? visibleVacancies.map((vacancyRow) => {
            const vacancy = { ...vacancyRow };
            delete vacancy.matchDescription;
            const application = applicationsMap.get(vacancy.id);
            return (
              <VacancyCardWithActions
                key={vacancy.id}
                vacancy={vacancy}
                detailsHref={vacancyDetailsHref(vacancy.id, buildVacanciesUrl(page))}
                relatedStatus={relatedStatuses.get(vacancy.id)}
                score={cachedResumeMatches.get(vacancy.id)?.matchPercentage}
                application={application ? {
                  vacancyId: application.vacancyId,
                  applicationDate: application.applicationDate.toISOString(),
                  responseStatus: application.responseStatus,
                  responseDate: application.responseDate?.toISOString() ?? null,
                  notes: application.notes,
                } : null}
                applicationAction={
                  <ApplicationActionButton
                    vacancyId={vacancy.id}
                    application={application ? {
                      vacancyId: application.vacancyId,
                      applicationDate: application.applicationDate.toISOString(),
                      responseStatus: application.responseStatus,
                      responseDate: application.responseDate?.toISOString() ?? null,
                      notes: application.notes,
                    } : null}
                  />
                }
                isHidden={hiddenIds.includes(vacancy.id)}
              />
            );
          }) : (
            <VacancyFeedEmpty
              mode={vacancyFeedEmptyMode(page, { search, qaType, experienceLevel, workFormat, source, onlyRelevant })}
              firstPageHref={buildVacanciesUrl(1)}
            />
          )}

          {hasMore || page > 1 ? (
            <div className="flex flex-col items-center gap-3 pt-3">
              <p className="text-sm text-muted-foreground">{visibleVacancies.length > 0 ? `${(page - 1) * visibleLimit + 1}–${(page - 1) * visibleLimit + visibleVacancies.length}` : "0"}</p>
              <nav aria-label="Vacancy pages" className="flex flex-wrap items-center justify-center gap-2">
                {page > 1 && <Link href={buildVacanciesUrl(page - 1)} className={buttonVariants({ variant: "outline", size: "sm" })}>← Previous</Link>}
                {page > 1 && <Link href={buildVacanciesUrl(page - 1)} className={buttonVariants({ variant: "outline", size: "sm" })}>{page - 1}</Link>}
                <span aria-current="page" className={buttonVariants({ variant: "secondary", size: "sm" })}>{page}</span>
                {hasMore && <Link href={buildVacanciesUrl(page + 1)} className={buttonVariants({ variant: "outline", size: "sm" })}>{page + 1}</Link>}
                {hasMore && <Link href={buildVacanciesUrl(page + 1)} className={buttonVariants({ variant: "outline", size: "sm" })}>Next →</Link>}
              </nav>
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}
