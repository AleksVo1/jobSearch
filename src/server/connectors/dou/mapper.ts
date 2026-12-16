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
  category?: string;
}

function parseDouTitleMeta(title: string | undefined) {
  if (!title) {
    return {
      vacancyTitle: title,
      company: undefined,
      location: undefined,
    };
  }

  const ukDelimiter = title.lastIndexOf(" в ");
  const enDelimiter = title.lastIndexOf(" at ");
  const delimiterIndex = Math.max(ukDelimiter, enDelimiter);
  const delimiterLength = delimiterIndex === enDelimiter && enDelimiter > ukDelimiter ? 4 : 3;
  if (delimiterIndex === -1) {
    return {
      vacancyTitle: title,
      company: undefined,
      location: undefined,
    };
  }

  const vacancyTitle = title.slice(0, delimiterIndex).trim();
  const tail = title.slice(delimiterIndex + delimiterLength).trim();
  const [company, ...locationParts] = tail
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);

  return {
    vacancyTitle,
    company,
    location: locationParts.length > 0 ? locationParts.join(", ") : undefined,
  };
}

export function mapDouVacancy(payload: DouVacancyPayload) {
  const parsedTitle = parseDouTitleMeta(payload.title);

  const rawVacancy: RawVacancy<DouVacancyPayload> = {
    source: "dou",
    sourceCategory: payload.category,
    externalId: payload.guid ?? payload.link,
    title: parsedTitle.vacancyTitle ?? payload.title,
    companyName: payload.company ?? parsedTitle.company,
    description: payload.description,
    vacancyUrl: payload.link,
    location: payload.location ?? parsedTitle.location,
    publishedAt: payload.pubDate,
    payload,
  };

  return normalizeVacancy(rawVacancy);
}
