
import { ApplicationActionButton } from "@/components/applications/application-action-button";
import Link from "next/link";
import { HiddenPageEmpty, HiddenPageIntro, HiddenPaginationText } from "@/components/vacancies/hidden-page-text";
import { experienceLevels, qaTypes, vacancyFacet, vacancySources, workFormats } from "@/features/vacancies/types";
import { vacancyDetailsHref } from "@/features/vacancies/list-navigation";
import { VacancyCardWithActions } from "@/components/vacancies/vacancy-card";
import { VacancyFilters } from "@/components/vacancies/vacancy-filters";
import { buttonVariants } from "@/components/ui/button";
import { listCachedResumeMatchesForVacancies } from "@/server/services/resume-match-service";
import {
  listApplicationsByVacancyIds,
} from "@/server/services/application-service";
import { listHiddenVacancySummaries } from "@/server/services/vacancy-library-service";

export const dynamic = "force-dynamic";

export default async function HiddenPage({ searchParams }: { searchParams?: Promise<Record<string, string | string[] | undefined>>; }) {
  const params = ((await searchParams) ?? {}) as Record<string, string | string[] | undefined>;
  const search = typeof params.search === "string" ? params.search.trim() : "";
  const qaType = vacancyFacet(params.qaType, qaTypes) ?? "all";
  const experienceLevel = vacancyFacet(params.experienceLevel, experienceLevels) ?? "all";
  const workFormat = vacancyFacet(params.workFormat, workFormats) ?? "all";
  const source = vacancyFacet(params.source, vacancySources) ?? "all";
  const sort = params.sort === "oldest" ? "oldest" : "newest";

  const allItems = await listHiddenVacancySummaries();
  const filtered = allItems.filter((item) =>
    (!search || [item.title, item.companyName, item.description, item.locationNormalized].some((value) => value?.toLowerCase().includes(search.toLowerCase()))) &&
    (qaType === "all" || item.qaType === qaType) &&
    (experienceLevel === "all" || item.experienceLevel === experienceLevel) &&
    (workFormat === "all" || item.workFormat === workFormat) &&
    (source === "all" || item.source === source)
  ).sort((a, b) => {
    const dateDiff = (a.publishedAt ?? a.discoveredAt).getTime() - (b.publishedAt ?? b.discoveredAt).getTime();
    return (sort === "oldest" ? dateDiff : -dateDiff) || a.id.localeCompare(b.id);
  });
  const requestedPage = typeof params.page === "string" ? Number(params.page) : 1;
  const page = Math.min(Math.max(1, Number.isSafeInteger(requestedPage) ? requestedPage : 1), Math.max(1, Math.ceil(filtered.length / 10)));
  const items = filtered.slice((page - 1) * 10, page * 10);
  const [applicationsMap, matches] = await Promise.all([listApplicationsByVacancyIds(items.map((item) => item.id)), listCachedResumeMatchesForVacancies(items)]);

  const buildUrl = (nextPage: number) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries({ search, qaType, experienceLevel, workFormat, source, sort })) {
      if (value && (key === "search" || value !== "all")) query.set(key, value);
    }
    query.set("page", String(nextPage));
    return `/hidden?${query.toString()}#hidden-list`;
  };

  return (
    <div className="flex flex-col gap-6">
      <HiddenPageIntro count={allItems.length} />

      <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_280px]">
        <aside className="self-start xl:sticky xl:top-24 xl:col-start-2 xl:row-start-1"><VacancyFilters basePath="/hidden" search={search} qaType={qaType} experienceLevel={experienceLevel} workFormat={workFormat} source={source} sort={sort} /></aside>
        <div id="hidden-list" className="grid content-start scroll-mt-24 gap-3 xl:col-start-1 xl:row-start-1">
        {items.length > 0 ? items.map((vacancyRow) => {
          const vacancy = { ...vacancyRow };
          delete vacancy.matchDescription;
          const application = applicationsMap.get(vacancy.id);
          return (
            <VacancyCardWithActions
              key={vacancy.id}
              vacancy={vacancy}
              detailsHref={vacancyDetailsHref(vacancy.id, buildUrl(page))}
              score={matches.get(vacancy.id)?.matchPercentage}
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
              isHidden
            />
          );
        }) : (
          <HiddenPageEmpty hasItems={allItems.length > 0} />
        )}

        {filtered.length > 10 ? <div className="flex items-center justify-center gap-2 pt-2">{page > 1 ? <Link href={buildUrl(page - 1)} className={buttonVariants({ variant: "outline" })}><HiddenPaginationText kind="previous" /></Link> : null}<span className="px-2 text-sm"><HiddenPaginationText kind="page" page={page} total={Math.ceil(filtered.length / 10)} /></span>{page * 10 < filtered.length ? <Link href={buildUrl(page + 1)} className={buttonVariants({ variant: "outline" })}><HiddenPaginationText kind="next" /></Link> : null}</div> : null}
        </div>
      </section>
    </div>
  );
}
