import Link from "next/link";
import { revalidatePath } from "next/cache";

import { ApplicationActionButton } from "@/components/applications/application-action-button";
import { VacancyCardWithActions } from "@/components/vacancies/vacancy-card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  listApplicationsByVacancyIds,
} from "@/server/services/application-service";
import { hideVacancy, listHiddenVacancies, unhideVacancy } from "@/server/services/vacancy-library-service";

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

  async function hideAction(formData: FormData) {
    "use server";
    const id = formData.get("id");
    if (typeof id !== "string") return;
    await hideVacancy(id);
    revalidatePath("/hidden");
    revalidatePath(`/vacancies/${id}`);
  }

  async function unhideAction(formData: FormData) {
    "use server";
    const id = formData.get("id");
    if (typeof id !== "string") return;
    await unhideVacancy(id);
    revalidatePath("/hidden");
    revalidatePath("/vacancies");
    revalidatePath(`/vacancies/${id}`);
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="grid gap-4 xl:grid-cols-[1.3fr_0.7fr]">
        <Card className="border-none bg-[linear-gradient(135deg,#3f0d12_0%,#a61e4d_50%,#fda4af_100%)] text-white ring-0">
          <CardHeader>
            <Badge variant="secondary">Hidden Jobs</Badge>
            <CardTitle className="text-3xl">Hidden Jobs</CardTitle>
            <CardDescription className="max-w-2xl text-white/78">Hidden vacancies are removed from the main feed until you restore them here.</CardDescription>
          </CardHeader>
        </Card>

        <Card size="sm"><CardHeader><CardTitle>Total hidden</CardTitle></CardHeader><CardContent className="text-3xl font-semibold">{allItems.length}</CardContent></Card>
      </section>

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
              hideAction={hideAction}
              unhideAction={unhideAction}
            />
          );
        }) : (
          <Card>
            <CardHeader>
              <CardTitle>No hidden vacancies</CardTitle>
              <CardDescription>Hidden vacancies from the live feed will appear here for recovery.</CardDescription>
            </CardHeader>
          </Card>
        )}

        {hasMore ? <div className="flex justify-center pt-2"><Link href={buildUrl(visibleLimit + 10)} className={buttonVariants({ variant: "outline" })}>Load more</Link></div> : null}
      </section>
    </div>
  );
}
