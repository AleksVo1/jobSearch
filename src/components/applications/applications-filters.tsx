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
  "text-[0.64rem] font-semibold uppercase tracking-[0.22em] text-muted-foreground";
const filterControlClassName =
  "min-h-10 rounded-xl border-input bg-card text-sm text-card-foreground shadow-sm";

const statusOptions: CustomSelectOption[] = [
  { value: "all", label: "All statuses" },
  ...Object.entries(applicationStatusMeta).filter(([value]) => value !== "recruiter_replied").map(([value, meta]) => ({
    value,
    label: meta.label,
  })),
];

const sourceOptions: CustomSelectOption[] = [
  { value: "all", label: "All sources" },
  { value: "manual", label: "Manually added" },
  { value: "djinni", label: "Djinni" },
  { value: "dou", label: "DOU" },
  { value: "robota", label: "robota.ua" },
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
      <label className="col-span-full flex min-w-0 flex-col gap-1.5">
        <span className={filterLabelClassName}>Search</span>
        <Input
          name="search"
          defaultValue={search ?? ""}
          placeholder="Search by title or company"
          className={cn("px-3 dark:bg-card", filterControlClassName)}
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
    <div className="col-span-full flex flex-col gap-2 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-2">
        {activeFilterCount > 0 ? (
          <Badge variant="secondary">{activeFilterCount} active filters</Badge>
        ) : (
          <Badge
            variant="outline"
            className="border-border bg-muted text-muted-foreground"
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
            "rounded-xl px-4"
          )}
        >
          Clear
        </Link>
      </div>
    </div>
  );

  return (
    <details className="rounded-[1.25rem] border border-border bg-card p-3 shadow-sm">
      <summary className="flex list-none items-center justify-between gap-3 text-sm font-semibold text-card-foreground">
        <span>{mobileSummaryLabel}</span>
        <SlidersHorizontalIcon className="size-4 text-muted-foreground" />
      </summary>
      <form
        className="mt-4 grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2"
        action="/applications"
      >
        {filterControls}
        {filterFooter}
      </form>
    </details>
  );
}
