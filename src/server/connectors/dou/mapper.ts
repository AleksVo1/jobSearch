import type { RawVacancy } from "@/features/vacancies/types";
import { normalizeVacancy } from "@/server/services/vacancy-normalization";

export interface DouVacancyPayload {
  guid?: string;
  title?: string;
  description?: string;
  company?: string;
  link?: string;
  pubDate?: string;
  location?: string;
}

export function mapDouVacancy(payload: DouVacancyPayload) {
  const rawVacancy: RawVacancy<DouVacancyPayload> = {
    source: "dou",
    externalId: payload.guid ?? payload.link,
    title: payload.title,
    companyName: payload.company,
    description: payload.description,
    vacancyUrl: payload.link,
    location: payload.location,
    publishedAt: payload.pubDate,
    payload,
  };

  return normalizeVacancy(rawVacancy);
}
