"use client";

import Link from "next/link";
import { SlidersHorizontalIcon } from "lucide-react";

import { CustomSelect, type CustomSelectOption } from "@/components/common/custom-select";
import { useLanguage } from "@/components/providers/language-provider";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { applicationResponseStatuses, type ApplicationResponseStatus } from "@/features/applications/constants";
import { formatItDomainLabel } from "@/features/vacancies/domains";
import { itDomains } from "@/features/vacancies/types";
import { cn } from "@/lib/utils";

const filterLabelClassName =
  "text-[0.64rem] font-semibold uppercase tracking-[0.22em] text-muted-foreground";
const filterControlClassName =
  "min-h-10 rounded-xl border-input bg-card text-sm text-card-foreground shadow-sm";

const statusLabels: Record<ApplicationResponseStatus, [uk: string, en: string]> = {
  no_response: ["Відповіді ще немає", "No response yet"],
  recruiter_replied: ["Інше оновлення", "Other update"],
  screening: ["Скринінг", "Screening"],
  interview_scheduled: ["Співбесіду заплановано", "Interview scheduled"],
  test_task: ["Тестове завдання", "Test task"],
  offer: ["Офер", "Offer"],
  rejected: ["Відмова", "Rejected"],
  withdrawn: ["Відкликано", "Withdrawn"],
};

export function ApplicationsFilters({
  search,
  status,
  source,
  workFormat,
  itDomain,
  sort,
  weekOffset = 0,
}: {
  search?: string;
  status?: string;
  source?: string;
  workFormat?: string;
  itDomain?: string;
  sort?: string;
  weekOffset?: number;
}) {
  const { language } = useLanguage();
  const uk = language === "uk";
  const t = (ukText: string, enText: string) => (uk ? ukText : enText);

  const statusOptions: CustomSelectOption[] = [
    { value: "all", label: t("Усі статуси", "All statuses") },
    ...applicationResponseStatuses.map((value) => ({
      value,
      label: t(...statusLabels[value]),
    })),
  ];

  const sourceOptions: CustomSelectOption[] = [
    { value: "all", label: t("Усі джерела", "All sources") },
    { value: "manual", label: t("Додано вручну", "Manually added") },
    { value: "djinni", label: "Djinni" },
    { value: "dou", label: "DOU" },
    { value: "robota", label: "robota.ua" },
    { value: "linkedin", label: "LinkedIn" },
  ];

  const workFormatOptions: CustomSelectOption[] = [
    { value: "all", label: t("Усі формати", "All formats") },
    { value: "remote", label: t("Віддалено", "Remote") },
    { value: "hybrid", label: t("Гібрид", "Hybrid") },
    { value: "office", label: t("Офіс", "Office") },
  ];

  const domainOptions: CustomSelectOption[] = [
    { value: "all", label: t("Усі напрями", "All IT domains") },
    ...itDomains.map((domain) => ({
      value: domain,
      label: formatItDomainLabel(domain, uk),
    })),
  ];

  const sortOptions: CustomSelectOption[] = [
    { value: "application_desc", label: t("Спочатку новіші подачі", "Newest applications") },
    { value: "application_asc", label: t("Спочатку старіші подачі", "Oldest applications") },
    { value: "response_desc", label: t("За датою відповіді", "Latest response") },
    { value: "followup_asc", label: t("За найближчим follow-up", "Next follow-up soonest") },
    { value: "match_desc", label: t("За відповідністю резюме", "Highest resume match") },
  ];

  const activeFilterCount = [
    search,
    status,
    source,
    workFormat,
    itDomain,
    sort && sort !== "application_desc" ? sort : undefined,
  ].filter((value) => value && value !== "all").length;

  const mobileSummaryLabel =
    activeFilterCount > 0
      ? t(`Фільтри · активних: ${activeFilterCount}`, `Filters · ${activeFilterCount} active`)
      : t("Фільтри", "Filters");

  const clearHref = weekOffset !== 0 ? `/applications?week=${weekOffset}` : "/applications";

  const filterControls = (
    <>
      <label className="col-span-full flex min-w-0 flex-col gap-1.5">
        <span className={filterLabelClassName}>{t("Пошук", "Search")}</span>
        <Input
          name="search"
          defaultValue={search ?? ""}
          placeholder={t("Пошук за посадою, компанією або нотатками", "Search by title, company, or notes")}
          className={cn("px-3 dark:bg-card", filterControlClassName)}
        />
      </label>

      <div className="flex min-w-0 flex-col gap-1.5">
        <span className={filterLabelClassName}>{t("Статус", "Status")}</span>
        <CustomSelect
          name="status"
          defaultValue={status ?? "all"}
          options={statusOptions}
          ariaLabel={t("Статус", "Status")}
          buttonClassName={filterControlClassName}
        />
      </div>

      <div className="flex min-w-0 flex-col gap-1.5">
        <span className={filterLabelClassName}>{t("Джерело", "Source")}</span>
        <CustomSelect
          name="source"
          defaultValue={source ?? "all"}
          options={sourceOptions}
          ariaLabel={t("Джерело", "Source")}
          buttonClassName={filterControlClassName}
        />
      </div>

      <div className="flex min-w-0 flex-col gap-1.5">
        <span className={filterLabelClassName}>{t("Формат роботи", "Work Format")}</span>
        <CustomSelect
          name="workFormat"
          defaultValue={workFormat ?? "all"}
          options={workFormatOptions}
          ariaLabel={t("Формат роботи", "Work format")}
          buttonClassName={filterControlClassName}
        />
      </div>

      <div className="flex min-w-0 flex-col gap-1.5">
        <span className={filterLabelClassName}>{t("Напрям IT", "IT Domain")}</span>
        <CustomSelect
          name="itDomain"
          defaultValue={itDomain ?? "all"}
          options={domainOptions}
          ariaLabel={t("Напрям IT", "IT Domain")}
          buttonClassName={filterControlClassName}
        />
      </div>

      <div className="col-span-full flex min-w-0 flex-col gap-1.5">
        <span className={filterLabelClassName}>{t("Сортування", "Sort by")}</span>
        <CustomSelect
          name="sort"
          defaultValue={sort ?? "application_desc"}
          options={sortOptions}
          ariaLabel={t("Сортування", "Sort by")}
          buttonClassName={filterControlClassName}
        />
      </div>
    </>
  );

  const filterFooter = (
    <div className="col-span-full flex flex-col gap-2 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-2">
        {activeFilterCount > 0 ? (
          <Badge variant="secondary">
            {t(`Активних фільтрів: ${activeFilterCount}`, `${activeFilterCount} active filters`)}
          </Badge>
        ) : (
          <Badge
            variant="outline"
            className="border-border bg-muted text-muted-foreground"
          >
            {t("Без фільтрів", "No active filters")}
          </Badge>
        )}
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
        <Button type="submit" size="sm" className="rounded-xl px-4">
          {t("Застосувати", "Apply")}
        </Button>
        <Link
          href={clearHref}
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "rounded-xl px-4"
          )}
        >
          {t("Скинути", "Clear")}
        </Link>
      </div>
    </div>
  );

  return (
    <details data-native-i18n className="rounded-[1.25rem] border border-border bg-card p-3 shadow-sm">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-card-foreground">
        <span>{mobileSummaryLabel}</span>
        <SlidersHorizontalIcon className="size-4 text-muted-foreground" />
      </summary>
      <form
        className="mt-4 grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2"
        action="/applications"
      >
        {weekOffset !== 0 ? (
          <input type="hidden" name="week" value={String(weekOffset)} />
        ) : null}
        {filterControls}
        {filterFooter}
      </form>
    </details>
  );
}
