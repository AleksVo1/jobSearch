import type { RawVacancy } from "@/features/vacancies/types";
import { normalizeVacancy } from "@/server/services/vacancy-normalization";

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
}

export function mapDjinniVacancy(payload: DjinniVacancyPayload) {
  const rawVacancy: RawVacancy<DjinniVacancyPayload> = {
    source: "djinni",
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

  return normalizeVacancy(rawVacancy);
}
