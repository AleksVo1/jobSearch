import type { RawVacancy } from "@/features/vacancies/types";
import { normalizeVacancy } from "@/server/services/vacancy-normalization";

export interface GreenhouseVacancyPayload {
  id?: number | string;
  title?: string;
  absolute_url?: string;
  content?: string;
  updated_at?: string;
  location?: {
    name?: string;
  };
  metadata?: Array<{
    name?: string;
    value?: string;
  }>;
  companyName?: string;
}

export function mapGreenhouseVacancy(payload: GreenhouseVacancyPayload) {
  const employmentType = payload.metadata?.find((item) =>
    item.name?.toLowerCase().includes("employment")
  )?.value;

  const rawVacancy: RawVacancy<GreenhouseVacancyPayload> = {
    source: "greenhouse",
    externalId: payload.id ? String(payload.id) : payload.absolute_url,
    title: payload.title,
    companyName: payload.companyName,
    description: payload.content,
    vacancyUrl: payload.absolute_url,
    location: payload.location?.name,
    employmentType,
    publishedAt: payload.updated_at,
    payload,
  };

  return normalizeVacancy(rawVacancy);
}
