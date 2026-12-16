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
  itDomains,
  publicationSorts,
  qaTypes,
  resolveVacancySort,
  vacancyFacet,
  vacancySorts,
  vacancySources,
  workFormats,
  type ItDomain,
} from "@/features/vacancies/types";

interface VacancyFiltersProps {
  search?: string;
  itDomain?: string;
  selectedDomains?: readonly ItDomain[];
  subSpecialization?: string;
  qaType?: string;
  experienceLevel?: string;
  workFormat?: string;
  source?: string;
  sort?: string;
  onlyRelevant?: boolean;
  limit?: number;
  basePath?: string;
  externalPilotEnabled?: boolean;
  externalJobicyOnly?: boolean;
}

const filterLabelClassName = "text-xs font-medium text-muted-foreground";
const filterControlClassName = "min-h-10 rounded-xl border border-input bg-background text-base text-foreground shadow-sm pointer-coarse:min-h-11 sm:text-sm";

const QA_SUB_SPECS = [
  "qa_management",
  "manual_qa",
  "automation_qa",
  "mixed_qa",
  "qa_hardware",
] as const;

const QA_SUB_SPEC_LABELS: Record<(typeof QA_SUB_SPECS)[number], readonly [en: string, uk: string]> = {
  qa_management: ["QA Manager / Lead / Director", "QA Manager / Lead / Director"],
  manual_qa: ["Manual QA", "Manual QA"],
  automation_qa: ["Automation QA / SDET", "Automation QA / SDET"],
  mixed_qa: ["Manual + AQA", "Manual + AQA"],
  qa_hardware: ["QA Hardware / Embedded", "QA Hardware / Embedded"],
};

export function VacancyFilters({
  search,
  itDomain,
  selectedDomains,
  subSpecialization,
  qaType,
  experienceLevel,
  workFormat,
  source,
  sort,
  onlyRelevant,
  limit,
  basePath = "/vacancies",
  externalPilotEnabled = false,
  externalJobicyOnly = false,
}: VacancyFiltersProps) {
  const { language } = useLanguage();
  const uk = language === "uk";
  const sources = externalPilotEnabled
    ? [...vacancySources, ...(externalJobicyOnly ? ["external-jobicy"] : externalSourceOptions)]
    : vacancySources;
  const activeConfiguredDomains = selectedDomains?.length ? selectedDomains : undefined;
  const domainChoices = activeConfiguredDomains ?? itDomains;
  const resolvedDomain = vacancyFacet(itDomain, itDomains) ?? "all";
  const showDomainSelect = (domainChoices.length > 1) || (resolvedDomain !== "all");
  const isQaActive = resolvedDomain === "qa"
    || (resolvedDomain === "all" && (!activeConfiguredDomains || activeConfiguredDomains.includes("qa")));

  const filters = [
    ...(showDomainSelect ? [{ name: "itDomain", label: uk ? "IT-напрям" : "IT Domain", values: domainChoices, value: itDomain }] : []),
    ...(isQaActive ? [{ name: "qaType", label: uk ? "Тип QA" : "QA Type", values: qaTypes, value: qaType }] : []),
    ...(isQaActive ? [{ name: "subSpecialization", label: uk ? "Роль QA" : "QA Role", values: QA_SUB_SPECS, value: subSpecialization }] : []),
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
        if (option === "all" && name === "itDomain" && activeConfiguredDomains) {
          return { value: option, label: uk ? "Усі обрані" : "All selected" };
        }
        if (name === "subSpecialization" && option in QA_SUB_SPEC_LABELS) {
          const pair = QA_SUB_SPEC_LABELS[option as (typeof QA_SUB_SPECS)[number]];
          return { value: option, label: uk ? pair[1] : pair[0] };
        }
        const provider = name === "source" ? externalFilterSource(option) : null;
        return {
          value: option,
          label: provider ? pilotProvider(provider) : formatVacancyFacetLabel(option, uk),
        };
      }),
    };
  });
  const renderSort = (selectedSource?: string) => {
    const choices = basePath === "/vacancies" && !externalFilterSource(selectedSource) ? vacancySorts : publicationSorts;
    const options = choices.map(value => ({ value, label: formatVacancyFacetLabel(value, uk) }));
    const applied = resolveVacancySort(sort, basePath !== "/vacancies" || externalFilterSource(source) !== null);
    return <GetFilterSelect name="sort" label={uk ? "Сортування" : "Sort"} options={options}
      defaultValue={applied} resetValue={applied} dynamicOptions />;
  };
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

      {onlyRelevant && <input type="hidden" name="onlyRelevant" value="true" />}
      {limit && limit !== 10 ? <input type="hidden" name="limit" value={limit} /> : null}
      {filters.map(field => (
        <GetFilterSelect key={field.name} {...field} dynamicOptions={field.name === "source"}
          renderAfter={field.name === "source" ? renderSort : undefined} />
      ))}
    </>
  );

  const filterFooter = (
    <div className="col-span-full flex min-w-0 flex-col gap-2 border-t border-border pt-3">
      <div className="flex flex-wrap items-center gap-2">
        {activeFilterCount > 0 ? (
          <Badge variant="secondary">{uk ? `Активних фільтрів: ${activeFilterCount}` : `${activeFilterCount} active ${activeFilterCount === 1 ? "filter" : "filters"}`}</Badge>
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
      <form key={JSON.stringify([basePath, search, itDomain, selectedDomains, subSpecialization, qaType, experienceLevel, workFormat, source, sort, onlyRelevant, limit])} method="get" action={basePath} className="mt-4 grid min-w-0 grid-cols-1 gap-3">
        {filterControls}
        {filterFooter}
      </form>
    </details>
  );
}
