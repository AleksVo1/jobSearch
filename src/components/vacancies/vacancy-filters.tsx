"use client";

import * as React from "react";
import Link from "next/link";
import { CheckIcon, ChevronDownIcon, SlidersHorizontalIcon } from "lucide-react";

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

const filterLabelClassName = "whitespace-nowrap text-[0.64rem] font-semibold uppercase tracking-[0.22em] text-muted-foreground";
const filterControlClassName = "min-h-9 rounded-xl border border-border bg-background text-sm text-foreground shadow-sm";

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
  const labelFor = (option: string) => {
    const provider = name === "source" ? externalFilterSource(option) : null;
    return provider ? pilotProvider(provider) : formatVacancyFacetLabel(option, language === "uk");
  };
  const initialValue = value ?? defaultValue ?? normalizedOptions[0] ?? "";
  const [selected, setSelected] = React.useState(initialValue);
  const [open, setOpen] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const triggerRef = React.useRef<HTMLButtonElement | null>(null);
  const listboxRef = React.useRef<HTMLDivElement | null>(null);
  const labelId = React.useId();
  const valueId = React.useId();
  const listboxId = React.useId();

  React.useEffect(() => {
    if (!open) return;

    const listbox = listboxRef.current;
    (listbox?.querySelector<HTMLButtonElement>('[aria-selected="true"]') ?? listbox?.querySelector<HTMLButtonElement>('[role="option"]'))?.focus();
    const handlePointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [open]);

  function closeListbox() {
    triggerRef.current?.focus();
    setOpen(false);
  }

  function handleListboxKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape" || event.key === "Tab") {
      if (event.key === "Escape") event.preventDefault();
      closeListbox();
      return;
    }
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;

    const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="option"]')];
    const index = buttons.findIndex(button => button === document.activeElement);
    const next = event.key === "Home" ? 0
      : event.key === "End" ? buttons.length - 1
        : event.key === "ArrowDown" ? Math.min(index + 1, buttons.length - 1)
          : Math.max(index - 1, 0);
    event.preventDefault();
    buttons[next]?.focus();
  }

  return (
      <div ref={rootRef} className={cn("relative flex min-w-0 flex-col gap-1.5", className)}>
      <span id={labelId} className={filterLabelClassName}>{label}</span>
      <input type="hidden" name={name} value={selected} />
      <button
        ref={triggerRef}
        type="button"
        aria-labelledby={`${labelId} ${valueId}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        onClick={() => setOpen((current) => !current)}
        className={cn(
          "flex w-full items-center justify-between gap-2 ps-3 pe-[14px] transition hover:border-ring/40",
          filterControlClassName
        )}
      >
        <span id={valueId} className="min-w-0 flex-1 break-words py-1 text-left leading-5">{labelFor(selected)}</span>
        <ChevronDownIcon className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>
      {open ? (
        <div className="absolute left-0 top-full z-30 mt-2 max-h-64 w-full overflow-y-auto rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-lg">
          <div ref={listboxRef} id={listboxId} role="listbox" aria-labelledby={labelId} onKeyDown={handleListboxKeyDown} className="grid gap-1">
            {normalizedOptions.map((option) => {
              const active = selected === option;
              return (
                <button
                  key={option}
                  type="button"
                  role="option"
                  aria-selected={active}
                  tabIndex={-1}
                  onClick={() => {
                    setSelected(option);
                    closeListbox();
                  }}
                  className={cn(
                    "flex min-w-0 items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm text-popover-foreground transition hover:bg-muted focus-visible:-outline-offset-2 focus-visible:outline-current",
                    active && "bg-primary text-primary-foreground hover:bg-primary"
                  )}
                >
                  <span className="min-w-0 flex-1 break-words pr-1">{labelFor(option)}</span>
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
  externalPilotEnabled = false,
  externalJobicyOnly = false,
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
          className={cn(filterControlClassName, "px-3 dark:bg-background")}
        />
      </label>

      <FilterSelect name="qaType" value={qaType} label={uk ? "Напрям" : "Type"} options={[...qaTypes]} />
      <FilterSelect name="experienceLevel" value={experienceLevel} label={uk ? "Досвід" : "Experience"} options={[...experienceLevels]} />
      <FilterSelect name="workFormat" value={workFormat} label={uk ? "Формат роботи" : "Work Format"} options={[...workFormats]} />
      <FilterSelect name="source" value={source} label={uk ? "Джерело" : "Source"} options={externalPilotEnabled ? [...vacancySources, ...(externalJobicyOnly ? ["external-jobicy"] : externalSourceOptions)] : [...vacancySources]} />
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
    <div className="col-span-full flex min-w-0 flex-col gap-2 border-t border-border pt-3">
      <div className="flex flex-wrap items-center gap-2">
        {activeFilterCount > 0 ? (
          <Badge variant="secondary">{uk ? `Активних фільтрів: ${activeFilterCount}` : `${activeFilterCount} active filters`}</Badge>
        ) : (
          <Badge variant="outline" className="bg-muted text-muted-foreground">{uk ? "Немає активних фільтрів" : "No active filters"}</Badge>
        )}
      </div>
      <div className="grid min-w-0 grid-cols-2 gap-2">
        <Button type="submit" size="sm" className="rounded-xl px-4">{uk ? "Застосувати" : "Apply"}</Button>
        <Link
          href={basePath}
          className={cn(buttonVariants({ variant: "outline", size: "sm" }), "rounded-xl px-4")}
        >
          {uk ? "Скинути" : "Clear"}
        </Link>
      </div>
    </div>
  );

  return (
    <details data-native-i18n className="rounded-[1.25rem] border border-border bg-card p-3 shadow-sm">
      <summary className="flex list-none items-center justify-between gap-3 rounded-lg text-sm font-semibold text-card-foreground">
        <span>{mobileSummaryLabel}</span>
        <SlidersHorizontalIcon className="size-4 shrink-0 text-muted-foreground" />
      </summary>
      <form action={basePath} className="mt-4 grid min-w-0 grid-cols-1 gap-3">
        {filterControls}
        {filterFooter}
      </form>
    </details>
  );
}
