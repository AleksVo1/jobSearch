import type { ReactNode } from "react";
import Link from "next/link";
import {
  ArrowUpRightIcon,
  BookmarkIcon,
  BookmarkCheckIcon,
  EyeIcon,
  EyeOffIcon,
  RadarIcon,
} from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { vacancies } from "@/lib/db/schema";

type VacancyRecord = typeof vacancies.$inferSelect;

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

  return (
    <Card className="overflow-hidden border-none bg-[linear-gradient(180deg,rgba(255,255,255,0.98),rgba(248,250,252,0.96))] shadow-sm ring-1 ring-slate-200/80">
      <CardHeader className="gap-4">
        <div className="flex items-start justify-between gap-3">
          <CardTitle className="text-lg leading-tight text-slate-950">
            <Link
              href={`/vacancies/${vacancy.id}`}
              className="hover:underline"
            >
              {vacancy.title}
            </Link>
          </CardTitle>
          <div
            className={cn(
              "inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium",
              displayScore >= 70
                ? "bg-emerald-100 text-emerald-700"
                : "bg-amber-100 text-amber-700"
            )}
          >
            <RadarIcon className="size-3.5" />
            QA score {displayScore}/100
          </div>
        </div>
      </CardHeader>

      <CardFooter className="justify-end">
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
