"use client";

import { Dialog } from "@base-ui/react/dialog";
import { ArrowUpRightIcon } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { useLanguage } from "@/components/providers/language-provider";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { VacancyAnalysisDialog, VacancyAnalysisError } from "@/components/vacancies/vacancy-analysis-dialog";
import {
  exactProviderHref, externalLocationKnown, pilotDate, pilotProvider, validatePilotDetails,
  type LoadPilotDetail, type PilotDescription, type PilotDescriptionBlock, type PilotDetailResult, type PilotSource, type PilotVacancy, type PilotVisibleRow,
} from "@/features/vacancies/external-pilot-feed";
import { cachedJobicyModal } from "@/features/vacancies/jobicy-snapshot-view";
import { createJobicyClickDetails, jobicyClickDetailsKey } from "@/features/vacancies/jobicy-click-details";
import { cn } from "@/lib/utils";

function CardDate({ value, uk, time = false }: { value: string | null; uk: boolean; time?: boolean }) {
  const millis = pilotDate(value);
  if (millis === null) return null;
  const date = new Date(millis);
  return <time dateTime={date.toISOString()}>{new Intl.DateTimeFormat(uk ? "uk-UA" : "en-GB", {
    dateStyle: "medium", ...(time ? { timeStyle: "short" as const } : {}), timeZone: "UTC",
  }).format(date)}{time ? " UTC" : ""}</time>;
}

const periods = {
  hour: ["hour", "годину"], day: ["day", "день"], week: ["week", "тиждень"],
  fortnight: ["fortnight", "два тижні"], month: ["month", "місяць"], year: ["year", "рік"],
} as const;

function salaryLabel({ salary }: PilotVacancy, uk: boolean) {
  const { min, max, currency, period } = salary;
  if (!currency || !/^[A-Z]{3}$/.test(currency) || !period || !Object.hasOwn(periods, period) ||
    (min === null && max === null) || (min !== null && (!Number.isFinite(min) || min <= 0)) ||
    (max !== null && (!Number.isFinite(max) || max <= 0)) || (min !== null && max !== null && min > max)) return null;
  const format = (value: number) => new Intl.NumberFormat(uk ? "uk-UA" : "en-GB", { maximumFractionDigits: 2 }).format(value);
  const range = min === null ? `${uk ? "До" : "Up to"} ${format(max!)}`
    : max === null ? `${uk ? "Від" : "From"} ${format(min)}` : min === max ? format(min) : `${format(min)}–${format(max)}`;
  return `${range} ${currency} ${uk ? "за" : "/"} ${periods[period][uk ? 1 : 0]}`;
}

function StructuredBlocks({ blocks }: { blocks: readonly PilotDescriptionBlock[] }) {
  const parts: ReactNode[] = [];
  for (let index = 0; index < blocks.length;) {
    const block = blocks[index];
    if (block.kind === "list_item") {
      const start = index;
      const items: ReactNode[] = [];
      while (blocks[index]?.kind === "list_item") {
        items.push(<li key={index}>{blocks[index].text}</li>);
        index++;
      }
      parts.push(<ul key={start} className="list-disc space-y-1 ps-5">{items}</ul>);
    } else {
      parts.push(block.kind === "heading"
        ? <h3 key={index} className="font-semibold text-card-foreground">{block.text}</h3>
        : <p key={index} className="whitespace-pre-wrap">{block.text}</p>);
      index++;
    }
  }
  return <section data-testid="external-pilot-description" translate="no" className="grid min-w-0 gap-2 text-sm leading-relaxed text-muted-foreground [overflow-wrap:anywhere]">{parts}</section>;
}

type CardDetailLoader = (source: PilotSource, detailsId: string, signal: AbortSignal) => Promise<PilotDetailResult>;

export function ExternalPilotVacancyCard({ row, loadDetails }: { row: PilotVisibleRow; loadDetails: CardDetailLoader }) {
  const { language } = useLanguage();
  const uk = language === "uk";
  const { job, freshness, fetchedAt } = row;
  const name = pilotProvider(job.source);
  const [open, setOpen] = useState(false);
  const [details, setDetails] = useState<PilotDetailResult | "loading" | "missing_description" | null>(null);
  const [closedOrMissing, setClosedOrMissing] = useState<"closed" | "expired" | "missing" | null>(null);
  const generation = useRef(0);
  const detailRequest = useRef<AbortController | null>(null);
  useEffect(() => () => {
    generation.current++;
    detailRequest.current?.abort();
  }, []);
  const rawAction = job.applicationLink;
  const action = closedOrMissing ? null : exactProviderHref(job.source, rawAction, "action");
  const attribution = exactProviderHref(job.source, job.attribution.url, "attribution");
  const displayedDate = job.source === "jobicy" ? job.publishedAt : job.updatedAt;
  const salary = salaryLabel(job, uk);
  const locationKnown = externalLocationKnown(job);

  async function load() {
    if (closedOrMissing) {
      setDetails({ kind: closedOrMissing });
      return;
    }
    const token = ++generation.current;
    detailRequest.current?.abort();
    if (!job.detailsId) {
      setDetails("missing_description");
      return;
    }
    const request = new AbortController();
    detailRequest.current = request;
    setDetails("loading");
    let next: PilotDetailResult;
    try { next = validatePilotDetails(job, await loadDetails(job.source, job.detailsId, request.signal)); }
    catch { next = { kind: "unavailable" }; }
    if (generation.current !== token || request.signal.aborted) return;
    detailRequest.current = null;
    if (next.kind === "closed" || next.kind === "expired" || next.kind === "missing") setClosedOrMissing(next.kind);
    setDetails(next);
  }

  function changeOpen(value: boolean) {
    setOpen(value);
    if (value) void load();
    else {
      generation.current++;
      detailRequest.current?.abort();
      detailRequest.current = null;
    }
  }

  const actionText = job.source === "jobicy" ? (uk ? "Відкрити на Jobicy" : "View on Jobicy")
    : (uk ? "Подати відгук на Himalayas" : "Apply on Himalayas");
  const detailsText = uk ? "Деталі" : "Details";
  const describedAvailability = closedOrMissing === "closed" ? (uk ? "Вакансію закрито" : "Listing closed")
    : closedOrMissing === "expired" ? (uk ? "Строк публікації вакансії минув" : "Listing expired")
      : closedOrMissing === "missing" ? (uk ? "Вакансію не знайдено на джерелі" : "Listing not found at source")
      : job.availability === "unknown" ? (uk ? "Доступність не підтверджено" : "Availability not confirmed") : null;

  const outboundAction = action ? (
    <a href={action} target="_blank" rel="noopener noreferrer" data-pilot-outbound="action"
      className={cn(buttonVariants({ size: "sm" }), "h-auto min-h-10 max-w-full whitespace-normal text-center")}>
      {actionText}<ArrowUpRightIcon aria-hidden="true" className="size-4 shrink-0" />
    </a>
  ) : null;

  const detailState = details && typeof details === "object" ? details : null;
  return (
    <Dialog.Root open={open} onOpenChange={changeOpen}>
      <Card data-native-i18n data-testid="external-pilot-card" data-pilot-source={job.source}
        className="shadow-sm transition-shadow hover:shadow-md">
        <CardHeader className="gap-2 px-4 pb-2 pt-4 sm:px-5">
          <CardTitle className="text-base leading-snug [overflow-wrap:anywhere] sm:text-lg">
            <h2 translate="no">{job.title}</h2>
          </CardTitle>
          <div className="flex flex-wrap items-center gap-1.5">
            {attribution && attribution !== action && !closedOrMissing
              ? <Badge render={<a href={attribution} target="_blank" rel="noopener noreferrer" data-pilot-outbound="attribution" />}
                className="min-h-7 rounded-full bg-accent text-accent-foreground underline underline-offset-2">{name}</Badge>
              : <Badge className="rounded-full bg-accent text-accent-foreground">{name}</Badge>}
            <Badge variant="outline" className="rounded-full bg-muted text-muted-foreground">{uk ? "Віддалено" : "Remote"}</Badge>
            {freshness === "stale" ? <Badge className="rounded-full bg-warning text-warning-foreground">{uk ? "Отримано раніше" : "Previously fetched"}</Badge> : null}
          </div>
        </CardHeader>
        <CardContent className="grid min-w-0 gap-3 px-4 pb-4 pt-0 sm:px-5">
          <div className="grid gap-1 text-sm text-muted-foreground [overflow-wrap:anywhere]">
            <p translate="no">{job.company}{job.eligibility.locationText ? ` · ${job.eligibility.locationText}` : ""}</p>
            {!job.eligibility.locationText && job.eligibility.locations?.length ? <p translate="no">{job.eligibility.locations.join(", ")}</p> : null}
            <p>{locationKnown ? (uk ? "Україна: дозволено за даними джерела" : "Ukraine: allowed according to the source")
              : (uk ? "Україна: перевірте умови" : "Ukraine: check the requirements")}</p>
            {describedAvailability ? <p role={closedOrMissing ? "status" : undefined}>{describedAvailability}</p> : null}
            {pilotDate(displayedDate) !== null ? <p>{job.source === "jobicy" ? (uk ? "Опубліковано: " : "Published: ")
              : (uk ? "Оновлено на Himalayas: " : "Updated on Himalayas: ")}<CardDate value={displayedDate} uk={uk} /></p> : null}
            {pilotDate(fetchedAt) !== null ? <p>{uk ? `Дані з ${name} отримано ` : `Data fetched from ${name}: `}
              <CardDate value={fetchedAt} uk={uk} time /></p> : null}
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <p className="me-auto min-w-0 text-sm font-semibold [overflow-wrap:anywhere]">{salary ?? (uk ? "Дані про зарплату недоступні" : "Salary information unavailable")}</p>
            <Dialog.Trigger render={<Button variant="outline" size="sm" className="min-h-10" aria-label={`${detailsText}: ${job.title}, ${name}`} />}>
              {detailsText}
            </Dialog.Trigger>
            {outboundAction}
          </div>
        </CardContent>
      </Card>
      <VacancyAnalysisDialog title={uk ? "Деталі вакансії" : "Vacancy details"}
        description={uk ? `Джерело: ${name}` : `Source: ${name}`} closeLabel={uk ? "Закрити" : "Close"}>
        <h2 translate="no" className="min-w-0 font-semibold [overflow-wrap:anywhere]">{job.title}</h2>
        <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]" translate="no">{job.company}</p>
        {details === "loading" ? <p role="status">{uk ? "Завантажуємо деталі…" : "Loading details…"}</p> : null}
        {detailState?.kind === "detail" && detailState.detail.description.state === "complete" ?
          <StructuredBlocks blocks={detailState.detail.description.blocks} /> : null}
        {details === "missing_description" || (detailState?.kind === "detail" && detailState.detail.description.state === "unavailable") ?
          <p>{uk ? "Опис недоступний у цьому перегляді. Перевірте оригінал на сайті джерела." : "The description is unavailable in this preview. Check the original on the source site."}</p> : null}
        {detailState?.kind === "closed" || detailState?.kind === "expired" || detailState?.kind === "missing" ?
          <VacancyAnalysisError>{describedAvailability!}</VacancyAnalysisError> : null}
        {detailState?.kind === "unavailable" ? <div className="grid gap-2">
          <VacancyAnalysisError>{uk ? "Не вдалося отримати деталі вакансії." : "Couldn’t load the vacancy details."}</VacancyAnalysisError>
          <Button variant="outline" className="justify-self-start" onClick={() => void load()}>{uk ? "Спробувати ще раз" : "Retry"}</Button>
        </div> : null}
        {detailState?.kind === "backoff" ? <div>
          <VacancyAnalysisError>{uk ? `Забагато запитів до ${name}.` : `Too many requests to ${name}.`}</VacancyAnalysisError>
          {pilotDate(detailState.retryAt) !== null ? <p className="mt-1 text-muted-foreground">{uk ? "Повторіть не раніше: " : "Try again after: "}
            <CardDate value={detailState.retryAt ?? null} uk={uk} time /></p> : null}
        </div> : null}
        {!closedOrMissing ? <div className="flex min-w-0 flex-wrap items-center gap-2 border-t border-border pt-3">
          {attribution && attribution !== action ? <a href={attribution} target="_blank" rel="noopener noreferrer"
            data-pilot-outbound="attribution" className="rounded px-1 py-2 text-sm text-primary underline underline-offset-2">
            {uk ? `Джерело: ${name}` : `Source: ${name}`}
          </a> : null}
          {outboundAction}
        </div> : null}
      </VacancyAnalysisDialog>
    </Dialog.Root>
  );
}

/** This transport is only turned on by the server page's synthetic development fixture gate. */
export function ExternalPilotFixtureCard({ row }: { row: PilotVisibleRow }) {
  const loader: LoadPilotDetail = async (source, detailsId) =>
    (await import("@/features/vacancies/external-pilot-fixtures")).loadPilotFixtureDetail(source, detailsId);
  return <ExternalPilotVacancyCard row={row} loadDetails={loader} />;
}

type JobicySnapshotCardProps = { row: PilotVisibleRow; description: PilotDescription | null; detailFence?: string | null };

function JobicyDetailSession({ row, description, detailFence = null }: JobicySnapshotCardProps) {
  const [readOnClick] = useState(() => createJobicyClickDetails(row, detailFence));
  const loader: CardDetailLoader = async (source, id, signal) => description
    ? cachedJobicyModal(row, description, source, id) : readOnClick(source, id, signal);
  return <ExternalPilotVacancyCard row={row} loadDetails={loader} />;
}

export function JobicySnapshotCard(props: JobicySnapshotCardProps) {
  const { row, description, detailFence = null } = props;
  const key = description ? null : jobicyClickDetailsKey(row, detailFence);
  // A change of fence, row, or capability cancels the old modal's request and
  // clears its in-memory body. Ordinary language/theme rerenders retain focus.
  return <JobicyDetailSession key={key ?? "without-lazy-details"} {...props} detailFence={key ? detailFence : null} />;
}
