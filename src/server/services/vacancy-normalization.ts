import { createHash } from "node:crypto";

import {
  HYBRID_PATTERNS,
  OFFICE_PATTERNS,
  REMOTE_PATTERNS,
} from "@/lib/constants/vacancy";
import { normalizeDate } from "@/lib/dates/normalize-date";
import type {
  ExperienceLevel,
  NormalizedSalary,
  QaType,
  RawVacancy,
  Vacancy,
  WorkFormat,
} from "@/features/vacancies/types";

const SALARY_CURRENCY_SYMBOLS: Record<string, string> = {
  "$": "USD",
  "€": "EUR",
  "£": "GBP",
  "₴": "UAH",
};

function cleanText(input: string | null | undefined) {
  return input?.replace(/\s+/g, " ").trim() ?? "";
}

export function normalizeLocation(input: string | null | undefined) {
  const value = cleanText(input);
  return value ? value : null;
}

export function normalizeWorkFormat(...values: Array<string | null | undefined>) {
  const haystack = values.map((value) => cleanText(value).toLowerCase()).join(" ");

  if (REMOTE_PATTERNS.some((pattern) => haystack.includes(pattern))) {
    return "remote" satisfies WorkFormat;
  }

  if (HYBRID_PATTERNS.some((pattern) => haystack.includes(pattern))) {
    return "hybrid" satisfies WorkFormat;
  }

  if (OFFICE_PATTERNS.some((pattern) => haystack.includes(pattern))) {
    return "office" satisfies WorkFormat;
  }

  return "unknown" satisfies WorkFormat;
}

export function normalizeSalary(raw: RawVacancy): NormalizedSalary {
  const rawText = cleanText(raw.salaryText);
  const numericParts = rawText.match(/\d+(?:[.,]\d+)?/g)?.map((value) =>
    Number(value.replace(",", "."))
  );

  const min = raw.salaryMin ?? numericParts?.[0] ?? null;
  const max = raw.salaryMax ?? numericParts?.[1] ?? min;
  const currency =
    raw.salaryCurrency ??
    Object.entries(SALARY_CURRENCY_SYMBOLS).find(([symbol]) =>
      rawText.includes(symbol)
    )?.[1] ??
    null;

  return {
    raw: rawText || null,
    min,
    max,
    currency,
  };
}

export function buildVacancyContentHash(raw: RawVacancy) {
  const normalizedPayload = [
    raw.source,
    cleanText(raw.title).toLowerCase(),
    cleanText(raw.companyName).toLowerCase(),
    cleanText(raw.description).toLowerCase(),
    cleanText(raw.vacancyUrl).toLowerCase(),
  ].join("|");

  return createHash("sha256").update(normalizedPayload).digest("hex");
}

export function inferQaType(...values: Array<string | null | undefined>) {
  const haystack = values.map((value) => cleanText(value).toLowerCase()).join(" ");

  const hasManual = /manual/.test(haystack);
  const hasAutomation = /(automation|automated|selenium|cypress|playwright)/.test(
    haystack
  );

  if (hasManual && hasAutomation) {
    return "mixed" satisfies QaType;
  }

  if (hasAutomation) {
    return "automation" satisfies QaType;
  }

  if (hasManual || haystack.includes("qa")) {
    return "manual" satisfies QaType;
  }

  return "unknown" satisfies QaType;
}

export function inferExperienceLevel(
  ...values: Array<string | null | undefined>
) {
  const haystack = values.map((value) => cleanText(value).toLowerCase()).join(" ");

  if (/(trainee|intern)/.test(haystack)) {
    return "trainee" satisfies ExperienceLevel;
  }

  if (/junior/.test(haystack)) {
    return "junior" satisfies ExperienceLevel;
  }

  if (/middle|mid-level|mid level/.test(haystack)) {
    return "middle" satisfies ExperienceLevel;
  }

  if (/senior/.test(haystack)) {
    return "senior" satisfies ExperienceLevel;
  }

  if (/(lead|principal)/.test(haystack)) {
    return "lead" satisfies ExperienceLevel;
  }

  return "unknown" satisfies ExperienceLevel;
}

export function normalizeVacancy(raw: RawVacancy): Vacancy {
  const title = cleanText(raw.title) || "Untitled vacancy";
  const companyName = cleanText(raw.companyName) || "Unknown company";
  const description = cleanText(raw.description);
  const vacancyUrl = cleanText(raw.vacancyUrl);

  return {
    source: raw.source,
    externalId:
      cleanText(raw.externalId) ||
      buildVacancyContentHash({
        ...raw,
        title,
        companyName,
      }).slice(0, 16),
    title,
    companyName,
    description,
    vacancyUrl,
    originalSourceUrl: cleanText(raw.originalSourceUrl) || null,
    locationRaw: cleanText(raw.location) || null,
    locationNormalized: normalizeLocation(raw.location),
    salary: normalizeSalary(raw),
    employmentType: cleanText(raw.employmentType) || null,
    qaType: inferQaType(title, description),
    experienceLevel: inferExperienceLevel(title, description),
    workFormat: normalizeWorkFormat(raw.location, title, description),
    technologies: raw.technologies?.map((item) => cleanText(item)).filter(Boolean) ?? [],
    relevanceScore: 0,
    isRelevant: true,
    contentHash: buildVacancyContentHash({
      ...raw,
      title,
      companyName,
      description,
      vacancyUrl,
    }),
    publishedAt: normalizeDate(raw.publishedAt),
    payload: raw.payload ?? null,
  };
}
