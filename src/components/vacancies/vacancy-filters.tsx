import Link from "next/link";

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
      <span className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
        {label}
      </span>
      <select
        name={name}
        defaultValue={value ?? defaultValue ?? (includeAll ? "all" : options[0])}
        className="h-9 rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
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
      <label className="flex flex-col gap-2">
        <span className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
          Search QA
        </span>
        <Input
          name="search"
          defaultValue={search ?? ""}
          placeholder="Search by title or company"
          className="h-9"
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

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center lg:justify-end">
        <Button type="submit" className="h-9 sm:flex-1 lg:flex-none">
          Apply Filters
        </Button>
        <Link
          href="/vacancies"
          className={cn(
            buttonVariants({
              variant: "outline",
            }),
            "h-9 sm:flex-1 lg:flex-none"
          )}
        >
          Clear Filters
        </Link>
      </div>
    </>
  );

  return (
    <>
      <details className="rounded-2xl border bg-card p-4 shadow-sm lg:hidden">
        <summary className="cursor-pointer list-none text-sm font-semibold text-slate-950">
          {mobileSummaryLabel}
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

      <form className="hidden gap-4 rounded-2xl border bg-card p-4 shadow-sm lg:grid lg:grid-cols-[1.4fr_repeat(5,minmax(0,1fr))_auto] lg:items-end">
        {filterFields}
        <div className="flex flex-wrap items-center gap-2 pt-1 lg:col-span-full">
          {activeFilterCount > 0 ? (
            <Badge variant="secondary">{activeFilterCount} active filters</Badge>
          ) : null}
        </div>
      </form>
    </>
  );
}
