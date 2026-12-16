"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowUpRightIcon,
  Building2Icon,
  Clock3Icon,
  MapPinIcon,
} from "lucide-react";

import { JobDate, JobText } from "@/components/common/job-text";
import { useLanguage } from "@/components/providers/language-provider";
import { formatItDomainLabel, formatSubSpecializationLabel } from "@/features/vacancies/domains";
import { formatVacancyFacetLabel } from "@/features/vacancies/labels";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { ApplicationButtonState } from "@/components/applications/application-action-button";
import { formatVacancySource } from "@/features/vacancies/types";
import { cn, safeExternalHref } from "@/lib/utils";
import type { vacancies } from "@/lib/db/schema";
import type { VacancySummary } from "@/server/services/vacancy-query-service";
import { VacancyVisibilityButton, VacancyVisibilityError } from "@/components/vacancies/vacancy-visibility-button";

type VacancyRecord = typeof vacancies.$inferSelect;
type VacancyCardRecord = Pick<VacancyRecord, "id" | "source" | "title" | "companyName" | "vacancyUrl" | "locationNormalized" | "salaryMin" | "salaryMax" | "salaryCurrency" | "itDomain" | "subSpecialization" | "qaType" | "experienceLevel" | "workFormat" | "publishedAt" | "discoveredAt" | "description"> & {
  sourcePayload?: VacancyRecord["sourcePayload"];
  rawSalary?: string | null;
  isNew?: boolean;
};
const NEW_VACANCY_WINDOW_MS = 24 * 60 * 60 * 1000;

function getMatchQuality(score: number) {
  if (score >= 90) {
    return { label: "Strong Match", uk: "Висока відповідність", className: "bg-success text-success-foreground" };
  }
  if (score >= 70) {
    return { label: "Good Match", uk: "Хороша відповідність", className: "bg-info text-info-foreground" };
  }
  if (score >= 50) {
    return { label: "Partial Match", uk: "Часткова відповідність", className: "bg-warning text-warning-foreground" };
  }
  return { label: "Low Match", uk: "Низька відповідність", className: "bg-muted text-muted-foreground" };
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

  if (!min && !max) return rawSalary || null;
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
  showDiscoveryDate,
  detailsHref,
  score,
  application,
  applicationAction,
  isHidden = false,
  relatedStatus,
}: {
  vacancy: VacancyRecord | VacancySummary;
  showDiscoveryDate?: boolean;
  detailsHref?: string;
  score?: number;
  application?: ApplicationButtonState | null;
  applicationAction?: ReactNode;
  isHidden?: boolean;
  relatedStatus?: { applied: boolean; hidden: boolean };
}) {
  const [visible, setVisible] = useState(true);
  const [visibilityError, setVisibilityError] = useState(false);
  if (!visible) return null;

  const actions = (
    <>
      {applicationAction}

      <VacancyVisibilityButton
        vacancyId={vacancy.id}
        initiallyHidden={isHidden}
        nativeLabel
        onOptimisticChange={() => { setVisibilityError(false); setVisible(false); }}
        onFailure={() => { setVisible(true); setVisibilityError(true); }}
      />
    </>
  );

  return <div className="space-y-2">
    {visibilityError && <VacancyVisibilityError />}
    <VacancyCardBase
      vacancy={vacancy}
      showDiscoveryDate={showDiscoveryDate}
      detailsHref={detailsHref}
      score={score}
      actions={actions}
      application={application}
      relatedStatus={relatedStatus}
    />
  </div>;
}

// The SSR and browser clocks can disagree on the calendar day near midnight.
function feedDates(locale: string) {
  const options = { timeZone: "Europe/Kyiv", day: "2-digit", month: "2-digit", year: "numeric" } as const;
  return {
    found: new Intl.DateTimeFormat(locale, { ...options, hour: "2-digit", minute: "2-digit" }),
    published: new Intl.DateTimeFormat(locale, options),
  };
}

const feedDateFormats = { uk: feedDates("uk-UA"), en: feedDates("en-GB") };

function VacancyCardBase({
  vacancy,
  showDiscoveryDate = false,
  detailsHref = `/vacancies/${vacancy.id}`,
  score,
  actions,
  application,
  relatedStatus,
}: {
  vacancy: VacancyCardRecord;
  showDiscoveryDate?: boolean;
  detailsHref?: string;
  score?: number;
  actions?: ReactNode;
  application?: ApplicationButtonState | null;
  relatedStatus?: { applied: boolean; hidden: boolean };
}) {
  const { language } = useLanguage();
  const uk = language === "uk";
  const matchQuality = typeof score === "number" ? getMatchQuality(score) : null;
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
    : null;

  return (
    <Card className="shadow-sm transition-shadow hover:shadow-md">
      <CardHeader className="gap-2 px-4 pb-2 pt-4 sm:px-5">
        <div className="flex flex-col items-start gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          <CardTitle data-native-i18n className="w-full min-w-0 text-base leading-snug text-card-foreground [overflow-wrap:anywhere] sm:w-auto sm:flex-1 sm:text-lg"><Link href={detailsHref} className="rounded-sm hover:underline focus-visible:underline">{vacancy.title}</Link></CardTitle>
          {matchQuality && <div data-native-i18n className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", matchQuality.className)}>{uk ? matchQuality.uk : matchQuality.label} · {score}%</div>}
        </div>
        <div data-native-i18n className="flex flex-wrap items-center gap-1.5">
          <Badge className="rounded-full bg-accent text-accent-foreground">{formatVacancySource(vacancy.source)}</Badge>
          {isNew && <Badge className="rounded-full bg-success text-success-foreground">{uk ? "Нова" : "New"}</Badge>}
          {application && <Badge className="rounded-full bg-success text-success-foreground"><JobText uk="Відгук" en="Applied" /> · <JobDate date={new Date(application.applicationDate)} /></Badge>}
          {relatedStatus?.applied && <Badge className="rounded-full bg-info text-info-foreground">{uk ? "Можливий дублікат: відгук" : "Possible duplicate: applied"}</Badge>}
          {relatedStatus?.hidden && <Badge className="rounded-full bg-warning text-warning-foreground">{uk ? "Дублікат приховано" : "Duplicate hidden"}</Badge>}
          <Badge variant="outline" className="rounded-full bg-secondary/70 text-secondary-foreground">{formatItDomainLabel(vacancy.itDomain, uk, true)}</Badge>
          {vacancy.subSpecialization ? (
            <Badge variant="outline" className="rounded-full bg-muted text-muted-foreground">{formatSubSpecializationLabel(vacancy.subSpecialization, uk)}</Badge>
          ) : vacancy.itDomain === "qa" ? (
            <Badge variant="outline" className="rounded-full bg-muted text-muted-foreground">{formatVacancyFacetLabel(vacancy.qaType, uk)}</Badge>
          ) : null}
          <Badge variant="outline" className="rounded-full bg-muted text-muted-foreground">{formatVacancyFacetLabel(vacancy.experienceLevel, uk)}</Badge>
          <Badge variant="outline" className="rounded-full bg-muted text-muted-foreground">{formatVacancyFacetLabel(vacancy.workFormat, uk)}</Badge>
        </div>
      </CardHeader>
      <CardContent className="px-4 pb-4 pt-0 sm:px-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div className="min-w-0 flex-1">
            <div data-native-i18n className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
              <span className="inline-flex min-w-0 items-start gap-1.5"><Building2Icon className="mt-0.5 size-3.5 shrink-0" /><span className="min-w-0 [overflow-wrap:anywhere]">{vacancy.companyName}</span></span><span>·</span>
              <span className="inline-flex min-w-0 items-start gap-1.5"><MapPinIcon className="mt-0.5 size-3.5 shrink-0" /><span className="min-w-0 [overflow-wrap:anywhere]">{vacancy.locationNormalized ?? (uk ? "Локацію не вказано" : "Location not specified")}</span></span><span>·</span>
              {showDiscoveryDate ? (
                <>
                  <span className="inline-flex min-w-0 items-start gap-1.5 text-foreground">
                    <Clock3Icon className="mt-0.5 size-3.5 shrink-0" />
                    <span>
                      {uk ? "Знайдено" : "Found"}:{" "}
                      <time dateTime={vacancy.discoveredAt.toISOString()}>{feedDateFormats[language].found.format(vacancy.discoveredAt)}</time>
                      {uk ? " (Київ)" : " (Kyiv)"}
                    </span>
                  </span>
                  {vacancy.publishedAt && (
                    <span>
                      {uk ? "Опубліковано" : "Published"}:{" "}
                      <time dateTime={vacancy.publishedAt.toISOString()}>{feedDateFormats[language].published.format(vacancy.publishedAt)}</time>
                    </span>
                  )}
                </>
              ) : (
                <span className="inline-flex items-center gap-1.5"><Clock3Icon className="size-3.5" />{publishedAt ? <JobDate date={publishedAt} pattern="dd MMM" /> : uk ? "Дату не вказано" : "Date not specified"}</span>
              )}
            </div>
            <p data-native-i18n className="text-sm leading-5 text-muted-foreground [overflow-wrap:anywhere]">{descriptionPreview ?? (uk ? "Опис не надано." : "No description provided.")}{vacancy.description && vacancy.description.replace(/\s+/g, " ").trim().length > 150 ? "…" : ""}</p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 md:justify-end">
            <span data-native-i18n className="mr-auto min-w-0 text-sm font-semibold text-card-foreground [overflow-wrap:anywhere] md:mr-2">{salaryText ?? (uk ? "Зарплату не вказано" : "Salary not specified")}</span>
          {actions}
          <Link data-native-i18n href={detailsHref} aria-label={uk ? "Деталі вакансії" : "Vacancy details"} className={buttonVariants({ variant: "outline", size: "sm" })}>
            {uk ? "Деталі" : "Details"}
          </Link>
          {externalVacancyUrl ? (
            <a data-native-i18n href={externalVacancyUrl} target="_blank" rel="noopener noreferrer" aria-label={uk ? "Відкрити вакансію" : "Open vacancy"} className={buttonVariants({ size: "sm" })}>
              {uk ? "Відкрити" : "Open"}
              <ArrowUpRightIcon data-icon="inline-end" />
            </a>
          ) : null}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
