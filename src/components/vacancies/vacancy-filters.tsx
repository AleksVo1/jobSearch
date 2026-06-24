import Link from "next/link";
import { SlidersHorizontalIcon } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  experienceLevels,
  qaTypes,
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
}

function SelectField({
  name,
  value,
  label,
  options,
  includeAll = true,
  defaultValue,
}: {
  name: string;
  value?: string;
  label: string;
  options: string[];
  includeAll?: boolean;
  defaultValue?: string;
}) {
  return (
    <label className="flex flex-col gap-2">
      <span className="text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-slate-500">
        {label}
      </span>
      <select
        name={name}
        defaultValue={value ?? defaultValue ?? (includeAll ? "all" : options[0])}
        className="h-11 rounded-2xl border border-white/80 bg-white px-3 text-sm text-slate-700 outline-none transition focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {includeAll ? <option value="all">All</option> : null}
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}

export function VacancyFilters({
  search,
  qaType,
  experienceLevel,
  workFormat,
  source,
  sort,
}: VacancyFiltersProps) {
  const activeFilterCount = [search, qaType, experienceLevel, workFormat, source].filter(
    (value) => value && value !== "all"
  ).length;
  const mobileSummaryLabel =
    activeFilterCount > 0 ? `Filters · ${activeFilterCount} active` : "Filters";

  const filterFields = (
    <>
      <label className="flex flex-col gap-2 lg:col-span-2 xl:col-span-2">
        <span className="text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-slate-500">
          Search QA
        </span>
        <Input
          name="search"
          defaultValue={search ?? ""}
          placeholder="Search by title or company"
          className="h-11 rounded-2xl border-white/80 bg-white"
        />
      </label>

      <SelectField
        name="qaType"
        value={qaType}
        label="QA Type"
        options={[...qaTypes]}
      />
      <SelectField
        name="experienceLevel"
        value={experienceLevel}
        label="Experience Level"
        options={[...experienceLevels]}
      />
      <SelectField
        name="workFormat"
        value={workFormat}
        label="Work Format"
        options={[...workFormats]}
      />
      <SelectField
        name="source"
        value={source}
        label="Source"
        options={[...vacancySources]}
      />
      <SelectField
        name="sort"
        value={sort}
        label="Sort by Date"
        options={["newest", "oldest"]}
        includeAll={false}
        defaultValue="newest"
      />

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center lg:justify-end xl:col-span-2">
        <Button type="submit" className="h-11 rounded-2xl sm:flex-1 lg:flex-none">
          Apply Filters
        </Button>
        <Link
          href="/vacancies"
          className={cn(
            buttonVariants({
              variant: "outline",
            }),
            "h-11 rounded-2xl border-white/80 bg-white sm:flex-1 lg:flex-none"
          )}
        >
          Clear Filters
        </Link>
      </div>
    </>
  );

  return (
    <>
      <details className="rounded-[1.75rem] border border-white/80 bg-white/84 p-4 shadow-sm backdrop-blur-sm lg:hidden">
        <summary className="flex list-none items-center justify-between gap-3 text-sm font-semibold text-slate-950">
          <span>{mobileSummaryLabel}</span>
          <SlidersHorizontalIcon className="size-4 text-slate-500" />
        </summary>
        <form className="mt-4 grid gap-4">
          {filterFields}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {activeFilterCount > 0 ? (
              <Badge variant="secondary">{activeFilterCount} active filters</Badge>
            ) : null}
          </div>
        </form>
      </details>

      <form className="hidden gap-4 rounded-[1.75rem] border border-white/80 bg-white/84 p-4 shadow-sm backdrop-blur-sm lg:grid lg:grid-cols-[minmax(0,1.4fr)_repeat(5,minmax(0,1fr))_minmax(0,1.2fr)] lg:items-end">
        {filterFields}
        <div className="flex flex-wrap items-center gap-2 pt-1 lg:col-span-full">
          {activeFilterCount > 0 ? (
            <Badge variant="secondary">{activeFilterCount} active filters</Badge>
          ) : (
            <Badge variant="outline" className="border-slate-200 bg-slate-50 text-slate-600">
              No active filters
            </Badge>
          )}
        </div>
      </form>
    </>
  );
}
