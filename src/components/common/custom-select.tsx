"use client";

import { Select } from "@base-ui/react/select";
import { CheckIcon, ChevronDownIcon } from "lucide-react";
import * as React from "react";

import { cn } from "@/lib/utils";

export interface CustomSelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export function CustomSelect({
  options,
  value,
  defaultValue,
  onValueChange,
  name,
  id,
  ariaLabel,
  ariaDescribedBy,
  ariaErrorMessage,
  ariaInvalid,
  disabled = false,
  required = false,
  placeholder = "—",
  className,
  buttonClassName,
  dropdownClassName,
}: {
  options: CustomSelectOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  name?: string;
  id?: string;
  ariaLabel?: string;
  ariaDescribedBy?: string;
  ariaErrorMessage?: string;
  ariaInvalid?: React.AriaAttributes["aria-invalid"];
  disabled?: boolean;
  required?: boolean;
  placeholder?: string;
  className?: string;
  buttonClassName?: string;
  dropdownClassName?: string;
}) {
  const controlled = value !== undefined;
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [current, setCurrent] = React.useState(defaultValue);
  const enabled = options.filter(option => !option.disabled);
  const initial = enabled.find(option => option.value === defaultValue) ?? enabled[0];
  // Never show an unrelated label or submit a stale value. Controlled callers
  // own their choice; an uncontrolled field falls back to its valid default.
  const selected = controlled
    ? enabled.find(option => option.value === value)
    : enabled.find(option => option.value === current) ?? initial;

  React.useLayoutEffect(() => {
    const input = inputRef.current;
    const form = input?.form;
    if (controlled || !input || !form) return;

    // Keep the native reset (including immediate FormData reads) and React in sync.
    const reset = (event: Event) => {
      input.defaultValue = initial?.value ?? "";
      queueMicrotask(() => {
        if (!event.defaultPrevented) setCurrent(initial?.value);
      });
    };
    form.addEventListener("reset", reset);
    return () => form.removeEventListener("reset", reset);
  }, [controlled, initial?.value]);

  function handleChange(next: string | null) {
    if (next === null || !enabled.some(option => option.value === next)) return;
    if (!controlled) setCurrent(next);
    onValueChange?.(next);
  }

  return (
    <div className={cn("relative min-w-0", className)}>
      <Select.Root<string>
        items={options}
        value={selected?.value ?? null}
        name={selected ? name : undefined}
        inputRef={inputRef}
        disabled={disabled || enabled.length === 0}
        required={required}
        onValueChange={handleChange}
      >
        <Select.Trigger
          type="button"
          id={id}
          aria-label={ariaLabel}
          aria-describedby={ariaDescribedBy}
          aria-errormessage={ariaErrorMessage}
          aria-invalid={ariaInvalid ?? (controlled && value !== "" && !selected && enabled.length > 0 ? true : undefined)}
          className={cn(
            "group flex min-h-10 w-full min-w-0 items-center justify-between gap-2 rounded-xl border border-input bg-card ps-3 text-left text-sm text-card-foreground shadow-sm transition hover:border-ring/40 disabled:cursor-not-allowed disabled:opacity-60 dark:border-input dark:bg-card dark:text-card-foreground",
            buttonClassName,
            "h-auto pe-[14px] focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-coarse:min-h-11"
          )}
        >
          <Select.Value placeholder={placeholder} className="min-w-0 flex-1 py-1 leading-5 [overflow-wrap:anywhere]" />
          <ChevronDownIcon aria-hidden className="size-4 shrink-0 opacity-70 transition-transform group-aria-expanded:rotate-180" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner align="start" sideOffset={4} collisionPadding={8} alignItemWithTrigger={false} className="z-[110]">
            <Select.Popup className={cn(
              "w-[var(--anchor-width)] max-w-[var(--available-width)] min-w-[min(11rem,var(--available-width))] rounded-xl border border-border bg-popover text-popover-foreground shadow-lg",
              dropdownClassName
            )}>
              <Select.List aria-label={ariaLabel} className="grid max-h-[min(16rem,var(--available-height))] gap-1 overflow-y-auto overscroll-contain p-1">
                {options.map(option => (
                  <Select.Item
                    key={option.value}
                    value={option.value}
                    disabled={option.disabled}
                    label={option.label}
                    className="flex min-h-10 min-w-0 cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm text-popover-foreground outline-none pointer-coarse:min-h-11 data-disabled:cursor-not-allowed data-disabled:opacity-60 data-highlighted:bg-accent data-highlighted:text-accent-foreground data-highlighted:outline-solid data-highlighted:outline-2 data-highlighted:-outline-offset-2 data-highlighted:outline-ring aria-selected:bg-primary aria-selected:text-primary-foreground aria-selected:data-highlighted:outline-primary-foreground"
                  >
                    <Select.ItemText className="min-w-0 flex-1 [overflow-wrap:anywhere]">{option.label}</Select.ItemText>
                    <Select.ItemIndicator><CheckIcon aria-hidden className="size-4 shrink-0" /></Select.ItemIndicator>
                  </Select.Item>
                ))}
              </Select.List>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    </div>
  );
}
