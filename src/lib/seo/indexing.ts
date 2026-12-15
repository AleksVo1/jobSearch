export const SEARCH_SITE_ORIGIN = "https://job-searches.vercel.app";

export const WORKSPACE_ROUTE_ROOTS = [
  "account",
  "api",
  "applications",
  "auth",
  "dashboard",
  "english-learning",
  "hidden",
  "hr-agent",
  "istqb",
  "notifications",
  "parser-runs",
  "qa-knowledge-base",
  "qa-leads",
  "resume",
  "resume-builder",
  "saved",
  "settings",
  "sources",
  "sql-trainer",
  "vacancies",
] as const;

export function isProductionIndexingEnabled() {
  // Opt in only for Vercel's production environment; never infer it from NODE_ENV.
  return process.env.VERCEL_ENV === "production";
}
