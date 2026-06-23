import { revalidatePath } from "next/cache";
import Link from "next/link";

import { EmptyState } from "@/components/common/empty-state";
import { VacancyCardWithActions } from "@/components/vacancies/vacancy-card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  hideVacancy,
  listHiddenVacancyIds,
  listSavedVacancies,
  unhideVacancy,
  unsaveVacancy,
} from "@/server/services/vacancy-library-service";

export const dynamic = "force-dynamic";

export default async function SavedPage() {
  const [items, hiddenIds] = await Promise.all([
    listSavedVacancies(),
    listHiddenVacancyIds(),
  ]);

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
            <CardDescription className="max-w-2xl text-white/78">
              Keep hand-picked vacancies in one place while continuing to browse the live feed.
            </CardDescription>
          </CardHeader>
        </Card>

        <Card size="sm">
          <CardHeader>
            <CardTitle>Total saved</CardTitle>
          </CardHeader>
          <CardContent className="text-3xl font-semibold">{items.length}</CardContent>
        </Card>
      </section>

      <section className="grid gap-4">
        {items.length > 0 ? (
          items.map((vacancy) => (
            <VacancyCardWithActions
              key={vacancy.id}
              vacancy={vacancy}
              isSaved
              isHidden={hiddenIds.includes(vacancy.id)}
              unsaveAction={unsaveAction}
              hideAction={hideAction}
              unhideAction={unhideAction}
            />
          ))
        ) : (
          <EmptyState
            title="No saved jobs yet."
            description="Found something interesting? Click the bookmark icon on any job card in the feed to save it here for later review."
            action={
              <Link
                href="/vacancies"
                className={buttonVariants({ size: "sm" })}
              >
                Back to Job Feed
              </Link>
            }
          />
        )}
      </section>
    </div>
  );
}
