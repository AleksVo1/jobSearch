"use client";

import Link from "next/link";
import { SlidersHorizontalIcon } from "lucide-react";

import { CustomSelect, type CustomSelectOption } from "@/components/common/custom-select";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { applicationStatusMeta } from "@/features/applications/constants";
import { cn } from "@/lib/utils";

const filterLabelClassName =
  "text-[0.64rem] font-semibold uppercase tracking-[0.22em] text-slate-500";
const filterControlClassName =
  "h-9 rounded-xl border-slate-200 bg-white text-sm text-slate-700 shadow-sm";

const statusOptions: CustomSelectOption[] = [
  { value: "all", label: "All statuses" },
  ...Object.entries(applicationStatusMeta).map(([value, meta]) => ({
    value,
    label: meta.label,
  })),
];

const sourceOptions: CustomSelectOption[] = [
  { value: "all", label: "All sources" },
  { value: "djinni", label: "Djinni" },
  { value: "dou", label: "DOU" },
  { value: "jooble", label: "Jooble" },
];

const workFormatOptions: CustomSelectOption[] = [
  { value: "all", label: "All formats" },
  { value: "remote", label: "Remote" },
  { value: "hybrid", label: "Hybrid" },
  { value: "office", label: "Office" },
];

export function ApplicationsFilters({
  search,
  status,
  source,
  workFormat,
}: {
  search?: string;
  status?: string;
  source?: string;
  workFormat?: string;
}) {
  const activeFilterCount = [search, status, source, workFormat].filter(
    (value) => value && value !== "all"
  ).length;
  const mobileSummaryLabel =
    activeFilterCount > 0 ? `Filters · ${activeFilterCount} active` : "Filters";

  const filterControls = (
    <>
      <label className="col-span-full flex min-w-0 flex-col gap-1.5 lg:col-span-5 xl:col-span-6">
        <span className={filterLabelClassName}>Search</span>
        <Input
          name="search"
          defaultValue={search ?? ""}
          placeholder="Search by title or company"
          className={cn("px-3", filterControlClassName)}
        />
      </label>

      <div className="flex min-w-0 flex-col gap-1.5">
        <span className={filterLabelClassName}>Status</span>
        <CustomSelect
          name="status"
          defaultValue={status ?? "all"}
          options={statusOptions}
          ariaLabel="Status"
          buttonClassName={filterControlClassName}
        />
      </div>

      <div className="flex min-w-0 flex-col gap-1.5">
        <span className={filterLabelClassName}>Source</span>
        <CustomSelect
          name="source"
          defaultValue={source ?? "all"}
          options={sourceOptions}
          ariaLabel="Source"
          buttonClassName={filterControlClassName}
        />
      </div>

      <div className="flex min-w-0 flex-col gap-1.5">
        <span className={filterLabelClassName}>Work Format</span>
        <CustomSelect
          name="workFormat"
          defaultValue={workFormat ?? "all"}
          options={workFormatOptions}
          ariaLabel="Work format"
          buttonClassName={filterControlClassName}
        />
      </div>
    </>
  );

  const filterFooter = (
    <div className="col-span-full flex flex-col gap-2 border-t border-slate-200/80 pt-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-2">
        {activeFilterCount > 0 ? (
          <Badge variant="secondary">{activeFilterCount} active filters</Badge>
        ) : (
          <Badge
            variant="outline"
            className="border-slate-200 bg-slate-50 text-slate-600"
          >
            No active filters
          </Badge>
        )}
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
        <Button type="submit" size="sm" className="rounded-xl px-4">
          Apply
        </Button>
        <Link
          href="/applications"
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "rounded-xl border-slate-200 bg-white px-4"
          )}
        >
          Clear
        </Link>
      </div>
    </div>
  );

  return (
    <>
      <details className="rounded-[1.25rem] border border-slate-200 bg-white/92 p-3 shadow-sm lg:hidden">
        <summary className="flex list-none items-center justify-between gap-3 text-sm font-semibold text-slate-950">
          <span>{mobileSummaryLabel}</span>
          <SlidersHorizontalIcon className="size-4 text-slate-500" />
        </summary>
        <form className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2" action="/applications">
          {filterControls}
          {filterFooter}
        </form>
      </details>

      <form
        className="hidden grid-cols-[minmax(0,2.1fr)_repeat(3,minmax(10rem,1fr))] gap-3 rounded-[1.25rem] border border-slate-200 bg-white/92 p-4 shadow-sm lg:grid lg:items-end"
        action="/applications"
      >
        {filterControls}
        {filterFooter}
      </form>
    </>
  );
}
