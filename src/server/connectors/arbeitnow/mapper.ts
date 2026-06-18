import type { RawVacancy } from "@/features/vacancies/types";
import { normalizeVacancy } from "@/server/services/vacancy-normalization";

export interface ArbeitnowVacancyPayload {
  slug?: string;
  title?: string;
  company_name?: string;
  description?: string;
  location?: string;
  remote?: boolean;
  tags?: string[];
  url?: string;
  created_at?: string;
}

export function mapArbeitnowVacancy(payload: ArbeitnowVacancyPayload) {
  const location =
    payload.remote && payload.location
      ? `${payload.location} remote`
      : payload.location;

  const rawVacancy: RawVacancy<ArbeitnowVacancyPayload> = {
    source: "arbeitnow",
    externalId: payload.slug ?? payload.url,
    title: payload.title,
    companyName: payload.company_name,
    description: payload.description,
    vacancyUrl: payload.url,
    location,
    technologies: payload.tags,
    publishedAt: payload.created_at,
    payload,
  };

  return normalizeVacancy(rawVacancy);
}
