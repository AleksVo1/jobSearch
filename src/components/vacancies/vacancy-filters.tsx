"use client";

import Link from "next/link";
import { SlidersHorizontalIcon } from "lucide-react";

import { GetFilterSelect } from "@/components/common/get-filter-select";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/providers/language-provider";
import { externalFilterSource, externalSourceOptions, pilotProvider } from "@/features/vacancies/external-pilot-feed";
import { formatVacancyFacetLabel } from "@/features/vacancies/labels";
import {
  experienceLevels,
  qaTypes,
  vacancyFacet,
  vacancySources,
  workFormats,
} from "@/features/vacancies/types";

interface VacancyFiltersProps {
  search?: string;
  qaType?: string;
  experienceLevel?: string;
  workFormat?: string;
  source?: string;
  sort?: string;
  basePath?: string;
  externalPilotEnabled?: boolean;
  externalJobicyOnly?: boolean;
}

const filterLabelClassName = "text-xs font-medium text-muted-foreground";
const filterControlClassName = "min-h-10 rounded-xl border border-input bg-background text-base text-foreground shadow-sm pointer-coarse:min-h-11 sm:text-sm";

export function VacancyFilters({
  search,
  qaType,
  experienceLevel,
  workFormat,
  source,
  sort,
  basePath = "/vacancies",
  externalPilotEnabled = false,
  externalJobicyOnly = false,
}: VacancyFiltersProps) {
  const { language } = useLanguage();
  const uk = language === "uk";
  const sources = externalPilotEnabled
    ? [...vacancySources, ...(externalJobicyOnly ? ["external-jobicy"] : externalSourceOptions)]
    : vacancySources;
  const filters = [
    { name: "qaType", label: uk ? "Напрям" : "Type", values: qaTypes, value: qaType },
    { name: "experienceLevel", label: uk ? "Досвід" : "Experience", values: experienceLevels, value: experienceLevel },
    { name: "workFormat", label: uk ? "Формат роботи" : "Work Format", values: workFormats, value: workFormat },
    { name: "source", label: uk ? "Джерело" : "Source", values: sources, value: source },
  ].map(({ name, label, values, value }) => {
    const choices = ["all", ...values];
    return {
      name,
      label,
      defaultValue: vacancyFacet(value, values) ?? "all",
      options: choices.map(option => {
        const provider = name === "source" ? externalFilterSource(option) : null;
        return {
          value: option,
          label: provider ? pilotProvider(provider) : formatVacancyFacetLabel(option, uk),
        };
      }),
    };
  });
  const sortOptions = ["newest", "oldest"].map(value => ({ value, label: formatVacancyFacetLabel(value, uk) }));
  const activeFilterCount = Number(Boolean(search)) + filters.filter(field => field.defaultValue !== "all").length;
  const mobileSummaryLabel = activeFilterCount > 0 ? (uk ? `Фільтри · активних: ${activeFilterCount}` : `Filters · ${activeFilterCount} active`) : (uk ? "Фільтри" : "Filters");

  const filterControls = (
    <>
      <label className="col-span-full flex min-w-0 flex-col gap-1.5">
        <span className={filterLabelClassName}>{uk ? "Пошук" : "Search"}</span>
        <Input
          name="search"
          defaultValue={search ?? ""}
          placeholder={uk ? "Пошук за назвою або компанією" : "Search by title or company"}
          className={cn(filterControlClassName, "px-3 dark:bg-background")}
        />
      </label>

      {filters.map(field => (
        <GetFilterSelect key={field.name} dynamicOptions={field.name === "source"} {...field} />
      ))}
      <GetFilterSelect name="sort" label={uk ? "Сортування" : "Sort"} options={sortOptions} defaultValue={sort} />
    </>
  );

  const filterFooter = (
    <div className="col-span-full flex min-w-0 flex-col gap-2 border-t border-border pt-3">
      <div className="flex flex-wrap items-center gap-2">
        {activeFilterCount > 0 ? (
          <Badge variant="secondary">{uk ? `Активних фільтрів: ${activeFilterCount}` : `${activeFilterCount} active filters`}</Badge>
        ) : (
          <Badge variant="outline" className="bg-muted text-muted-foreground">{uk ? "Немає активних фільтрів" : "No active filters"}</Badge>
        )}
      </div>
      <div className="grid min-w-0 grid-cols-2 gap-2">
        <Button type="submit" size="sm" className="rounded-xl px-4 max-sm:min-h-11 pointer-coarse:min-h-11">{uk ? "Застосувати" : "Apply"}</Button>
        <Link
          href={basePath}
          className={cn(buttonVariants({ variant: "outline", size: "sm" }), "rounded-xl px-4 max-sm:min-h-11 pointer-coarse:min-h-11")}
        >
          {uk ? "Скинути" : "Clear"}
        </Link>
      </div>
    </div>
  );

  return (
    <details data-native-i18n className="rounded-[1.25rem] border border-border bg-card p-3 shadow-sm">
      <summary className="flex list-none items-center justify-between gap-3 rounded-lg text-sm font-semibold text-card-foreground max-sm:min-h-11 pointer-coarse:min-h-11">
        <span>{mobileSummaryLabel}</span>
        <SlidersHorizontalIcon className="size-4 shrink-0 text-muted-foreground" />
      </summary>
      <form key={JSON.stringify([basePath, search, qaType, experienceLevel, workFormat, source, sort])} method="get" action={basePath} className="mt-4 grid min-w-0 grid-cols-1 gap-3">
        {filterControls}
        {filterFooter}
      </form>
    </details>
  );
}
