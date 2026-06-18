import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { VacancyCard } from "@/components/vacancies/vacancy-card";
import { VacancyFilters } from "@/components/vacancies/vacancy-filters";
import { listVacancies, getVacancyFacetCounts, getVacancyStats } from "@/server/services/vacancy-query-service";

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

  const [vacancyItems, stats, facets] = await Promise.all([
    listVacancies({
      search,
      qaType: qaType as never,
      experienceLevel: experienceLevel as never,
      workFormat: workFormat as never,
      source: source as never,
      onlyRelevant: true,
    }),
    getVacancyStats(),
    getVacancyFacetCounts(),
  ]);

  return (
    <AppShell>
      <div className="flex flex-col gap-6">
        <section className="grid gap-4 xl:grid-cols-[1.3fr_0.7fr]">
          <Card className="border-none bg-[radial-gradient(circle_at_top_left,#eff6ff_0%,#dbeafe_35%,#f8fafc_100%)] ring-1 ring-sky-200/70">
            <CardHeader>
              <Badge variant="secondary">Live Vacancy Feed</Badge>
              <CardTitle className="text-3xl text-slate-950">
                Relevant QA vacancies from connected sources
              </CardTitle>
              <CardDescription className="max-w-2xl text-slate-600">
                The feed is now backed by Neon data, source connectors, QA relevance scoring, and cross-source deduplication.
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
        />

        <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div className="grid gap-4">
            {vacancyItems.length > 0 ? (
              vacancyItems.map((vacancy) => (
                <VacancyCard key={vacancy.id} vacancy={vacancy} />
              ))
            ) : (
              <Card>
                <CardHeader>
                  <CardTitle>No vacancies found</CardTitle>
                  <CardDescription>
                    Try widening the search or resetting one of the filters.
                  </CardDescription>
                </CardHeader>
              </Card>
            )}
          </div>

          <div className="grid gap-4 self-start">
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
    </AppShell>
  );
}
