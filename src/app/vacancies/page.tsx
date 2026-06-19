import Link from "next/link";
import { revalidatePath } from "next/cache";

import { EmptyState } from "@/components/common/empty-state";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { VacancyCardWithActions } from "@/components/vacancies/vacancy-card";
import { VacancyFilters } from "@/components/vacancies/vacancy-filters";
import { listVacancies, getVacancyFacetCounts, getVacancyStats } from "@/server/services/vacancy-query-service";
import { listCachedResumeMatchesForVacancies } from "@/server/services/resume-match-service";
import {
  hideVacancy,
  listHiddenVacancyIds,
  listSavedVacancyIds,
  saveVacancy,
  unhideVacancy,
  unsaveVacancy,
} from "@/server/services/vacancy-library-service";

export const dynamic = "force-dynamic";

export default async function VacanciesPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = ((await searchParams) ?? {}) as Record<string, string | string[] | undefined>;
  const search = typeof params.search === "string" ? params.search : undefined;
  const qaType = typeof params.qaType === "string" ? params.qaType : undefined;
  const experienceLevel =
    typeof params.experienceLevel === "string" ? params.experienceLevel : undefined;
  const workFormat =
    typeof params.workFormat === "string" ? params.workFormat : undefined;
  const source = typeof params.source === "string" ? params.source : undefined;
  const sort =
    typeof params.sort === "string" && params.sort === "oldest"
      ? "oldest"
      : "newest";
  const limitParam = typeof params.limit === "string" ? Number.parseInt(params.limit, 10) : NaN;
  const visibleLimit = Number.isFinite(limitParam)
    ? Math.max(10, Math.min(limitParam, 100))
    : 10;

  const [vacancyItems, stats, facets, savedIds, hiddenIds] = await Promise.all([
    listVacancies({
      search,
      qaType: qaType as never,
      experienceLevel: experienceLevel as never,
      workFormat: workFormat as never,
      source: source as never,
      onlyRelevant: true,
      sort,
      limit: visibleLimit + 1,
    }),
    getVacancyStats(),
    getVacancyFacetCounts(),
    listSavedVacancyIds(),
    listHiddenVacancyIds(),
  ]);
  const hasMore = vacancyItems.length > visibleLimit;
  const visibleVacancies = hasMore ? vacancyItems.slice(0, visibleLimit) : vacancyItems;
  const cachedResumeMatches = await listCachedResumeMatchesForVacancies(visibleVacancies);

  const buildVacanciesUrl = (nextLimit: number) => {
    const query = new URLSearchParams();
    if (search) query.set("search", search);
    if (qaType && qaType !== "all") query.set("qaType", qaType);
    if (experienceLevel && experienceLevel !== "all") query.set("experienceLevel", experienceLevel);
    if (workFormat && workFormat !== "all") query.set("workFormat", workFormat);
    if (source && source !== "all") query.set("source", source);
    if (sort !== "newest") query.set("sort", sort);
    query.set("limit", String(nextLimit));

    return `/vacancies?${query.toString()}#vacancy-list`;
  };

  async function saveAction(formData: FormData) {
    "use server";
    const id = formData.get("id");
    if (typeof id !== "string") return;
    await saveVacancy(id);
    revalidatePath("/vacancies");
    revalidatePath("/saved");
    revalidatePath(`/vacancies/${id}`);
  }

  async function unsaveAction(formData: FormData) {
    "use server";
    const id = formData.get("id");
    if (typeof id !== "string") return;
    await unsaveVacancy(id);
    revalidatePath("/vacancies");
    revalidatePath("/saved");
    revalidatePath(`/vacancies/${id}`);
  }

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
        <section className="grid gap-4 xl:grid-cols-[1.3fr_0.7fr]">
          <Card className="border-none bg-[radial-gradient(circle_at_top_left,#eff6ff_0%,#dbeafe_35%,#f8fafc_100%)] ring-1 ring-sky-200/70">
            <CardHeader>
              <CardTitle className="text-3xl text-slate-950">
                Relevant vacancies from connected sources
              </CardTitle>
              <CardDescription className="max-w-2xl text-slate-600">
                Browse the latest roles from your connected sources in one clean list.
              </CardDescription>
            </CardHeader>
          </Card>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
            <Card size="sm">
              <CardHeader>
                <CardTitle>Total relevant</CardTitle>
              </CardHeader>
              <CardContent className="text-3xl font-semibold">{stats.relevant}</CardContent>
            </Card>
            <Card size="sm">
              <CardHeader>
                <CardTitle>Fresh in 24h</CardTitle>
              </CardHeader>
              <CardContent className="text-3xl font-semibold">{stats.fresh24h}</CardContent>
            </Card>
          </div>
        </section>

        <VacancyFilters
          search={search}
          qaType={qaType}
          experienceLevel={experienceLevel}
          workFormat={workFormat}
          source={source}
          sort={sort}
        />

        <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_280px]">
          <div id="vacancy-list" className="grid scroll-mt-24 gap-4">
            {visibleVacancies.length > 0 ? (
              visibleVacancies.map((vacancy) => (
                <VacancyCardWithActions
                  key={vacancy.id}
                  vacancy={vacancy}
                  score={cachedResumeMatches.get(vacancy.id)?.matchPercentage}
                  isSaved={savedIds.includes(vacancy.id)}
                  isHidden={hiddenIds.includes(vacancy.id)}
                  saveAction={saveAction}
                  unsaveAction={unsaveAction}
                  hideAction={hideAction}
                  unhideAction={unhideAction}
                />
              ))
            ) : (
              <EmptyState
                title="No vacancies found"
                description="Try widening the search, switching the source, or resetting the active filters to return to the live feed."
                action={
                  <div className="flex flex-wrap gap-2">
                    <Link
                      href="/vacancies"
                      className={buttonVariants({ variant: "outline", size: "sm" })}
                    >
                      Reset filters
                    </Link>
                    <Link
                      href="/sources"
                      className={buttonVariants({ size: "sm" })}
                    >
                      Check source health
                    </Link>
                  </div>
                }
              />
            )}

            {hasMore ? (
              <div className="flex justify-center pt-2">
                <Link
                  href={buildVacanciesUrl(visibleLimit + 10)}
                  className={buttonVariants({ variant: "outline" })}
                >
                  Load more
                </Link>
              </div>
            ) : null}
          </div>

          <div className="grid gap-4 self-start xl:sticky xl:top-24">
            <Card size="sm">
              <CardHeader>
                <CardTitle>Sources</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {facets.sources.map((item) => (
                  <div key={item.value} className="flex items-center justify-between text-sm">
                    <span className="capitalize">{item.value}</span>
                    <Badge variant="outline">{item.count}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card size="sm">
              <CardHeader>
                <CardTitle>QA mix</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {facets.qaTypes.map((item) => (
                  <div key={item.value} className="flex items-center justify-between text-sm">
                    <span className="capitalize">{item.value}</span>
                    <Badge variant="outline">{item.count}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card size="sm">
              <CardHeader>
                <CardTitle>Work format</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {facets.workFormats.map((item) => (
                  <div key={item.value} className="flex items-center justify-between text-sm">
                    <span className="capitalize">{item.value}</span>
                    <Badge variant="outline">{item.count}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </section>
    </div>
  );
}
