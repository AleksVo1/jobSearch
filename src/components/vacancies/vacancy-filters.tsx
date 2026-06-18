import Link from "next/link";

import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
}

function SelectField({
  name,
  value,
  label,
  options,
}: {
  name: string;
  value?: string;
  label: string;
  options: string[];
}) {
  return (
    <label className="flex flex-col gap-2">
      <span className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
        {label}
      </span>
      <select
        name={name}
        defaultValue={value ?? "all"}
        className="h-9 rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <option value="all">All</option>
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
}: VacancyFiltersProps) {
  return (
    <form className="grid gap-3 rounded-2xl border bg-card p-4 lg:grid-cols-[1.4fr_repeat(4,minmax(0,1fr))_auto] lg:items-end">
      <label className="flex flex-col gap-2">
        <span className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
          Search
        </span>
        <Input
          name="search"
          defaultValue={search ?? ""}
          placeholder="QA, Playwright, mobile, remote..."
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
        label="Level"
        options={[...experienceLevels]}
      />
      <SelectField
        name="workFormat"
        value={workFormat}
        label="Format"
        options={[...workFormats]}
      />
      <SelectField
        name="source"
        value={source}
        label="Source"
        options={[...vacancySources]}
      />

      <div className="flex items-center gap-2 lg:justify-end">
        <Button type="submit" className="h-9">
          Apply
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-9"
          render={<Link href="/vacancies" />}
        >
          Reset
        </Button>
      </div>

      <div className="lg:col-span-full flex flex-wrap gap-2 pt-1">
        <Badge variant="outline">Relevant-only feed</Badge>
        <Badge variant="outline">Server-rendered</Badge>
        <Badge variant="outline">Neon-backed</Badge>
      </div>
    </form>
  );
}
