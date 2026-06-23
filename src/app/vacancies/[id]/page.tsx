import Link from "next/link";
import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { format } from "date-fns";
import {
  ArrowUpRightIcon,
  BookmarkCheckIcon,
  BookmarkIcon,
  Building2Icon,
  Clock3Icon,
  EyeIcon,
  EyeOffIcon,
  MapPinIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { CoverLetterBlock } from "@/components/vacancies/cover-letter-block";
import { ResumeMatchBlock } from "@/components/vacancies/resume-match-block";
import { VacancyTranslationBlock } from "@/components/vacancies/vacancy-translation-block";
import { getCachedCoverLetterForVacancy } from "@/server/services/cover-letter-service";
import { getCachedResumeMatchForVacancy } from "@/server/services/resume-match-service";
import {
  getVacancyLibraryState,
  hideVacancy,
  saveVacancy,
  unhideVacancy,
  unsaveVacancy,
} from "@/server/services/vacancy-library-service";
import { getVacancyById } from "@/server/services/vacancy-query-service";

export default async function VacancyDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [vacancy, cachedResumeMatch, cachedCoverLetter, libraryState] = await Promise.all([
    getVacancyById(id),
    getCachedResumeMatchForVacancy(id),
    getCachedCoverLetterForVacancy(id),
    getVacancyLibraryState(id),
  ]);

  if (!vacancy) {
    notFound();
  }

  const publishedAt = vacancy.publishedAt ?? vacancy.discoveredAt;

  async function saveAction() {
    "use server";
    await saveVacancy(id);
    revalidatePath("/vacancies");
    revalidatePath("/saved");
    revalidatePath(`/vacancies/${id}`);
  }

  async function unsaveAction() {
    "use server";
    await unsaveVacancy(id);
    revalidatePath("/vacancies");
    revalidatePath("/saved");
    revalidatePath(`/vacancies/${id}`);
  }

  async function hideAction() {
    "use server";
    await hideVacancy(id);
    revalidatePath("/vacancies");
    revalidatePath("/hidden");
    revalidatePath(`/vacancies/${id}`);
  }

  async function unhideAction() {
    "use server";
    await unhideVacancy(id);
    revalidatePath("/vacancies");
    revalidatePath("/hidden");
    revalidatePath(`/vacancies/${id}`);
  }

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
        <Card className="border-none bg-[linear-gradient(135deg,#0f172a_0%,#1e293b_48%,#0f766e_100%)] text-white ring-0">
          <CardHeader className="gap-4">
            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary">{vacancy.source}</Badge>
              <Badge variant="secondary">{vacancy.qaType}</Badge>
              <Badge variant="secondary">{vacancy.experienceLevel}</Badge>
              <Badge variant="secondary">{vacancy.workFormat}</Badge>
            </div>
            <CardTitle className="text-3xl">{vacancy.title}</CardTitle>
            <div className="flex flex-wrap gap-4 text-sm text-white/80">
              <span className="inline-flex items-center gap-1.5">
                <Building2Icon className="size-4" />
                {vacancy.companyName}
              </span>
              {vacancy.locationNormalized && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPinIcon className="size-4" />
                  {vacancy.locationNormalized}
                </span>
              )}
              {publishedAt && (
                <span className="inline-flex items-center gap-1.5">
                  <Clock3Icon className="size-4" />
                  {format(publishedAt, "PPP p")}
                </span>
              )}
            </div>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-3">
            <a
              href={vacancy.vacancyUrl}
              target="_blank"
              rel="noreferrer"
              className={cn(
                buttonVariants({ variant: "secondary" }),
                "bg-white text-slate-950 hover:bg-white/90"
              )}
            >
              Apply on Original Site
              <ArrowUpRightIcon data-icon="inline-end" />
            </a>
            {libraryState.isSaved ? (
              <form action={unsaveAction}>
                <Button
                  type="submit"
                  variant="outline"
                  className="border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                >
                  <BookmarkCheckIcon data-icon="inline-start" />
                  Saved
                </Button>
              </form>
            ) : (
              <form action={saveAction}>
                <Button
                  type="submit"
                  variant="outline"
                  className="border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                >
                  <BookmarkIcon data-icon="inline-start" />
                  Save Job
                </Button>
              </form>
            )}
            {libraryState.isHidden ? (
              <form action={unhideAction}>
                <Button
                  type="submit"
                  variant="ghost"
                  className="text-white hover:bg-white/15 hover:text-white"
                >
                  <EyeIcon data-icon="inline-start" />
                  Unhide
                </Button>
              </form>
            ) : (
              <form action={hideAction}>
                <Button
                  type="submit"
                  variant="ghost"
                  className="text-white hover:bg-white/15 hover:text-white"
                >
                  <EyeOffIcon data-icon="inline-start" />
                  Not a fit
                </Button>
              </form>
            )}
            <Link
              href="/vacancies"
              className={cn(
                buttonVariants({ variant: "outline" }),
                "border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white"
              )}
            >
              Back to Job Feed
            </Link>
          </CardContent>
        </Card>

        <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
          <Card>
            <CardHeader>
              <CardTitle>Description</CardTitle>
            </CardHeader>
            <CardContent className="prose prose-slate max-w-none text-sm leading-7">
              <div dangerouslySetInnerHTML={{ __html: vacancy.description || "<p>No description provided.</p>" }} />
            </CardContent>
          </Card>

          <div className="grid gap-4 self-start">
            <Card size="sm">
              <CardHeader>
                <CardTitle>Match with active resume</CardTitle>
              </CardHeader>
              <CardContent className="text-3xl font-semibold">
                {cachedResumeMatch ? `${cachedResumeMatch.matchPercentage}/100` : "—"}
              </CardContent>
            </Card>

            <Card size="sm">
              <CardHeader>
                <CardTitle>Technologies</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {vacancy.technologies.length > 0 ? (
                  vacancy.technologies.map((technology) => (
                    <Badge key={technology} variant="outline">
                      {technology}
                    </Badge>
                  ))
                ) : (
                  <span className="text-sm text-muted-foreground">
                    No technologies extracted yet.
                  </span>
                )}
              </CardContent>
            </Card>

            <Card size="sm">
              <CardHeader>
                <CardTitle>Metadata</CardTitle>
              </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-muted-foreground">Relevant</span>
                    <Badge variant={vacancy.isRelevant ? "default" : "outline"}>
                      {String(vacancy.isRelevant)}
                    </Badge>
                  </div>
                  {!cachedResumeMatch && (
                    <p className="text-muted-foreground">
                      Upload and activate a resume to see the resume match score.
                    </p>
                  )}
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-muted-foreground">Employment</span>
                    <span>{vacancy.employmentType ?? "Not specified"}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">Salary</span>
                  <span>
                    {vacancy.salaryCurrency && vacancy.salaryMin
                      ? `${vacancy.salaryMin}-${vacancy.salaryMax ?? vacancy.salaryMin} ${vacancy.salaryCurrency}`
                      : "Not specified"}
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        <ResumeMatchBlock vacancyId={vacancy.id} initialResult={cachedResumeMatch} />
        <VacancyTranslationBlock vacancyId={vacancy.id} />
        <CoverLetterBlock vacancyId={vacancy.id} initialLetter={cachedCoverLetter} />
    </div>
  );
}
