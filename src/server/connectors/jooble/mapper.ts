import type { RawVacancy } from "@/features/vacancies/types";
import { normalizeVacancy } from "@/server/services/vacancy-normalization";

export interface JoobleVacancyPayload {
  id?: string | number;
  title?: string;
  company?: string;
  snippet?: string;
  location?: string;
  salary?: string;
  updated?: string;
  link?: string;
  source?: string;
}

export function mapJoobleVacancy(payload: JoobleVacancyPayload) {
  const rawVacancy: RawVacancy<JoobleVacancyPayload> = {
    source: "jooble",
    externalId: payload.id ? String(payload.id) : payload.link,
    title: payload.title,
    companyName: payload.company,
    description: payload.snippet,
    vacancyUrl: payload.link,
    originalSourceUrl: payload.source,
    location: payload.location,
    salaryText: payload.salary,
    publishedAt: payload.updated,
    payload,
  };

  return normalizeVacancy(rawVacancy);
}
