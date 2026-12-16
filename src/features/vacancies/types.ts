export const publicationSorts = ["newest", "oldest"] as const;
export const vacancySorts = [...publicationSorts, "discovered"] as const;
export type VacancySort = (typeof vacancySorts)[number];

export function resolveVacancySort(value: unknown, externalOnly: boolean): VacancySort {
  const allowed = externalOnly ? publicationSorts : vacancySorts;
  return allowed.find(option => option === value) ?? "newest";
}

export const vacancySources = ["dou", "djinni", "robota"] as const;

export const manualVacancySources = ["manual", ...vacancySources, "linkedin"] as const;
export type ManualVacancySource = (typeof manualVacancySources)[number];

export const itDomains = [
  "qa",
  "frontend",
  "backend",
  "fullstack",
  "mobile",
  "devops_security",
  "data_ai",
  "design",
  "product_project",
  "engineering_mgmt",
  "gamedev",
  "embedded_hardware",
  "erp_nocode",
  "support_docs",
  "non_tech_it",
] as const;

export type ItDomain = (typeof itDomains)[number];

export const qaTypes = ["manual", "automation", "mixed", "unknown"] as const;

export const experienceLevels = [
  "trainee",
  "junior",
  "middle",
  "senior",
  "lead",
  "unknown",
] as const;

export const workFormats = ["remote", "hybrid", "office", "unknown"] as const;

// GET parameters can be repeated, stale, or outside the current source mode.
// Only the same single values offered by the picker may reach enum predicates.
export function vacancyFacet<T extends string>(value: unknown, allowed: readonly T[]): T | "all" | undefined {
  return value === "all" ? value : allowed.find(option => option === value);
}

export type VacancySource = (typeof vacancySources)[number];

export function formatVacancySource(source: string) {
  switch (source) {
    case "dou": return "DOU";
    case "djinni": return "Djinni";
    case "robota": return "robota.ua";
    case "linkedin": return "LinkedIn";
    case "manual": return "Manually added";
    default: return "Archived source";
  }
}
export type QaType = (typeof qaTypes)[number];
export type ExperienceLevel = (typeof experienceLevels)[number];
export type WorkFormat = (typeof workFormats)[number];

export interface RawVacancy<TPayload = unknown> {
  source: VacancySource;
  sourceCategory?: string | null;
  externalId?: string | null;
  title?: string | null;
  companyName?: string | null;
  description?: string | null;
  vacancyUrl?: string | null;
  originalSourceUrl?: string | null;
  location?: string | null;
  salaryText?: string | null;
  salaryMin?: number | null;
  salaryMax?: number | null;
  salaryCurrency?: string | null;
  employmentType?: string | null;
  publishedAt?: string | number | Date | null;
  technologies?: string[] | null;
  payload?: TPayload;
}

export interface NormalizedSalary {
  raw: string | null;
  min: number | null;
  max: number | null;
  currency: string | null;
}

export interface Vacancy {
  source: VacancySource;
  externalId: string;
  title: string;
  companyName: string;
  description: string;
  vacancyUrl: string;
  originalSourceUrl: string | null;
  locationRaw: string | null;
  locationNormalized: string | null;
  salary: NormalizedSalary;
  employmentType: string | null;
  itDomain: ItDomain;
  subSpecialization: string | null;
  qaType: QaType;
  experienceLevel: ExperienceLevel;
  workFormat: WorkFormat;
  technologies: string[];
  relevanceScore: number;
  isRelevant: boolean;
  contentHash: string;
  publishedAt: Date | null;
  payload: unknown;
}
