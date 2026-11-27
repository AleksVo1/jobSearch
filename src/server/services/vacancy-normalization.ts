import { createHash } from "node:crypto";

import {
  QA_AUTOMATION_PATTERNS,
  QA_ENGINEERING_PATTERNS,
  QA_MANUAL_PATTERNS,
  QA_NEGATIVE_PATTERNS,
  QA_PRIMARY_PATTERNS,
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

function canonicalizeUrl(input: string | null | undefined) {
  const value = cleanText(input);
  if (!value) {
    return "";
  }

  try {
    const url = new URL(value);
    const removableParams = [
      "utm_source",
      "utm_medium",
      "utm_campaign",
      "utm_term",
      "utm_content",
      "gh_jid",
    ];

    for (const param of removableParams) {
      url.searchParams.delete(param);
    }

    url.hash = "";
    const normalizedPath = url.pathname.replace(/\/+$/, "") || "/";

    return `${url.hostname.toLowerCase()}${normalizedPath}${url.search}`;
  } catch {
    return value.toLowerCase().replace(/[?#].*$/, "").replace(/\/+$/, "");
  }
}

function buildHaystack(...values: Array<string | null | undefined>) {
  return ` ${values.map((value) => cleanText(value).toLowerCase()).join(" ")} `;
}

function countPatternMatches(haystack: string, patterns: readonly string[]) {
  return patterns.reduce(
    (count, pattern) => count + (haystack.includes(pattern.toLowerCase()) ? 1 : 0),
    0
  );
}

export function normalizeLocation(input: string | null | undefined) {
  const value = cleanText(input);
  return value ? value : null;
}

export function normalizeWorkFormat(...values: Array<string | null | undefined>) {
  const haystack = buildHaystack(...values);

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
  const canonicalUrl =
    canonicalizeUrl(raw.originalSourceUrl) || canonicalizeUrl(raw.vacancyUrl);
  const normalizedPayload = [
    cleanText(raw.title).toLowerCase(),
    cleanText(raw.companyName).toLowerCase(),
    cleanText(raw.location).toLowerCase(),
    canonicalUrl,
    cleanText(raw.description).toLowerCase(),
  ].join("|");

  return createHash("sha256").update(normalizedPayload).digest("hex");
}

export function inferQaType(...values: Array<string | null | undefined>) {
  const haystack = buildHaystack(...values);
  const hasManual = countPatternMatches(haystack, QA_MANUAL_PATTERNS) > 0;
  const hasAutomation = countPatternMatches(haystack, QA_AUTOMATION_PATTERNS) > 0;

  if (hasManual && hasAutomation) {
    return "mixed" satisfies QaType;
  }

  if (hasAutomation) {
    return "automation" satisfies QaType;
  }

  if (
    hasManual ||
    countPatternMatches(haystack, QA_PRIMARY_PATTERNS) > 0 ||
    haystack.includes(" qa ")
  ) {
    return "manual" satisfies QaType;
  }

  return "unknown" satisfies QaType;
}

export function inferExperienceLevel(
  ...values: Array<string | null | undefined>
) {
  const haystack = buildHaystack(...values);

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

export function calculateQaRelevance(
  ...values: Array<string | null | undefined>
) {
  const haystack = buildHaystack(...values);
  const primaryMatches = countPatternMatches(haystack, QA_PRIMARY_PATTERNS);
  const automationMatches = countPatternMatches(haystack, QA_AUTOMATION_PATTERNS);
  const manualMatches = countPatternMatches(haystack, QA_MANUAL_PATTERNS);
  const engineeringMatches = countPatternMatches(haystack, QA_ENGINEERING_PATTERNS);
  const negativeMatches = countPatternMatches(haystack, QA_NEGATIVE_PATTERNS);

  let score = 0;
  score += primaryMatches * 30;
  score += automationMatches * 10;
  score += manualMatches * 8;
  score += engineeringMatches * 4;
  score -= negativeMatches * 20;

  const boundedScore = Math.max(0, Math.min(100, score));
  const hasQaSignal =
    primaryMatches > 0 || automationMatches > 0 || manualMatches > 0;
  const hasEngineeringSignal = engineeringMatches > 0;
  const isRelevant =
    boundedScore >= 35 && hasQaSignal && (hasEngineeringSignal || primaryMatches >= 2);

  return {
    score: boundedScore,
    isRelevant,
  };
}

export function normalizeVacancy(raw: RawVacancy): Vacancy {
  const title = cleanText(raw.title) || "Untitled vacancy";
  const companyName = cleanText(raw.companyName) || "Unknown company";
  const description = raw.description?.trim() ?? "";
  const vacancyUrl = cleanText(raw.vacancyUrl);
  const qaType = inferQaType(title, description);
  const experienceLevel = inferExperienceLevel(title, description);
  const workFormat = normalizeWorkFormat(raw.location, title, description);
  const relevance = calculateQaRelevance(
    title,
    description,
    raw.location,
    raw.employmentType,
    raw.salaryText,
    ...(raw.technologies ?? [])
  );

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
    qaType,
    experienceLevel,
    workFormat,
    technologies: raw.technologies?.map((item) => cleanText(item)).filter(Boolean) ?? [],
    relevanceScore: relevance.score,
    isRelevant: relevance.isRelevant,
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
