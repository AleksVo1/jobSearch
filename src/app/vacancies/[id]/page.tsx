import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { format } from "date-fns";
import {
  ArrowUpRightIcon,
  Building2Icon,
  CalendarDaysIcon,
  MapPinIcon,
} from "lucide-react";

import { ApplicationActionButton } from "@/components/applications/application-action-button";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { JobText } from "@/components/common/job-text";
import { resolveVacancyListReturn } from "@/features/vacancies/list-navigation";
import { formatVacancySource } from "@/features/vacancies/types";
import { cn, safeExternalHref } from "@/lib/utils";
import { CoverLetterBlock } from "@/components/vacancies/cover-letter-block";
import { VacancyDescriptionCard } from "@/components/vacancies/vacancy-description-card";
import { VacancyVisibilityButton } from "@/components/vacancies/vacancy-visibility-button";
import { ResumeMatchBlock } from "@/components/vacancies/resume-match-block";
import { VacancyDetailLayout } from "@/components/vacancies/vacancy-detail-layout";
import { getCachedCoverLetterForVacancy } from "@/server/services/cover-letter-service";
import { getCachedResumeMatchForVacancy } from "@/server/services/resume-match-service";
import { getApplicationForVacancy } from "@/server/services/application-service";
import { isVacancyHidden } from "@/server/services/vacancy-library-service";
import { getVacancyById } from "@/server/services/vacancy-query-service";

const NEW_VACANCY_WINDOW_MS = 24 * 60 * 60 * 1000;

function isNewVacancy(discoveredAt: Date) {
  return Date.now() - discoveredAt.getTime() <= NEW_VACANCY_WINDOW_MS;
}

function formatVacancyFact(value: string | null | undefined) {
  if (!value || value === "unknown") return null;
  return value.split("_").map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(" ");
}

function formatSalary(minValue: string | null, maxValue: string | null, currency: string | null) {
  const min = minValue ? Number(minValue) : null;
  const max = maxValue ? Number(maxValue) : null;
  const lower = min && min > 0 ? min : max && max > 0 ? max : null;
  const upper = max && max > 0 ? max : lower;
  if (!lower || !upper) return "Не вказано";
  const fmt = (value: number) => new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value);
  const symbol = currency?.toUpperCase() === "USD" ? "$" : currency?.toUpperCase() === "EUR" ? "€" : currency?.toUpperCase() === "UAH" ? "₴" : "";
  const range = lower === upper ? fmt(lower) : `${fmt(lower)}–${fmt(upper)}`;
  return symbol ? `${symbol}${range}` : `${range}${currency ? ` ${currency.toUpperCase()}` : ""}`;
}

export default async function VacancyDetailsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const listReturn = resolveVacancyListReturn((await searchParams)?.fromList);
  const vacancy = await getVacancyById(id);
  if (!vacancy) {
    notFound();
  }

  const [isHidden, application] = await Promise.all([
    isVacancyHidden(id),
    getApplicationForVacancy(id),
  ]);

  const publishedAt = vacancy.publishedAt ?? vacancy.discoveredAt;
  const isNew = isNewVacancy(vacancy.discoveredAt);
  const externalVacancyUrl = safeExternalHref(vacancy.vacancyUrl);
  const applicationLabel = application
    ? `✓ Є відгук · ${format(application.applicationDate, "dd MMM")}`
    : "Позначити як відгук";
  const qaType = formatVacancyFact(vacancy.qaType);
  const experience = formatVacancyFact(vacancy.experienceLevel);
  const workFormat = formatVacancyFact(vacancy.workFormat);

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-5">
      <Link href={listReturn.href} className="inline-flex w-fit items-center gap-2 text-sm font-medium rounded-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
        {listReturn.hidden
          ? <JobText uk="← Назад до прихованих" en="← Back to hidden jobs" />
          : <JobText uk="← Назад до вакансій" en="← Back to vacancies" />}
      </Link>

      <Card>
        <div className="flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="mr-1 text-2xl leading-tight wrap-anywhere">{vacancy.title}</CardTitle>
              <Badge variant="secondary">{formatVacancySource(vacancy.source)}</Badge>
              {isNew && <Badge className="bg-success text-success-foreground"><JobText uk="Нова" en="New" /></Badge>}
              {qaType && <Badge variant="outline">{qaType}</Badge>}
              {experience && <Badge variant="outline">{experience}</Badge>}
              {workFormat && <Badge variant="outline">{workFormat}</Badge>}
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-muted-foreground">
              <span className="inline-flex min-w-0 items-center gap-1.5 wrap-anywhere"><Building2Icon className="size-4 shrink-0" />{vacancy.companyName}</span>
              {vacancy.locationNormalized && <span className="inline-flex min-w-0 items-center gap-1.5 wrap-anywhere"><MapPinIcon className="size-4 shrink-0" />{vacancy.locationNormalized}</span>}
              {publishedAt && <span className="inline-flex min-w-0 items-center gap-1.5 wrap-anywhere"><CalendarDaysIcon className="size-4 shrink-0" />{format(publishedAt, "dd MMM yyyy")}</span>}
            </div>
          </div>
          <div className="grid min-w-0 gap-2 sm:grid-cols-2 lg:flex lg:flex-wrap lg:justify-end">
            {externalVacancyUrl ? (
              <a href={externalVacancyUrl} target="_blank" rel="noopener noreferrer" className={cn(buttonVariants(), "h-auto min-h-11 w-full whitespace-normal py-2 text-center sm:col-span-2 lg:col-span-1 lg:w-auto")}>
                Відгукнутися на сайті <ArrowUpRightIcon data-icon="inline-end" />
              </a>
            ) : null}
            <ApplicationActionButton vacancyId={vacancy.id} application={application ? {
              vacancyId: application.vacancyId,
              applicationDate: application.applicationDate.toISOString(),
              responseStatus: application.responseStatus,
              responseDate: application.responseDate?.toISOString() ?? null,
              notes: application.notes,
            } : null} triggerLabel={applicationLabel} className="h-auto min-h-11 w-full whitespace-normal py-2 text-center lg:w-auto" />
            <Link href={`/hr-agent?vacancyId=${encodeURIComponent(vacancy.id)}`} prefetch={false}
              className={cn(buttonVariants({ variant: "outline" }), "h-auto min-h-11 w-full whitespace-normal py-2 text-center lg:w-auto")}>
              <JobText uk="Перевірити в HR Агенті" en="Review with HR Agent" />
            </Link>
            <VacancyVisibilityButton vacancyId={id} initiallyHidden={isHidden} hideLabel="Не підходить" variant="outline" className="h-auto min-h-11 w-full whitespace-normal py-2 text-center lg:w-auto" />
          </div>
        </div>
      </Card>

      <VacancyDetailLayout
        description={<VacancyDescriptionCard vacancyId={vacancy.id} description={vacancy.description} />}
        details={
          <Card>
            <CardHeader className="pb-3"><CardTitle>Деталі та технології</CardTitle></CardHeader>
            <CardContent className="grid gap-4">
              <div className="space-y-2 text-sm">
                <div className="flex items-center justify-between gap-3"><span className="text-muted-foreground">Формат</span><span>{workFormat ?? "Не вказано"}</span></div>
                <div className="flex items-center justify-between gap-3"><span className="text-muted-foreground">Джерело</span><span>{formatVacancySource(vacancy.source)}</span></div>
                <div className="flex items-center justify-between gap-3"><span className="text-muted-foreground">Зарплата</span><span className="text-right">{formatSalary(vacancy.salaryMin, vacancy.salaryMax, vacancy.salaryCurrency)}</span></div>
                {vacancy.employmentType && <div className="flex items-center justify-between gap-3"><span className="text-muted-foreground">Зайнятість</span><span>{vacancy.employmentType}</span></div>}
              </div>
              <div className="border-t pt-3">
                <p className="mb-2 text-xs font-medium text-muted-foreground">Технології</p>
                <div className="flex flex-wrap gap-2">{vacancy.technologies.length ? vacancy.technologies.map((technology) => <Badge key={technology} variant="outline">{technology}</Badge>) : <span className="text-sm text-muted-foreground">Технології не визначені</span>}</div>
              </div>
            </CardContent>
          </Card>
        }
        comparison={<Suspense fallback={<Card aria-busy="true"><CardContent>Завантаження порівняння резюме…</CardContent></Card>}><VacancyResumeMatch vacancy={vacancy} /></Suspense>}
        coverLetter={<Suspense fallback={<Card aria-busy="true"><CardContent>Завантаження супровідного листа…</CardContent></Card>}><VacancyCoverLetter vacancy={vacancy} /></Suspense>}
      />
    </div>
  );
}

type Vacancy = NonNullable<Awaited<ReturnType<typeof getVacancyById>>>;

async function VacancyResumeMatch({ vacancy }: { vacancy: Vacancy }) {
  const { result, source } = await getCachedResumeMatchForVacancy(vacancy);
  return <ResumeMatchBlock key={vacancy.id} vacancyId={vacancy.id} initialResult={result} initialSource={source} />;
}

async function VacancyCoverLetter({ vacancy }: { vacancy: Vacancy }) {
  const letter = await getCachedCoverLetterForVacancy(vacancy);
  return <CoverLetterBlock key={vacancy.id} vacancyId={vacancy.id} initialLetter={letter} />;
}
