"use client";

import { useEffect, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import {
  isWorkspaceDark,
  parseWorkspaceTheme,
  WORKSPACE_THEME_KEY,
  type WorkspaceTheme,
} from "@/lib/workspace-theme";

const THEME_CHANGE = "job-search-theme-change";
const SYSTEM_QUERY = "(prefers-color-scheme: dark)";
let sessionTheme: WorkspaceTheme = "system";

function readPreference() {
  try {
    return parseWorkspaceTheme(window.localStorage.getItem(WORKSPACE_THEME_KEY));
  } catch {
    return sessionTheme;
  }
}

function subscribe(onChange: () => void) {
  function onStorage(event: StorageEvent) {
    if (event.key === WORKSPACE_THEME_KEY || event.key === null) onChange();
  }
  window.addEventListener("storage", onStorage);
  window.addEventListener(THEME_CHANGE, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(THEME_CHANGE, onChange);
  };
}

export function useWorkspaceTheme() {
  return useSyncExternalStore(subscribe, readPreference, () => "system" as const);
}

export function setWorkspaceTheme(value: string) {
  const theme = parseWorkspaceTheme(value);
  sessionTheme = theme;
  try { window.localStorage.setItem(WORKSPACE_THEME_KEY, theme); } catch {}
  window.dispatchEvent(new Event(THEME_CHANGE));
}

export function WorkspaceThemeEffect() {
  const pathname = usePathname();
  const theme = useWorkspaceTheme();

  useEffect(() => {
    const system = window.matchMedia(SYSTEM_QUERY);
    const preference = readPreference();
    function update() {
      document.documentElement.classList.toggle("dark", isWorkspaceDark(preference, system.matches, pathname));
    }
    update();
    if (preference === "system") system.addEventListener("change", update);
    return () => system.removeEventListener("change", update);
  }, [pathname, theme]);

  return null;
}
