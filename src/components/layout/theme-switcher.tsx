"use client";

import { Popover } from "@base-ui/react/popover";
import { SunMoonIcon } from "lucide-react";
import { useId } from "react";

import { useLanguage } from "@/components/providers/language-provider";
import { setWorkspaceTheme, useWorkspaceTheme } from "@/components/providers/workspace-theme";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";

export function ThemeSwitcher() {
  const { language } = useLanguage();
  const theme = useWorkspaceTheme();
  const id = useId();
  const uk = language === "uk";
  const label = uk ? "Тема оформлення" : "Appearance";

  return (
    <Popover.Root>
      <Popover.Trigger
        aria-label={label}
        render={<Button variant="ghost" className="w-full min-w-0 justify-start gap-2 px-2.5 text-sidebar-foreground group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0" />}
      >
        <SunMoonIcon aria-hidden="true" />
        <span data-native-i18n className="truncate group-data-[collapsible=icon]:sr-only">{label}</span>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="top" align="start" sideOffset={8} collisionPadding={12} className="z-[100]">
          <Popover.Popup className="grid w-52 max-w-[var(--available-width)] gap-2 rounded-xl border bg-popover p-3 text-popover-foreground shadow-lg" data-native-i18n>
            <Popover.Title className="text-sm font-semibold">
              <label htmlFor={id}>{label}</label>
            </Popover.Title>
            <NativeSelect id={id} value={theme} onChange={(event) => setWorkspaceTheme(event.target.value)}>
              <option value="system">{uk ? "Система" : "System"}</option>
              <option value="light">{uk ? "Світла" : "Light"}</option>
              <option value="dark">{uk ? "Темна" : "Dark"}</option>
            </NativeSelect>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
