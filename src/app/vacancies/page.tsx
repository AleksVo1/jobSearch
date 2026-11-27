import Link from "next/link";

import { EmptyState } from "@/components/common/empty-state";
import { PageIntro } from "@/components/common/page-intro";
import { ApplicationActionButton } from "@/components/applications/application-action-button";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { VacancyCardWithActions } from "@/components/vacancies/vacancy-card";
import { VacancyFilters } from "@/components/vacancies/vacancy-filters";
import { getVacancyFacetCounts, getVacancyStats, listVacancies } from "@/server/services/vacancy-query-service";
import { listCachedResumeMatchesForVacancies } from "@/server/services/resume-match-service";
import { findRelatedVacancyStatuses } from "@/server/services/vacancy-duplicate-status";
import {
  listAppliedVacancyIds,
  listApplicationsByVacancyIds,
} from "@/server/services/application-service";
import {
  hideVacancy,
  listHiddenVacancyIds,
  unhideVacancy,
} from "@/server/services/vacancy-library-service";
import { revalidatePath } from "next/cache";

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

  const [vacancyItems, stats, facets, appliedIds, hiddenIds] = await Promise.all([
    listVacancies({ search, qaType: qaType as never, experienceLevel: experienceLevel as never, workFormat: workFormat as never, source: source as never, onlyRelevant, sort, limit: visibleLimit + 1, offset: (page - 1) * visibleLimit }),
    getVacancyStats(),
    getVacancyFacetCounts(),
    listAppliedVacancyIds(),
    listHiddenVacancyIds(),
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
    if (sort !== "newest") query.set("sort", sort);
    query.set("limit", String(visibleLimit));
    query.set("page", String(nextPage));
    return `/vacancies?${query.toString()}#vacancy-list`;
  };

  async function hideAction(formData: FormData) {
    "use server";
    const id = formData.get("id");
    if (typeof id !== "string") return;
    await hideVacancy(id);
    revalidatePath("/vacancies");
    revalidatePath("/hidden");
    revalidatePath(`/vacancies/${id}`);
  }

  async function unhideAction(formData: FormData) {
    "use server";
    const id = formData.get("id");
    if (typeof id !== "string") return;
    await unhideVacancy(id);
    revalidatePath("/vacancies");
    revalidatePath("/hidden");
    revalidatePath(`/vacancies/${id}`);
  }

  return (
    <div className="flex flex-col gap-6">
      <PageIntro
        title="Relevant vacancies"
        description="Filter vacancies from connected sources by QA direction, experience, work format, and publication source."
        meta={<><span className="inline-flex items-center gap-2 text-sm text-muted-foreground"><strong className="text-lg font-medium text-foreground">{stats.relevant}</strong> relevant</span><span className="text-border">•</span><span className="inline-flex items-center gap-2 text-sm text-muted-foreground"><strong className="text-lg font-medium text-foreground">{appliedIds.length}</strong> applications tracked</span></>}
      />

      <VacancyFilters search={search} qaType={qaType} experienceLevel={experienceLevel} workFormat={workFormat} source={source} sort={sort} />

      <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_280px]">
        <div id="vacancy-list" className="grid scroll-mt-24 gap-3">
          {visibleVacancies.length > 0 ? visibleVacancies.map((vacancy) => {
            const application = applicationsMap.get(vacancy.id);
            return (
              <VacancyCardWithActions
                key={vacancy.id}
                vacancy={vacancy}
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
                hideAction={hideAction}
                unhideAction={unhideAction}
              />
            );
          }) : (
            <EmptyState
              title="No vacancies found"
              description="No vacancies match the selected filters. Change the search criteria or update the connected sources."
              action={<div className="flex flex-wrap gap-2"><Link href="/settings" className={buttonVariants({ size: "sm" })}>Open source settings</Link></div>}
            />
          )}

          {hasMore || page > 1 ? (
            <div className="flex justify-center pt-2">
              {page > 1 && <Link href={buildVacanciesUrl(page - 1)} className={buttonVariants({ variant: "outline" })}>Previous</Link>}
              <span className="px-4 py-2 text-sm">Page {page}</span>
              {hasMore && <Link href={buildVacanciesUrl(page + 1)} className={buttonVariants({ variant: "outline" })}>Next</Link>}
            </div>
          ) : null}
        </div>

        <div className="grid gap-4 self-start xl:sticky xl:top-24">
          <Card size="sm">
            <CardHeader><CardTitle>Vacancy sources</CardTitle><CardDescription>Sources represented in the current feed.</CardDescription></CardHeader>
            <CardContent className="divide-y divide-border">{facets.sources.map((item) => <div key={item.value} className="flex min-h-10 items-center justify-between py-2 text-sm"><span>{formatFacetLabel(item.value)}</span><Badge variant="outline">{item.count}</Badge></div>)}</CardContent>
          </Card>

          <Card size="sm">
            <CardHeader><CardTitle>QA direction</CardTitle><CardDescription>Directions represented in the current feed.</CardDescription></CardHeader>
            <CardContent className="divide-y divide-border">{facets.qaTypes.map((item) => <div key={item.value} className="flex min-h-10 items-center justify-between py-2 text-sm"><span>{formatFacetLabel(item.value)}</span><Badge variant="outline">{item.count}</Badge></div>)}</CardContent>
          </Card>

          <Card size="sm">
            <CardHeader><CardTitle>Work Format</CardTitle><CardDescription>Remote, hybrid, and on-site opportunities.</CardDescription></CardHeader>
            <CardContent className="divide-y divide-border">{facets.workFormats.map((item) => <div key={item.value} className="flex min-h-10 items-center justify-between py-2 text-sm"><span>{formatFacetLabel(item.value)}</span><Badge variant="outline">{item.count}</Badge></div>)}</CardContent>
          </Card>
        </div>
      </section>
    </div>
  );
}
