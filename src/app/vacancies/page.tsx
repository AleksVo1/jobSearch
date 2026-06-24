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

function formatFacetLabel(value: string) {
  switch (value) {
    case "dou":
      return "DOU";
    case "djinni":
      return "Djinni";
    case "jooble":
      return "Jooble";
    case "greenhouse":
      return "Greenhouse";
    case "unknown":
      return "Not specified";
    case "mixed":
      return "Manual + Automation";
    default:
      return value
        .split("_")
        .map((item) => item.charAt(0).toUpperCase() + item.slice(1))
        .join(" ");
  }
}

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
      <section className="grid gap-4 xl:grid-cols-[1.45fr_0.85fr]">
        <Card className="overflow-hidden border-none bg-[linear-gradient(135deg,#e0f2fe_0%,#eef2ff_54%,#ffffff_100%)] shadow-sm ring-1 ring-sky-200/70">
          <CardHeader className="gap-4">
            <div className="flex flex-wrap gap-2">
              <Badge className="rounded-full bg-slate-950 text-white hover:bg-slate-950">
                Job Feed
              </Badge>
              <Badge variant="outline" className="rounded-full border-sky-200 bg-white/70 text-slate-700">
                Resume-ranked QA roles
              </Badge>
            </div>
            <div>
              <CardTitle className="text-3xl text-slate-950 sm:text-4xl">
                Relevant QA Vacancies
              </CardTitle>
              <CardDescription className="mt-3 max-w-2xl text-base text-slate-600">
                Browse QA roles from connected sources, filter by level, work format, and source, then save the most relevant opportunities.
              </CardDescription>
            </div>
          </CardHeader>
        </Card>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
          <Card size="sm" className="border border-white/80 bg-white/84 shadow-sm backdrop-blur-sm">
            <CardHeader>
              <CardTitle>Best Matches</CardTitle>
            </CardHeader>
            <CardContent className="flex items-end justify-between gap-3 text-3xl font-semibold">
              <span>{stats.relevant}</span>
              <Badge className="rounded-full bg-emerald-100 text-emerald-800 hover:bg-emerald-100">
                Strong fit
              </Badge>
            </CardContent>
          </Card>
          <Card size="sm" className="border border-white/80 bg-white/84 shadow-sm backdrop-blur-sm">
            <CardHeader>
              <CardTitle>New Today</CardTitle>
            </CardHeader>
            <CardContent className="flex items-end justify-between gap-3 text-3xl font-semibold">
              <span>{stats.fresh24h}</span>
              <Badge className="rounded-full bg-sky-100 text-sky-800 hover:bg-sky-100">
                Fresh roles
              </Badge>
            </CardContent>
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

      <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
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
              title="We are scanning the boards!"
              description="Your job feed is currently empty. Our parsers are working in the background to fetch the latest opportunities based on your sources."
              action={
                <div className="flex flex-wrap gap-2">
                  <Link href="/settings" className={buttonVariants({ size: "sm" })}>
                    Check Sources Settings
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
          <Card size="sm" className="border border-white/80 bg-white/84 shadow-sm backdrop-blur-sm">
            <CardHeader>
              <CardTitle>Sources</CardTitle>
              <CardDescription>Connected boards contributing roles right now.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {facets.sources.map((item) => (
                <div key={item.value} className="flex items-center justify-between rounded-2xl bg-slate-50 px-3 py-2 text-sm">
                  <span>{formatFacetLabel(item.value)}</span>
                  <Badge variant="outline">{item.count}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card size="sm" className="border border-white/80 bg-white/84 shadow-sm backdrop-blur-sm">
            <CardHeader>
              <CardTitle>QA Mix</CardTitle>
              <CardDescription>Role types available in the current feed.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {facets.qaTypes.map((item) => (
                <div key={item.value} className="flex items-center justify-between rounded-2xl bg-slate-50 px-3 py-2 text-sm">
                  <span>{formatFacetLabel(item.value)}</span>
                  <Badge variant="outline">{item.count}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card size="sm" className="border border-white/80 bg-white/84 shadow-sm backdrop-blur-sm">
            <CardHeader>
              <CardTitle>Work Format</CardTitle>
              <CardDescription>Remote, hybrid, and office availability.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {facets.workFormats.map((item) => (
                <div key={item.value} className="flex items-center justify-between rounded-2xl bg-slate-50 px-3 py-2 text-sm">
                  <span>{formatFacetLabel(item.value)}</span>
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
