interface VacancyFeedFilters {
  search?: string;
  itDomain?: string;
  subSpecialization?: string;
  qaType?: string;
  experienceLevel?: string;
  workFormat?: string;
  source?: string;
  onlyRelevant: boolean;
}

export function vacancyFeedEmptyMode(page: number, filters: VacancyFeedFilters) {
  if (page > 1) return "first-page";
  const active = filters.search?.trim() || filters.onlyRelevant ||
    [filters.itDomain, filters.subSpecialization, filters.qaType, filters.experienceLevel, filters.workFormat, filters.source].some(
      (value) => value && value !== "all",
    );
  return active ? "clear-filters" : "source-settings";
}
