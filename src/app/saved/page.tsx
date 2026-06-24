import { revalidatePath } from "next/cache";
import Link from "next/link";

import { EmptyState } from "@/components/common/empty-state";
import { VacancyCardWithActions } from "@/components/vacancies/vacancy-card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { hideVacancy, listHiddenVacancyIds, listSavedVacancies, unhideVacancy, unsaveVacancy } from "@/server/services/vacancy-library-service";

export const dynamic = "force-dynamic";

export default async function SavedPage({ searchParams }: { searchParams?: Promise<Record<string, string | string[] | undefined>>; }) {
  const params = ((await searchParams) ?? {}) as Record<string, string | string[] | undefined>;
  const limitParam = typeof params.limit === "string" ? Number.parseInt(params.limit, 10) : NaN;
  const visibleLimit = Number.isFinite(limitParam) ? Math.max(10, Math.min(limitParam, 100)) : 10;

  const [allItems, hiddenIds] = await Promise.all([listSavedVacancies(), listHiddenVacancyIds()]);
  const hasMore = allItems.length > visibleLimit;
  const items = hasMore ? allItems.slice(0, visibleLimit) : allItems;

  const buildUrl = (nextLimit: number) => `/saved?limit=${nextLimit}`;

  async function unsaveAction(formData: FormData) {
    "use server";
    const id = formData.get("id");
    if (typeof id !== "string") return;
    await unsaveVacancy(id);
    revalidatePath("/saved");
    revalidatePath("/vacancies");
    revalidatePath(`/vacancies/${id}`);
  }

  async function hideAction(formData: FormData) {
    "use server";
    const id = formData.get("id");
    if (typeof id !== "string") return;
    await hideVacancy(id);
    revalidatePath("/saved");
    revalidatePath("/hidden");
    revalidatePath("/vacancies");
    revalidatePath(`/vacancies/${id}`);
  }

  async function unhideAction(formData: FormData) {
    "use server";
    const id = formData.get("id");
    if (typeof id !== "string") return;
    await unhideVacancy(id);
    revalidatePath("/saved");
    revalidatePath("/hidden");
    revalidatePath("/vacancies");
    revalidatePath(`/vacancies/${id}`);
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="grid gap-4 xl:grid-cols-[1.3fr_0.7fr]">
        <Card className="border-none bg-[linear-gradient(135deg,#172554_0%,#2563eb_52%,#93c5fd_100%)] text-white ring-0">
          <CardHeader>
            <Badge variant="secondary">Saved Jobs</Badge>
            <CardTitle className="text-3xl">Saved Jobs</CardTitle>
          </CardHeader>
        </Card>

        <Card size="sm"><CardHeader><CardTitle>Total saved</CardTitle></CardHeader><CardContent className="text-3xl font-semibold">{allItems.length}</CardContent></Card>
      </section>

      <section className="grid gap-4">
        {items.length > 0 ? items.map((vacancy) => (
          <VacancyCardWithActions key={vacancy.id} vacancy={vacancy} isSaved isHidden={hiddenIds.includes(vacancy.id)} unsaveAction={unsaveAction} hideAction={hideAction} unhideAction={unhideAction} />
        )) : (
          <EmptyState title="No saved jobs yet." description="Found something interesting? Click the bookmark icon on any job card in the feed to save it here for later review." action={<Link href="/vacancies" className={buttonVariants({ size: "sm" })}>Back to Job Feed</Link>} />
        )}

        {hasMore ? <div className="flex justify-center pt-2"><Link href={buildUrl(visibleLimit + 10)} className={buttonVariants({ variant: "outline" })}>Load more</Link></div> : null}
      </section>
    </div>
  );
}
