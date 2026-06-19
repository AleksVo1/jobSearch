import type { ReactNode } from "react";
import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import {
  ArrowUpRightIcon,
  Building2Icon,
  BookmarkIcon,
  BookmarkCheckIcon,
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

function trimDescription(description: string, maxLength = 280) {
  if (description.length <= maxLength) {
    return description;
  }

  return `${description.slice(0, maxLength).trimEnd()}...`;
}

export function VacancyCard({ vacancy }: { vacancy: VacancyRecord }) {
  return <VacancyCardBase vacancy={vacancy} />;
}

export function VacancyCardWithActions({
  vacancy,
  isSaved = false,
  isHidden = false,
  saveAction,
  unsaveAction,
  hideAction,
  unhideAction,
}: {
  vacancy: VacancyRecord;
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
          <Button type="submit" variant="outline" size="sm">
            <BookmarkCheckIcon data-icon="inline-start" />
            Unsave
          </Button>
        </form>
      ) : (
        saveAction && (
          <form action={saveAction}>
            <input type="hidden" name="id" value={vacancy.id} />
            <Button type="submit" variant="outline" size="sm">
              <BookmarkIcon data-icon="inline-start" />
              Save
            </Button>
          </form>
        )
      )}

      {isHidden ? (
        <form action={unhideAction}>
          <input type="hidden" name="id" value={vacancy.id} />
          <Button type="submit" variant="ghost" size="sm">
            <EyeIcon data-icon="inline-start" />
            Unhide
          </Button>
        </form>
      ) : (
        hideAction && (
          <form action={hideAction}>
            <input type="hidden" name="id" value={vacancy.id} />
            <Button type="submit" variant="ghost" size="sm">
              <EyeOffIcon data-icon="inline-start" />
              Hide
            </Button>
          </form>
        )
      )}
    </>
  );

  return <VacancyCardBase vacancy={vacancy} actions={actions} />;
}

function VacancyCardBase({
  vacancy,
  actions,
}: {
  vacancy: VacancyRecord;
  actions?: ReactNode;
}) {
  const freshness = vacancy.publishedAt ?? vacancy.discoveredAt;

  return (
    <Card className="overflow-hidden border-none bg-[linear-gradient(180deg,rgba(255,255,255,0.98),rgba(248,250,252,0.96))] shadow-sm ring-1 ring-slate-200/80">
      <CardHeader className="gap-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              <Badge>{vacancy.source}</Badge>
              <Badge variant="outline">{vacancy.qaType}</Badge>
              <Badge variant="outline">{vacancy.experienceLevel}</Badge>
              <Badge variant="outline">{vacancy.workFormat}</Badge>
            </div>
            <CardTitle className="text-lg leading-tight text-slate-950">
              <Link
                href={`/vacancies/${vacancy.id}`}
                className="hover:underline"
              >
                {vacancy.title}
              </Link>
            </CardTitle>
          </div>

          <div
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium",
              vacancy.relevanceScore >= 70
                ? "bg-emerald-100 text-emerald-700"
                : "bg-amber-100 text-amber-700"
            )}
          >
            <RadarIcon className="size-3.5" />
            QA score {vacancy.relevanceScore}/100
          </div>
        </div>

        <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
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
          {freshness && (
            <span>
              {formatDistanceToNow(freshness, { addSuffix: true })}
            </span>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        <p className="text-sm leading-6 text-slate-700">
          {trimDescription(vacancy.description || "No description provided yet.")}
        </p>

        {vacancy.technologies.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {vacancy.technologies.slice(0, 8).map((technology) => (
              <Badge key={technology} variant="secondary">
                {technology}
              </Badge>
            ))}
          </div>
        )}
      </CardContent>

      <CardFooter className="justify-between">
        <div className="text-xs text-muted-foreground">
          {vacancy.salaryCurrency && vacancy.salaryMin
            ? `${vacancy.salaryMin}-${vacancy.salaryMax ?? vacancy.salaryMin} ${vacancy.salaryCurrency}`
            : "Salary not specified"}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {actions}
          <Link
            href={`/vacancies/${vacancy.id}`}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            Details
          </Link>
          <a
            href={vacancy.vacancyUrl}
            target="_blank"
            rel="noreferrer"
            className={buttonVariants({ size: "sm" })}
          >
            Open
            <ArrowUpRightIcon data-icon="inline-end" />
          </a>
        </div>
      </CardFooter>
    </Card>
  );
}
