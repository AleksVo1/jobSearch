"use client";

import * as React from "react";
import Link from "next/link";
import { CheckIcon, ChevronDownIcon, SlidersHorizontalIcon } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/providers/language-provider";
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
  basePath?: string;
}

const filterLabelClassName = "whitespace-nowrap text-[0.64rem] font-semibold uppercase tracking-[0.22em] text-muted-foreground";
const filterControlClassName = "min-h-9 rounded-xl border-border bg-card text-sm text-card-foreground shadow-sm";

function formatOption(option: string, uk: boolean) {
  if (uk) {
    const labels: Record<string, string> = { all: "Усі", unknown: "Не вказано", mixed: "Manual + Automation", remote: "Віддалено", office: "Офіс", hybrid: "Гібрид", newest: "Найновіші", oldest: "Найстаріші", trainee: "Стажер" };
    if (labels[option]) return labels[option];
  }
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
    case "robota":
      return "robota.ua";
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
  className,
}: {
  name: string;
  value?: string;
  label: string;
  options: string[];
  includeAll?: boolean;
  defaultValue?: string;
  className?: string;
}) {
  const normalizedOptions = includeAll ? ["all", ...options] : options;
  const { language } = useLanguage();
  const initialValue = value ?? defaultValue ?? normalizedOptions[0] ?? "";
  const [selected, setSelected] = React.useState(initialValue);
  const [open, setOpen] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement | null>(null);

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
      <div ref={rootRef} className={cn("relative flex min-w-0 flex-col gap-1.5", className)}>
      <span className={filterLabelClassName}>{label}</span>
      <input type="hidden" name={name} value={selected} />
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className={cn(
          "flex w-full items-center justify-between gap-2 ps-3 pe-[14px] transition hover:border-ring/40",
          filterControlClassName
        )}
      >
        <span className="min-w-0 flex-1 break-words py-1 text-left leading-5">{formatOption(selected, language === "uk")}</span>
        <ChevronDownIcon className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>
      {open ? (
        <div className="absolute left-0 top-full z-30 mt-2 max-h-64 min-w-full overflow-y-auto rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-lg">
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
                    "flex min-w-0 items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm text-popover-foreground transition hover:bg-muted",
                    active && "bg-primary text-primary-foreground hover:bg-primary"
                  )}
                >
                  <span className="min-w-0 flex-1 break-words pr-1">{formatOption(option, language === "uk")}</span>
                  {active ? <CheckIcon className="size-4 shrink-0" /> : null}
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
  basePath = "/vacancies",
}: VacancyFiltersProps) {
  const { language } = useLanguage();
  const uk = language === "uk";
  const activeFilterCount = [search, qaType, experienceLevel, workFormat, source].filter(
    (value) => value && value !== "all"
  ).length;
  const mobileSummaryLabel = activeFilterCount > 0 ? (uk ? `Фільтри · активних: ${activeFilterCount}` : `Filters · ${activeFilterCount} active`) : (uk ? "Фільтри" : "Filters");

  const filterControls = (
    <>
      <label className="col-span-full flex min-w-0 flex-col gap-1.5">
        <span className={filterLabelClassName}>{uk ? "Пошук" : "Search"}</span>
        <Input
          name="search"
          defaultValue={search ?? ""}
          placeholder={uk ? "Пошук за назвою або компанією" : "Search by title or company"}
          className={cn("px-3", filterControlClassName)}
        />
      </label>

      <FilterSelect name="qaType" value={qaType} label={uk ? "Напрям" : "Type"} options={[...qaTypes]} />
      <FilterSelect name="experienceLevel" value={experienceLevel} label={uk ? "Досвід" : "Experience"} options={[...experienceLevels]} />
      <FilterSelect name="workFormat" value={workFormat} label={uk ? "Формат роботи" : "Work Format"} options={[...workFormats]} />
      <FilterSelect name="source" value={source} label={uk ? "Джерело" : "Source"} options={[...vacancySources]} />
      <FilterSelect
        name="sort"
        value={sort}
        label={uk ? "Сортування" : "Sort"}
        options={["newest", "oldest"]}
        includeAll={false}
        defaultValue="newest"
      />
    </>
  );

  const filterFooter = (
    <div className="col-span-full flex min-w-0 flex-col gap-2 border-t border-slate-200/80 pt-3">
      <div className="flex flex-wrap items-center gap-2">
        {activeFilterCount > 0 ? (
          <Badge variant="secondary">{uk ? `Активних фільтрів: ${activeFilterCount}` : `${activeFilterCount} active filters`}</Badge>
        ) : (
          <Badge variant="outline" className="border-slate-200 bg-slate-50 text-slate-600">{uk ? "Немає активних фільтрів" : "No active filters"}</Badge>
        )}
      </div>
      <div className="grid min-w-0 grid-cols-2 gap-2">
        <Button type="submit" size="sm" className="rounded-xl px-4">{uk ? "Застосувати" : "Apply"}</Button>
        <Link
          href={basePath}
          className={cn(buttonVariants({ variant: "outline", size: "sm" }), "rounded-xl border-slate-200 bg-white px-4")}
        >
          {uk ? "Скинути" : "Clear"}
        </Link>
      </div>
    </div>
  );

  return (
    <details data-native-i18n className="rounded-[1.25rem] border border-border bg-card p-3 shadow-sm">
      <summary className="flex list-none items-center justify-between gap-3 text-sm font-semibold text-card-foreground">
        <span>{mobileSummaryLabel}</span>
        <SlidersHorizontalIcon className="size-4 text-slate-500" />
      </summary>
      <form action={basePath} className="mt-4 grid min-w-0 grid-cols-1 gap-3">
        {filterControls}
        {filterFooter}
      </form>
    </details>
  );
}
