// Public marketing pages always use the light palette. Match exact paths,
// never a prefix that could include a workspace or a protected preview.
export const publicPagePaths = [
  "/",
  "/about",
  "/guide",
  "/faq",
  "/contact",
  "/terms",
  "/privacy",
] as const;

export function isPublicPage(pathname: string) {
  return publicPagePaths.some(path => path === pathname);
}

export const WORKSPACE_THEME_KEY = "job-search-theme";
export const workspaceThemes = ["system", "light", "dark"] as const;
export type WorkspaceTheme = typeof workspaceThemes[number];

export function parseWorkspaceTheme(value: unknown): WorkspaceTheme {
  return value === "dark" || value === "light" ? value : "system";
}

export function isWorkspaceDark(theme: WorkspaceTheme, prefersDark: boolean, pathname: string) {
  return !isPublicPage(pathname) && (theme === "dark" || (theme === "system" && prefersDark));
}

// Run before paint on a full load. This is fixed code, not user input.
export const workspaceThemeBootstrap = `(() => {
  let preference = null;
  try { preference = localStorage.getItem(${JSON.stringify(WORKSPACE_THEME_KEY)}); } catch {}
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const dark = !${JSON.stringify(publicPagePaths)}.includes(location.pathname) && (
    preference === "dark" || (preference !== "light" && prefersDark)
  );
  document.documentElement.classList.toggle("dark", dark);
})();`;
