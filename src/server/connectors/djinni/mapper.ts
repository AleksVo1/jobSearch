import type { RawVacancy } from "@/features/vacancies/types";
import { normalizeVacancy } from "@/server/services/vacancy-normalization";
import { djinniSourceLink } from "./job-url";

export interface DjinniVacancyPayload {
  id?: string;
  title?: string;
  company?: string;
  description?: string;
  location?: string;
  salary?: string;
  url?: string;
  postedAt?: string;
  technologies?: string[];
  category?: string;
}

export function mapDjinniVacancy(payload: DjinniVacancyPayload) {
  const rawVacancy: RawVacancy<DjinniVacancyPayload> = {
    source: "djinni",
    sourceCategory: payload.category,
    externalId: payload.id ?? payload.url,
    title: payload.title,
    companyName: payload.company,
    description: payload.description,
    vacancyUrl: payload.url,
    location: payload.location,
    salaryText: payload.salary,
    technologies: payload.technologies,
    publishedAt: payload.postedAt,
    payload,
  };

  // Derive the existing external ID and content hash before resolving a relative URL.
  const vacancy = normalizeVacancy(rawVacancy);
  return { ...vacancy, vacancyUrl: djinniSourceLink(vacancy.vacancyUrl)?.href ?? "" };
}
