"use client";

import * as React from "react";
import Link from "next/link";
import { CheckIcon, ChevronDownIcon, SlidersHorizontalIcon } from "lucide-react";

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

function formatOption(option: string) {
  switch (option) {
    case "all":
      return "All";
    case "unknown":
      return "Not specified";
    case "mixed":
      return "Manual + Automation";
    case "dou":
      return "DOU";
    case "djinni":
      return "Djinni";
    case "jooble":
      return "Jooble";
    default:
      return option
        .split("_")
        .map((item) => item.charAt(0).toUpperCase() + item.slice(1))
        .join(" ");
  }
}

function FilterSelect({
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
  const normalizedOptions = includeAll ? ["all", ...options] : options;
  const initialValue = value ?? defaultValue ?? normalizedOptions[0] ?? "";
  const [selected, setSelected] = React.useState(initialValue);
  const [open, setOpen] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    setSelected(initialValue);
  }, [initialValue]);

  React.useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [open]);

  return (
    <div ref={rootRef} className="relative flex flex-col gap-2">
      <span className="text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-slate-500">
        {label}
      </span>
      <input type="hidden" name={name} value={selected} />
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="flex h-10 w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 shadow-sm transition hover:border-slate-300"
      >
        <span className="truncate">{formatOption(selected)}</span>
        <ChevronDownIcon className={cn("size-4 text-slate-500 transition-transform", open && "rotate-180")} />
      </button>
      {open ? (
        <div className="absolute left-0 top-full z-30 mt-2 max-h-64 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
          <div role="listbox" aria-label={label} className="grid gap-1">
            {normalizedOptions.map((option) => {
              const active = selected === option;
              return (
                <button
                  key={option}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    setSelected(option);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex items-center justify-between rounded-lg px-3 py-2 text-left text-sm text-slate-700 transition hover:bg-slate-50",
                    active && "bg-slate-900 text-white hover:bg-slate-900"
                  )}
                >
                  <span>{formatOption(option)}</span>
                  {active ? <CheckIcon className="size-4" /> : null}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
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
  const mobileSummaryLabel = activeFilterCount > 0 ? `Filters · ${activeFilterCount} active` : "Filters";

  const filterFields = (
    <>
      <label className="flex flex-col gap-2 lg:col-span-2">
        <span className="text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-slate-500">
          Search
        </span>
        <Input
          name="search"
          defaultValue={search ?? ""}
          placeholder="Search by title or company"
          className="h-10 rounded-xl border-slate-200 bg-white shadow-sm"
        />
      </label>

      <FilterSelect name="qaType" value={qaType} label="Type" options={[...qaTypes]} />
      <FilterSelect name="experienceLevel" value={experienceLevel} label="Experience" options={[...experienceLevels]} />
      <FilterSelect name="workFormat" value={workFormat} label="Work Format" options={[...workFormats]} />
      <FilterSelect name="source" value={source} label="Source" options={[...vacancySources]} />
      <FilterSelect
        name="sort"
        value={sort}
        label="Sort"
        options={["newest", "oldest"]}
        includeAll={false}
        defaultValue="newest"
      />

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center lg:justify-end xl:col-span-2">
        <Button type="submit" className="h-10 rounded-xl sm:flex-1 lg:flex-none">Apply Filters</Button>
        <Link
          href="/vacancies"
          className={cn(buttonVariants({ variant: "outline" }), "h-10 rounded-xl border-slate-200 bg-white sm:flex-1 lg:flex-none")}
        >
          Clear Filters
        </Link>
      </div>
    </>
  );

  return (
    <>
      <details className="rounded-[1.35rem] border border-slate-200 bg-white/92 p-3 shadow-sm lg:hidden">
        <summary className="flex list-none items-center justify-between gap-3 text-sm font-semibold text-slate-950">
          <span>{mobileSummaryLabel}</span>
          <SlidersHorizontalIcon className="size-4 text-slate-500" />
        </summary>
        <form className="mt-4 grid gap-3">
          {filterFields}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {activeFilterCount > 0 ? <Badge variant="secondary">{activeFilterCount} active filters</Badge> : null}
          </div>
        </form>
      </details>

      <form className="hidden gap-3 rounded-[1.35rem] border border-slate-200 bg-white/92 p-3 shadow-sm lg:grid lg:grid-cols-[minmax(0,1.3fr)_repeat(5,minmax(0,1fr))_minmax(0,1.15fr)] lg:items-end">
        {filterFields}
        <div className="flex flex-wrap items-center gap-2 pt-1 lg:col-span-full">
          {activeFilterCount > 0 ? (
            <Badge variant="secondary">{activeFilterCount} active filters</Badge>
          ) : (
            <Badge variant="outline" className="border-slate-200 bg-slate-50 text-slate-600">No active filters</Badge>
          )}
        </div>
      </form>
    </>
  );
}
