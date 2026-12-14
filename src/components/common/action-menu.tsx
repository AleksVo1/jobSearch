"use client";

import { Popover } from "@base-ui/react/popover";
import { MoreHorizontalIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function ActionMenu({ children, keepMounted = false, popupClassName }: {
  children: ReactNode; keepMounted?: boolean; popupClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const { language } = useLanguage();
  const label = language === "uk" ? "Дії" : "Actions";
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger aria-label={label} render={<Button size="icon-sm" variant="outline" />}>
        <MoreHorizontalIcon />
      </Popover.Trigger>
      <Popover.Portal keepMounted={keepMounted}>
        <Popover.Positioner align="end" sideOffset={4} collisionPadding={8} className="z-[90]">
          <Popover.Popup
            aria-label={label}
            className={cn("grid max-h-[var(--available-height)] max-w-[var(--available-width)] min-w-40 gap-1 overflow-y-auto rounded-xl border bg-white p-1.5 text-left shadow-lg", popupClassName)}
            onClick={(event) => {
              if ((event.target as Element).closest("button, a")) setOpen(false);
            }}
          >
            {children}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
