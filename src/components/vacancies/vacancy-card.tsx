import type { ReactNode } from "react";
import Link from "next/link";
import { format } from "date-fns";
import {
  ArrowUpRightIcon,
  BookmarkCheckIcon,
  BookmarkIcon,
  Building2Icon,
  ChevronDownIcon,
  Clock3Icon,
  EyeIcon,
  EyeOffIcon,
  MapPinIcon,
  RadarIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { vacancies } from "@/lib/db/schema";

type VacancyRecord = typeof vacancies.$inferSelect;

function formatSourceLabel(source: string) {
  switch (source) {
    case "dou":
      return "DOU";
    case "djinni":
      return "Djinni";
    case "jooble":
      return "Jooble";
    case "greenhouse":
      return "Greenhouse";
    case "arbeitnow":
      return "Arbeitnow";
    default:
      return source;
  }
}

function formatBadgeValue(value: string) {
  switch (value) {
    case "unknown":
      return "Not specified";
    case "mixed":
      return "Manual + Automation";
    case "remote":
      return "Remote";
    case "office":
      return "Office";
    case "hybrid":
      return "Hybrid";
    default:
      return value
        .split("_")
        .map((item) => item.charAt(0).toUpperCase() + item.slice(1))
        .join(" ");
  }
}

function getMatchQuality(score: number) {
  if (score >= 90) {
    return { label: "Strong Match", className: "bg-emerald-100 text-emerald-700" };
  }

  if (score >= 70) {
    return { label: "Good Match", className: "bg-sky-100 text-sky-700" };
  }

  if (score >= 50) {
    return { label: "Partial Match", className: "bg-amber-100 text-amber-700" };
  }

  return { label: "Low Match", className: "bg-slate-200 text-slate-700" };
}

export function VacancyCard({
  vacancy,
  score,
}: {
  vacancy: VacancyRecord;
  score?: number;
}) {
  return <VacancyCardBase vacancy={vacancy} score={score} />;
}

export function VacancyCardWithActions({
  vacancy,
  score,
  isSaved = false,
  isHidden = false,
  saveAction,
  unsaveAction,
  hideAction,
  unhideAction,
}: {
  vacancy: VacancyRecord;
  score?: number;
  isSaved?: boolean;
  isHidden?: boolean;
  saveAction?: (formData: FormData) => Promise<void>;
  unsaveAction?: (formData: FormData) => Promise<void>;
  hideAction?: (formData: FormData) => Promise<void>;
  unhideAction?: (formData: FormData) => Promise<void>;
}) {
  const actions = (
    <>
      {isSaved ? (
        <form action={unsaveAction}>
          <input type="hidden" name="id" value={vacancy.id} />
          <Button type="submit" variant="outline" size="sm" aria-label="Remove vacancy from saved jobs">
            <BookmarkCheckIcon data-icon="inline-start" />
            Saved
          </Button>
        </form>
      ) : (
        saveAction && (
          <form action={saveAction}>
            <input type="hidden" name="id" value={vacancy.id} />
            <Button type="submit" variant="outline" size="sm" aria-label="Save vacancy">
              <BookmarkIcon data-icon="inline-start" />
              Save Job
            </Button>
          </form>
        )
      )}

      {isHidden ? (
        <form action={unhideAction}>
          <input type="hidden" name="id" value={vacancy.id} />
          <Button type="submit" variant="ghost" size="sm" aria-label="Unhide vacancy">
            <EyeIcon data-icon="inline-start" />
            Unhide
          </Button>
        </form>
      ) : (
        hideAction && (
          <form action={hideAction}>
            <input type="hidden" name="id" value={vacancy.id} />
            <Button type="submit" variant="ghost" size="sm" aria-label="Hide vacancy">
              <EyeOffIcon data-icon="inline-start" />
              Not a fit
            </Button>
          </form>
        )
      )}
    </>
  );

  return <VacancyCardBase vacancy={vacancy} score={score} actions={actions} />;
}

function VacancyCardBase({
  vacancy,
  score,
  actions,
}: {
  vacancy: VacancyRecord;
  score?: number;
  actions?: ReactNode;
}) {
  const displayScore = score ?? vacancy.relevanceScore;
  const matchQuality = getMatchQuality(displayScore);
  const publishedAt = vacancy.publishedAt ?? vacancy.discoveredAt;
  const salaryText =
    vacancy.salaryCurrency && vacancy.salaryMin
      ? `${vacancy.salaryMin}-${vacancy.salaryMax ?? vacancy.salaryMin} ${vacancy.salaryCurrency}`
      : "Salary not specified";
  const descriptionPreview = vacancy.description
    ? vacancy.description.replace(/\s+/g, " ").trim().slice(0, 220)
    : "No description provided yet.";

  return (
    <Card className="overflow-hidden border border-white/80 bg-white/88 shadow-sm backdrop-blur-sm transition-transform hover:-translate-y-0.5 hover:shadow-md">
      <CardHeader className="gap-4 pb-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <Badge className="rounded-full bg-slate-950 text-white hover:bg-slate-950">
                {formatSourceLabel(vacancy.source)}
              </Badge>
              <Badge variant="outline" className="rounded-full border-slate-200 bg-slate-50 text-slate-700">
                {formatBadgeValue(vacancy.qaType)}
              </Badge>
              <Badge variant="outline" className="rounded-full border-slate-200 bg-slate-50 text-slate-700">
                {formatBadgeValue(vacancy.experienceLevel)}
              </Badge>
              <Badge variant="outline" className="rounded-full border-slate-200 bg-slate-50 text-slate-700">
                {formatBadgeValue(vacancy.workFormat)}
              </Badge>
            </div>
            <CardTitle className="text-xl leading-tight text-slate-950">
              <Link href={`/vacancies/${vacancy.id}`} className="hover:underline">
                {vacancy.title}
              </Link>
            </CardTitle>
            <div className="grid gap-3 text-sm text-slate-600 sm:grid-cols-2 xl:grid-cols-3">
              <div className="inline-flex items-center gap-2">
                <Building2Icon className="size-4 text-slate-500" />
                <span>{vacancy.companyName}</span>
              </div>
              <div className="inline-flex items-center gap-2">
                <MapPinIcon className="size-4 text-slate-500" />
                <span>{vacancy.locationNormalized ?? "Location not specified"}</span>
              </div>
              <div className="inline-flex items-center gap-2">
                <Clock3Icon className="size-4 text-slate-500" />
                <span>{publishedAt ? format(publishedAt, "dd MMM yyyy") : "Date not specified"}</span>
              </div>
            </div>
          </div>

          <div className={cn("inline-flex min-w-[154px] shrink-0 flex-col rounded-[1.4rem] px-4 py-3 text-sm font-medium", matchQuality.className)}>
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <RadarIcon className="size-4" />
              Resume Match: {displayScore}%
            </span>
            <span className="mt-1 text-xs uppercase tracking-[0.18em]">
              {matchQuality.label}
            </span>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 pt-0">
        <div className="rounded-[1.5rem] border border-slate-200/70 bg-slate-50/80 px-4 py-4">
          <div className="text-sm font-medium text-slate-800">{salaryText}</div>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            {descriptionPreview}
            {vacancy.description && vacancy.description.replace(/\s+/g, " ").trim().length > 220
              ? "..."
              : ""}
          </p>
        </div>

        <details className="rounded-[1.5rem] border border-slate-200/80 bg-white/70">
          <summary className="flex list-none items-center justify-between gap-3 px-4 py-3 text-sm font-medium text-slate-900">
            <span>Vacancy details</span>
            <ChevronDownIcon className="size-4 text-slate-500 transition-transform details-open:rotate-180" />
          </summary>
          <div className="space-y-4 border-t border-slate-200/80 px-4 py-4 text-sm text-slate-700">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="inline-flex items-center gap-2">
                <Building2Icon className="size-4 text-slate-500" />
                <span>{vacancy.companyName}</span>
              </div>
              <div className="inline-flex items-center gap-2">
                <MapPinIcon className="size-4 text-slate-500" />
                <span>{vacancy.locationNormalized ?? "Location not specified"}</span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Badge>{formatSourceLabel(vacancy.source)}</Badge>
              <Badge variant="outline">{formatBadgeValue(vacancy.qaType)}</Badge>
              <Badge variant="outline">{formatBadgeValue(vacancy.experienceLevel)}</Badge>
              <Badge variant="outline">{formatBadgeValue(vacancy.workFormat)}</Badge>
            </div>

            <div className="text-sm text-slate-600">{salaryText}</div>

            <p className="leading-6">{vacancy.description || "No description provided yet."}</p>
          </div>
        </details>
      </CardContent>

      <CardFooter className="justify-end pt-0">
        <div className="flex flex-wrap items-center justify-end gap-2">
          {actions}
          <Link
            href={`/vacancies/${vacancy.id}`}
            aria-label="Open vacancy details"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            View Details
          </Link>
          <a
            href={vacancy.vacancyUrl}
            target="_blank"
            rel="noreferrer"
            aria-label="Open vacancy"
            className={buttonVariants({ size: "sm" })}
          >
            Open Vacancy
            <ArrowUpRightIcon data-icon="inline-end" />
          </a>
        </div>
      </CardFooter>
    </Card>
  );
}
