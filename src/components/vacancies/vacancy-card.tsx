import type { ReactNode } from "react";
import Link from "next/link";
import { format } from "date-fns";
import {
  ArrowUpRightIcon,
  Building2Icon,
  Clock3Icon,
  EyeIcon,
  EyeOffIcon,
  MapPinIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import type { ApplicationButtonState } from "@/components/applications/application-action-button";
import { cn } from "@/lib/utils";
import { vacancies } from "@/lib/db/schema";

type VacancyRecord = typeof vacancies.$inferSelect;
const NEW_VACANCY_WINDOW_MS = 24 * 60 * 60 * 1000;

function formatSourceLabel(source: string) {
  switch (source) {
    case "dou":
      return "DOU";
    case "djinni":
      return "Djinni";
    case "jooble":
      return "Jooble";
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

function isNewVacancy(vacancy: VacancyRecord) {
  return Date.now() - vacancy.discoveredAt.getTime() <= NEW_VACANCY_WINDOW_MS;
}

export function VacancyCard({
  vacancy,
  score,
  application,
}: {
  vacancy: VacancyRecord;
  score?: number;
  application?: ApplicationButtonState | null;
}) {
  return <VacancyCardBase vacancy={vacancy} score={score} application={application} />;
}

export function VacancyCardWithActions({
  vacancy,
  score,
  application,
  applicationAction,
  isHidden = false,
  hideAction,
  unhideAction,
  relatedStatus,
}: {
  vacancy: VacancyRecord;
  score?: number;
  application?: ApplicationButtonState | null;
  applicationAction?: ReactNode;
  isHidden?: boolean;
  hideAction?: (formData: FormData) => Promise<void>;
  unhideAction?: (formData: FormData) => Promise<void>;
  relatedStatus?: { applied: boolean; hidden: boolean };
}) {
  const actions = (
    <>
      {applicationAction}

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
              Hide
            </Button>
          </form>
        )
      )}
    </>
  );

  return (
    <VacancyCardBase
      vacancy={vacancy}
      score={score}
      actions={actions}
      application={application}
      relatedStatus={relatedStatus}
    />
  );
}

function VacancyCardBase({
  vacancy,
  score,
  actions,
  application,
  relatedStatus,
}: {
  vacancy: VacancyRecord;
  score?: number;
  actions?: ReactNode;
  application?: ApplicationButtonState | null;
  relatedStatus?: { applied: boolean; hidden: boolean };
}) {
  const hasResumeMatch = typeof score === "number";
  const matchQuality = hasResumeMatch ? getMatchQuality(score) : null;
  const publishedAt = vacancy.publishedAt ?? vacancy.discoveredAt;
  const isNew = isNewVacancy(vacancy);
  const salaryText = vacancy.salaryCurrency && vacancy.salaryMin
    ? `${vacancy.salaryMin}-${vacancy.salaryMax ?? vacancy.salaryMin} ${vacancy.salaryCurrency}`
    : "Salary not specified";
  const descriptionPreview = vacancy.description
    ? vacancy.description.replace(/\s+/g, " ").trim().slice(0, 150)
    : "No description provided yet.";

  return (
    <Card className="overflow-hidden border border-slate-200 bg-white shadow-sm transition-transform hover:-translate-y-0.5 hover:shadow-md">
      <CardHeader className="gap-3 pb-2">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-2.5">
            <div className="flex flex-wrap gap-1.5">
              <Badge className="rounded-full bg-slate-950 text-white hover:bg-slate-950">{formatSourceLabel(vacancy.source)}</Badge>
              {isNew ? <Badge className="rounded-full bg-emerald-600 text-white hover:bg-emerald-600">New</Badge> : null}
              {application ? (
                <Badge className="rounded-full bg-emerald-100 text-emerald-700 hover:bg-emerald-100">
                  {`Applied · ${format(new Date(application.applicationDate), "dd MMM yyyy")}`}
                </Badge>
              ) : null}
              {relatedStatus?.applied ? <Badge className="rounded-full bg-sky-100 text-sky-800 hover:bg-sky-100">Можливий дублікат: вже відгукнулися</Badge> : null}
              {relatedStatus?.hidden ? <Badge className="rounded-full bg-amber-100 text-amber-900 hover:bg-amber-100">Можливий дублікат: приховано</Badge> : null}
              <Badge variant="outline" className="rounded-full border-slate-200 bg-slate-50 text-slate-700">{formatBadgeValue(vacancy.qaType)}</Badge>
              <Badge variant="outline" className="rounded-full border-slate-200 bg-slate-50 text-slate-700">{formatBadgeValue(vacancy.experienceLevel)}</Badge>
              <Badge variant="outline" className="rounded-full border-slate-200 bg-slate-50 text-slate-700">{formatBadgeValue(vacancy.workFormat)}</Badge>
            </div>
            <CardTitle className="text-lg leading-tight text-slate-950">
              <Link href={`/vacancies/${vacancy.id}`} className="hover:underline">{vacancy.title}</Link>
            </CardTitle>
            <div className="grid gap-x-4 gap-y-1 text-sm text-slate-600 sm:grid-cols-2 xl:grid-cols-3">
              <div className="inline-flex items-center gap-2"><Building2Icon className="size-4 text-slate-500" /><span>{vacancy.companyName}</span></div>
              <div className="inline-flex items-center gap-2"><MapPinIcon className="size-4 text-slate-500" /><span>{vacancy.locationNormalized ?? "Location not specified"}</span></div>
              <div className="inline-flex items-center gap-2"><Clock3Icon className="size-4 text-slate-500" /><span>{publishedAt ? format(publishedAt, "dd MMM yyyy") : "Date not specified"}</span></div>
            </div>
          </div>

          {matchQuality ? (
            <div className={cn("inline-flex shrink-0 items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold", matchQuality.className)}>
              <span>{matchQuality.label}</span>
              <span>{score}%</span>
            </div>
          ) : null}
        </div>
      </CardHeader>

      <CardContent className="space-y-3 pt-0">
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-3">
          <div className="text-sm font-medium text-slate-800">{salaryText}</div>
          <p className="mt-2 text-sm leading-5 text-slate-600">
            {descriptionPreview}
            {vacancy.description && vacancy.description.replace(/\s+/g, " ").trim().length > 150 ? "..." : ""}
          </p>
        </div>
      </CardContent>

      <CardFooter className="justify-end pt-0">
        <div className="flex flex-wrap items-center justify-end gap-2">
          {actions}
          <Link href={`/vacancies/${vacancy.id}`} aria-label="Open vacancy details" className={buttonVariants({ variant: "outline", size: "sm" })}>
            View Details
          </Link>
          <a href={vacancy.vacancyUrl} target="_blank" rel="noreferrer" aria-label="Open vacancy" className={buttonVariants({ size: "sm" })}>
            Open Vacancy
            <ArrowUpRightIcon data-icon="inline-end" />
          </a>
        </div>
      </CardFooter>
    </Card>
  );
}
