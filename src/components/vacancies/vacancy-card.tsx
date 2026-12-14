"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { format } from "date-fns";
import {
  ArrowUpRightIcon,
  Building2Icon,
  Clock3Icon,
  MapPinIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { ApplicationButtonState } from "@/components/applications/application-action-button";
import { formatVacancySource } from "@/features/vacancies/types";
import { cn, safeExternalHref } from "@/lib/utils";
import type { vacancies } from "@/lib/db/schema";
import type { VacancySummary } from "@/server/services/vacancy-query-service";
import { VacancyVisibilityButton } from "@/components/vacancies/vacancy-visibility-button";

type VacancyRecord = typeof vacancies.$inferSelect;
type VacancyCardRecord = Pick<VacancyRecord, "id" | "source" | "title" | "companyName" | "vacancyUrl" | "locationNormalized" | "salaryMin" | "salaryMax" | "salaryCurrency" | "qaType" | "experienceLevel" | "workFormat" | "publishedAt" | "discoveredAt" | "description"> & {
  sourcePayload?: VacancyRecord["sourcePayload"];
  rawSalary?: string | null;
  isNew?: boolean;
};
const NEW_VACANCY_WINDOW_MS = 24 * 60 * 60 * 1000;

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

function formatSalary(vacancy: VacancyCardRecord) {
  const payload = vacancy.sourcePayload && typeof vacancy.sourcePayload === "object"
    ? vacancy.sourcePayload as Record<string, unknown>
    : {};
  const rawSalary = vacancy.rawSalary?.trim() || (typeof payload.salary === "string" ? payload.salary.trim() : "");
  const toAmount = (value: unknown) => {
    if (typeof value !== "string" && typeof value !== "number") return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  };
  let min = toAmount(vacancy.salaryMin);
  let max = toAmount(vacancy.salaryMax);
  let currency = vacancy.salaryCurrency?.toUpperCase() ?? (vacancy.source === "robota" ? "UAH" : "");

  if (!min) min = toAmount(payload.salaryFrom) ?? toAmount(payload.salary);
  if (!max) max = toAmount(payload.salaryTo) ?? toAmount(payload.salary);

  if ((!min && !max) && rawSalary) {
    const amounts = rawSalary.match(/\d[\d\s,.]*/g)?.map((value) => Number(value.replace(/[\s,]/g, ""))).filter((value) => Number.isFinite(value) && value > 0) ?? [];
    min = amounts[0] ?? null;
    max = amounts[1] ?? min;
    currency = /\bUSD\b|\$/i.test(rawSalary) ? "USD" : /\bEUR\b|€/i.test(rawSalary) ? "EUR" : /\bUAH\b|грн|₴/i.test(rawSalary) ? "UAH" : /\bGBP\b|£/i.test(rawSalary) ? "GBP" : currency;
  }

  if (!min && !max) return rawSalary || "Зарплату не вказано";
  const formatAmount = (amount: number) => new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(amount);
  const symbol = currency === "USD" ? "$" : currency === "EUR" ? "€" : currency === "UAH" ? "₴" : currency === "GBP" ? "£" : "";
  const lower = min ?? max!;
  const upper = max ?? min!;
  const range = lower !== upper ? `${formatAmount(lower)}–${formatAmount(upper)}` : formatAmount(lower);
  return symbol ? `${symbol}${range}` : `${range}${currency ? ` ${currency}` : ""}`;
}

export function VacancyCard({
  vacancy,
  score,
  application,
}: {
  vacancy: VacancyRecord | VacancySummary;
  score?: number;
  application?: ApplicationButtonState | null;
}) {
  return <VacancyCardBase vacancy={vacancy} score={score} application={application} />;
}

export function VacancyCardWithActions({
  vacancy,
  detailsHref,
  score,
  application,
  applicationAction,
  isHidden = false,
  relatedStatus,
}: {
  vacancy: VacancyRecord | VacancySummary;
  detailsHref?: string;
  score?: number;
  application?: ApplicationButtonState | null;
  applicationAction?: ReactNode;
  isHidden?: boolean;
  relatedStatus?: { applied: boolean; hidden: boolean };
}) {
  const [visible, setVisible] = useState(true);
  const [visibilityError, setVisibilityError] = useState<string | null>(null);
  if (!visible) return null;

  const actions = (
    <>
      {applicationAction}

      <VacancyVisibilityButton
        vacancyId={vacancy.id}
        initiallyHidden={isHidden}
        onOptimisticChange={() => { setVisibilityError(null); setVisible(false); }}
        onFailure={message => { setVisible(true); setVisibilityError(message); }}
      />
    </>
  );

  return <div className="space-y-2">
    {visibilityError && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{visibilityError}</p>}
    <VacancyCardBase
      vacancy={vacancy}
      detailsHref={detailsHref}
      score={score}
      actions={actions}
      application={application}
      relatedStatus={relatedStatus}
    />
  </div>;
}

function VacancyCardBase({
  vacancy,
  detailsHref = `/vacancies/${vacancy.id}`,
  score,
  actions,
  application,
  relatedStatus,
}: {
  vacancy: VacancyCardRecord;
  detailsHref?: string;
  score?: number;
  actions?: ReactNode;
  application?: ApplicationButtonState | null;
  relatedStatus?: { applied: boolean; hidden: boolean };
}) {
  const hasResumeMatch = typeof score === "number";
  const matchQuality = hasResumeMatch ? getMatchQuality(score) : null;
  const publishedAt = vacancy.publishedAt ?? vacancy.discoveredAt;
  const [computedIsNew, setComputedIsNew] = useState<boolean>(vacancy.isNew ?? false);

  useEffect(() => {
    if (typeof vacancy.isNew === "boolean") return;
    const discoveredMs = new Date(vacancy.discoveredAt).getTime();
    // Client-only fallback (keeps SSR/hydration output stable).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setComputedIsNew(Date.now() - discoveredMs <= NEW_VACANCY_WINDOW_MS);
  }, [vacancy.discoveredAt, vacancy.isNew]);

  const isNew = typeof vacancy.isNew === "boolean" ? vacancy.isNew : computedIsNew;
  const salaryText = formatSalary(vacancy);
  const externalVacancyUrl = safeExternalHref(vacancy.vacancyUrl);
  const descriptionPreview = vacancy.description
    ? vacancy.description.replace(/\s+/g, " ").trim().slice(0, 150)
    : "No description provided yet.";

  return (
    <Card className="overflow-hidden border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md">
      <CardHeader className="gap-2 px-4 pb-2 pt-4 sm:px-5">
        <div className="flex flex-wrap items-center gap-2">
          <CardTitle className="min-w-0 flex-1 text-base leading-snug text-slate-950 sm:text-lg"><Link href={detailsHref} className="hover:underline">{vacancy.title}</Link></CardTitle>
          {hasResumeMatch && <div className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", matchQuality?.className)}>{matchQuality?.label} · {score}%</div>}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge className="rounded-full bg-slate-950 text-white hover:bg-slate-950">{formatVacancySource(vacancy.source)}</Badge>
          {isNew && <Badge className="rounded-full bg-emerald-100 text-emerald-800 hover:bg-emerald-100">Нова</Badge>}
          {application && <Badge className="rounded-full bg-emerald-100 text-emerald-700 hover:bg-emerald-100">Відгук · {format(new Date(application.applicationDate), "dd MMM yyyy")}</Badge>}
          {relatedStatus?.applied && <Badge className="rounded-full bg-sky-100 text-sky-800 hover:bg-sky-100">Можливий дублікат: відгук</Badge>}
          {relatedStatus?.hidden && <Badge className="rounded-full bg-amber-100 text-amber-900 hover:bg-amber-100">Дублікат приховано</Badge>}
          <Badge variant="outline" className="rounded-full border-slate-200 bg-slate-50 text-slate-700">{formatBadgeValue(vacancy.qaType)}</Badge>
          <Badge variant="outline" className="rounded-full border-slate-200 bg-slate-50 text-slate-700">{formatBadgeValue(vacancy.experienceLevel)}</Badge>
          <Badge variant="outline" className="rounded-full border-slate-200 bg-slate-50 text-slate-700">{formatBadgeValue(vacancy.workFormat)}</Badge>
        </div>
      </CardHeader>
      <CardContent className="px-4 pb-4 pt-0 sm:px-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div className="min-w-0 flex-1">
            <div className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-500">
              <span className="inline-flex items-center gap-1.5"><Building2Icon className="size-3.5" />{vacancy.companyName}</span><span>·</span>
              <span className="inline-flex items-center gap-1.5"><MapPinIcon className="size-3.5" />{vacancy.locationNormalized ?? "Локацію не вказано"}</span><span>·</span>
              <span className="inline-flex items-center gap-1.5"><Clock3Icon className="size-3.5" />{publishedAt ? format(publishedAt, "dd MMM") : "Дату не вказано"}</span>
            </div>
            <p className="text-sm leading-5 text-slate-700">{descriptionPreview}{vacancy.description && vacancy.description.replace(/\s+/g, " ").trim().length > 150 ? "…" : ""}</p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 md:justify-end">
            <span className="mr-auto whitespace-nowrap text-sm font-semibold text-slate-900 md:mr-2">{salaryText}</span>
          {actions}
          <Link href={detailsHref} aria-label="Деталі вакансії" className={buttonVariants({ variant: "outline", size: "sm" })}>
            Деталі
          </Link>
          {externalVacancyUrl ? (
            <a href={externalVacancyUrl} target="_blank" rel="noopener noreferrer" aria-label="Відкрити вакансію" className={buttonVariants({ size: "sm" })}>
              Відкрити
              <ArrowUpRightIcon data-icon="inline-end" />
            </a>
          ) : null}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
