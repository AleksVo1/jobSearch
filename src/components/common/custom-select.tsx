"use client";

import { Popover } from "@base-ui/react/popover";
import * as React from "react";
import { CheckIcon, ChevronDownIcon } from "lucide-react";

import { cn } from "@/lib/utils";

export interface CustomSelectOption {
  value: string;
  label: string;
}

export function CustomSelect({
  options,
  value,
  defaultValue,
  onValueChange,
  name,
  ariaLabel,
  className,
  buttonClassName,
  dropdownClassName,
}: {
  options: CustomSelectOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  name?: string;
  ariaLabel?: string;
  className?: string;
  buttonClassName?: string;
  dropdownClassName?: string;
}) {
  const isControlled = value !== undefined;
  const fallbackValue = defaultValue ?? options[0]?.value ?? "";
  const [internalValue, setInternalValue] = React.useState(fallbackValue);
  const [open, setOpen] = React.useState(false);
  const selectedValue = isControlled ? value : internalValue;
  const selectedOption = options.find((option) => option.value === selectedValue) ?? options[0];

  const handleSelect = (nextValue: string) => {
    if (!isControlled) {
      setInternalValue(nextValue);
    }
    onValueChange?.(nextValue);
    setOpen(false);
  };

  return (
    <div className={cn("relative min-w-0", className)}>
      {name ? <input type="hidden" name={name} value={selectedValue ?? ""} /> : null}
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger
          type="button"
          aria-haspopup="listbox"
          aria-label={ariaLabel}
          aria-expanded={open}
          className={cn(
            "flex w-full items-center justify-between gap-2 rounded-xl border border-input bg-card ps-3 text-left text-sm text-card-foreground shadow-sm transition hover:border-ring/40",
            buttonClassName,
            "pe-[14px]"
          )}
        >
          <span className="min-w-0 flex-1 break-words py-1 leading-5">{selectedOption?.label ?? ""}</span>
          <ChevronDownIcon
            aria-hidden="true"
            className={cn(
              "size-4 shrink-0 text-current opacity-70 transition-transform",
              open && "rotate-180"
            )}
          />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner align="start" sideOffset={4} collisionPadding={8} className="z-[110]">
            <Popover.Popup initialFocus={false}
              className={cn(
                "max-h-[min(16rem,var(--available-height))] w-[var(--anchor-width)] max-w-[var(--available-width)] overflow-y-auto rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-lg",
                dropdownClassName
              )}
            >
              <div role="listbox" aria-label={ariaLabel} className="grid gap-1">
                {options.map((option) => {
                  const active = option.value === selectedValue;

                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="option"
                      aria-selected={active}
                      onClick={() => handleSelect(option.value)}
                      className={cn(
                        "flex min-w-0 items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm text-popover-foreground transition hover:bg-muted",
                        active && "bg-primary text-primary-foreground hover:bg-primary"
                      )}
                    >
                      <span className="min-w-0 flex-1 break-words pr-1">{option.label}</span>
                      {active ? <CheckIcon className="size-4 shrink-0" /> : null}
                    </button>
                  );
                })}
              </div>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}
