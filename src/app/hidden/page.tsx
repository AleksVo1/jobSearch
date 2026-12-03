
import { ApplicationActionButton } from "@/components/applications/application-action-button";
import { LoadMoreLink } from "@/components/common/load-more-link";
import { PageIntro } from "@/components/common/page-intro";
import { VacancyCardWithActions } from "@/components/vacancies/vacancy-card";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  listApplicationsByVacancyIds,
} from "@/server/services/application-service";
import { listHiddenVacancies } from "@/server/services/vacancy-library-service";

export const dynamic = "force-dynamic";

export default async function HiddenPage({ searchParams }: { searchParams?: Promise<Record<string, string | string[] | undefined>>; }) {
  const params = ((await searchParams) ?? {}) as Record<string, string | string[] | undefined>;
  const limitParam = typeof params.limit === "string" ? Number.parseInt(params.limit, 10) : NaN;
  const visibleLimit = Number.isFinite(limitParam) ? Math.max(10, Math.min(limitParam, 100)) : 10;

  const allItems = await listHiddenVacancies();
  const hasMore = allItems.length > visibleLimit;
  const items = hasMore ? allItems.slice(0, visibleLimit) : allItems;
  const applicationsMap = await listApplicationsByVacancyIds(items.map((item) => item.id));

  const buildUrl = (nextLimit: number) => `/hidden?limit=${nextLimit}`;

  return (
    <div className="flex flex-col gap-6">
      <PageIntro title="Hidden vacancies" description="Hidden vacancies stay outside the main feed until you restore them." meta={<span className="text-sm text-muted-foreground"><strong className="text-lg font-medium text-foreground">{allItems.length}</strong> hidden</span>} />

      <section className="grid gap-4">
        {items.length > 0 ? items.map((vacancy) => {
          const application = applicationsMap.get(vacancy.id);
          return (
            <VacancyCardWithActions
              key={vacancy.id}
              vacancy={vacancy}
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
          <Card>
            <CardHeader>
              <CardTitle>No hidden vacancies</CardTitle>
              <CardDescription>Hidden vacancies from the live feed will appear here when they are ready to restore.</CardDescription>
            </CardHeader>
          </Card>
        )}

        {hasMore ? <div className="flex justify-center pt-2"><LoadMoreLink href={buildUrl(visibleLimit + 10)} /></div> : null}
      </section>
    </div>
  );
}
