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

function detectWorkFormatInText(text: string): WorkFormat {
  if (!text.trim()) return "unknown";
  const cleaned = text
    .replace(/\b(?:no|not|non)[-\s]+remote\b/gi, " ")
    .replace(/\bremote\s+(?:debugging|access|desktop|server|teams?|colleagues?)\b/gi, " ")
    .replace(/(?<!\p{L})(?:не(?: передбачен\p{L}*)?|без|немає) (?:віддален|дистанційн)\p{L}*/gu, " ")
    .replace(/(?:віддален|дистанційн)\p{L}* (?:робот\p{L}* |формат )?(?:не передбачен\p{L}*|немає|неможлив\p{L}*)/gu, " ")
    .replace(/(?:віддален|дистанційн)\p{L}* (?:діагностик|налагодж|доступ|керуван|підключен)\p{L}*/gu, " ");

  if (HYBRID_PATTERNS.some((pattern) => cleaned.includes(pattern))) {
    return "hybrid";
  }

  // A substring match also treats "віддаленого налагодження" as "віддалено".
  const hasRemote = countWordBoundaryMatches(cleaned, REMOTE_PATTERNS) > 0;
  const hasOffice = OFFICE_PATTERNS.some((pattern) => cleaned.includes(pattern));

  if (hasRemote && hasOffice) return "hybrid";
  if (hasRemote) return "remote";
  if (hasOffice) return "office";
  return "unknown";
}

function requiresOfficeVisits(description: string) {
  return description.split(/[.!?;]/u).some((clause) => {
    if (!/\boffice\b|офіс/u.test(clause)) return false;
    if (/\b(?:no|not|optional)\b|не ?обов[’ʼ']язков|за бажанням/u.test(clause)) return false;
    return /\bmandatory (?:visits? to (?:the )?)?office\b|\boffice (?:visits?|attendance|presence) (?:is |are )?(?:required|mandatory)\b/u.test(clause)
      || /\b(?:in (?:the )?)?office (?:once|twice|[1-7] days?) (?:a|per) week\b/u.test(clause)
      || /офісі? (?:двічі|раз|[1-7] (?:день|дні|днів)) на тиждень/u.test(clause)
      || /обов[’ʼ']язков\p{L}* (?:візит\p{L}* до офісу|присутність [ву] офісі|відвідуван\p{L}* офісу)/u.test(clause);
  });
}

export function normalizeWorkFormat(...values: Array<string | null | undefined>) {
  const [location, title, ...rest] = values;
  const primary = detectWorkFormatInText(buildHaystack(location, title));
  if (primary !== "unknown" && primary !== "remote") return primary;

  const description = buildHaystack(...rest);
  if (primary === "remote") return requiresOfficeVisits(description) ? "hybrid" : "remote";
  return detectWorkFormatInText(description);
}

const SALARY_CURRENCY_CODES: Array<[RegExp, string]> = [
  [/\bUSD\b/i, "USD"],
  [/\bEUR\b/i, "EUR"],
  [/\bGBP\b/i, "GBP"],
  [/\b(?:UAH|грн)\b/i, "UAH"],
  [/\bPLN\b/i, "PLN"],
];

export function normalizeSalary(raw: RawVacancy): NormalizedSalary {
  const rawText = cleanText(raw.salaryText);
  let parsedMin: number | null = null;
  let parsedMax: number | null = null;
  let parsedCurrency: string | null = null;

  if (rawText.startsWith("{") && rawText.endsWith("}")) {
    try {
      const json = JSON.parse(rawText) as {
        currency?: string;
        value?: { minValue?: number; maxValue?: number; value?: number } | number;
      };
      if (typeof json.currency === "string" && json.currency.trim()) {
        parsedCurrency = json.currency.trim().toUpperCase();
      }
      if (typeof json.value === "number" && Number.isFinite(json.value)) {
        parsedMin = json.value;
        parsedMax = json.value;
      } else if (json.value && typeof json.value === "object") {
        if (typeof json.value.minValue === "number") parsedMin = json.value.minValue;
        if (typeof json.value.maxValue === "number") parsedMax = json.value.maxValue;
        if (parsedMin === null && typeof json.value.value === "number") parsedMin = json.value.value;
        if (parsedMax === null) parsedMax = parsedMin;
      }
    } catch {
      // Fall through to plain text parsing.
    }
  }

  const numericParts =
    parsedMin === null
      ? rawText
          .match(/\d+(?:[.,]\d+)?/g)
          ?.map((value) => Number(value.replace(",", ".")))
          .filter((value) => Number.isFinite(value) && value > 0)
      : undefined;

  const min = raw.salaryMin ?? parsedMin ?? numericParts?.[0] ?? null;
  const max = raw.salaryMax ?? parsedMax ?? numericParts?.[1] ?? min;
  const currency =
    raw.salaryCurrency ??
    parsedCurrency ??
    Object.entries(SALARY_CURRENCY_SYMBOLS).find(([symbol]) =>
      rawText.includes(symbol)
    )?.[1] ??
    SALARY_CURRENCY_CODES.find(([pattern]) => pattern.test(rawText))?.[1] ??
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

// Match the position, not e.g. a recruiter describing a role they hire for.
function hasUkrainianQaRole(title: string | null | undefined, text: string) {
  const role = /^(?:(?:junior|middle|senior|lead) )?(?:тестувальник (?:пз|програмного забезпечення)|інженер з тестування(?: пз)?)(?=$| *[(,/–—-])/iu;
  const normalizedTitle = cleanText(title);
  if (!role.test(normalizedTitle)) return false;
  const hasSoftwareEvidence = /тестування (?:api|веб|мобільн)|\b(?:postman|selenium|playwright|cypress|appium)\b/u.test(text);
  const namesSoftware = /пз|програмного забезпечення/iu.test(normalizedTitle);
  return hasSoftwareEvidence || (namesSoftware && /(?:ручне|регресійне|функціональне) тестування|тест[- ]кейси/u.test(text));
}

// Sparse provider summaries can contain the role name alone. Match a complete
// title, never a string inside a longer occupation or a description.
function explicitQaRole(title: string | null | undefined) {
  const role = cleanText(title).toLowerCase()
    .replace(/[-‐‑–—|/(),:]+/gu, " ").replace(/\s+/gu, " ").trim()
    .replace(/^(?:jr\.?|junior|middle|mid(?: level)?|sr\.?|senior|staff|principal) /u, "");
  if (/^(?:lead )?(?:sdet|software (?:(?:development )?engineer|developer) in test)(?: (?:java|python|typescript|javascript|c#|\.net))?$/u.test(role)) {
    return "automation";
  }
  if (/^(?:lead )?(?:mobile qa|qa mobile)(?: (?:ios|android)){0,2}$/u.test(role)
    || /^(?:(?:qa|quality assurance) (?:(?:team|tech) )?lead|(?:(?:team|tech) )?lead qa|head of qa)$/u.test(role)) {
    return "qa";
  }
  return null;
}

// Only guard new promotions. Do not replace the existing feed policy or use
// company names as positive evidence. "Drone" or "security" alone isn't a domain.
function blocksQaPromotion(...values: Array<string | null | undefined>) {
  const text = buildHaystack(...values).replace(/[-‐‑–—]/gu, " ");
  return /\b(?:mil ?tech|military|defen[cs]e(?: ?tech)?|gmp|haccp|pharma(?:ceutical)?|food (?:production|processing|safety)|manufacturing|factory (?:line|inspection)|(?:call|contact) cent(?:er|re))\b/u.test(text)
    || /(?<!\p{L})(?:міл ?тех|військов\p{L}*|оборонн\p{L}*|фарм(?:ацевтичн\p{L}*)?|харчов\p{L}*|кол центр)(?!\p{L})/u.test(text);
}

export function inferQaType(...values: Array<string | null | undefined>) {
  const haystack = buildHaystack(...values);
  const localizedRole = hasUkrainianQaRole(values[0], haystack);
  const role = explicitQaRole(values[0]);
  const hasManual = countPatternMatches(haystack, QA_MANUAL_PATTERNS) > 0
    || (localizedRole && haystack.includes("ручне тестування"));
  const hasAutomation = role === "automation" || countPatternMatches(haystack, QA_AUTOMATION_PATTERNS) > 0;

  if (hasManual && hasAutomation) {
    return "mixed" satisfies QaType;
  }

  if (hasAutomation) {
    return "automation" satisfies QaType;
  }

  if (
    hasManual ||
    role === "qa" ||
    localizedRole ||
    countPatternMatches(haystack, QA_PRIMARY_PATTERNS) > 0 ||
    haystack.includes(" qa ")
  ) {
    return "manual" satisfies QaType;
  }

  return "unknown" satisfies QaType;
}

function matchExperienceLevel(text: string): ExperienceLevel | null {
  if (!text.trim()) return null;

  if (/\b(?:lead|tech\s*lead|team\s*lead|principal|staff|head\s+of)\b/i.test(text)) {
    return "lead";
  }
  if (/\bsenior\b|\bsr\.?\s+qa\b/i.test(text)) {
    return "senior";
  }
  if (/\b(?:middle|mid[-\s]?level)\b/i.test(text)) {
    return "middle";
  }
  if (/\bjunior\b|\bjr\.?\s+qa\b/i.test(text)) {
    return "junior";
  }
  if (/\b(?:trainee|intern|internship)\b/i.test(text)) {
    return "trainee";
  }
  return null;
}

export function inferExperienceLevel(
  ...values: Array<string | null | undefined>
) {
  const [title, ...rest] = values;
  const fromTitle = matchExperienceLevel(cleanText(title));
  if (fromTitle) return fromTitle;

  const descriptionText = buildHaystack(...rest)
    .replace(/\b(?:mentor(?:ing)?|coach(?:ing)?|guid(?:e|ing)|manage(?:ment)?)\s+(?:junior|trainee|intern|middle)\b/gi, " ");
  return matchExperienceLevel(descriptionText) ?? "unknown";
}

function countWordBoundaryMatches(text: string, patterns: readonly string[]) {
  return patterns.reduce((count, pattern) => {
    const escaped = pattern.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (!escaped) return count;
    const regex = new RegExp(`(?<![a-zа-яіїєґ0-9])${escaped}(?![a-zа-яіїєґ0-9])`, "iu");
    return count + (regex.test(text) ? 1 : 0);
  }, 0);
}

const QA_THRESHOLD = 35;

export function calculateQaRelevance(...values: Array<string | null | undefined>) {
  return scoreQaRole(values);
}

function scoreQaRole(values: Array<string | null | undefined>, companyName?: string) {
  const [title, ...rest] = values;
  const titleText = cleanText(title).toLowerCase();
  const haystack = buildHaystack(title, ...rest);
  const localizedRole = hasUkrainianQaRole(title, haystack);
  const primaryMatches = countPatternMatches(haystack, QA_PRIMARY_PATTERNS) + Number(localizedRole);
  const automationMatches = countPatternMatches(haystack, QA_AUTOMATION_PATTERNS);
  const manualMatches = countPatternMatches(haystack, QA_MANUAL_PATTERNS)
    + Number(localizedRole && (!automationMatches || haystack.includes("ручне тестування")));
  const engineeringMatches = countPatternMatches(haystack, QA_ENGINEERING_PATTERNS);
  const negativeMatches = countWordBoundaryMatches(titleText, QA_NEGATIVE_PATTERNS);

  let score = 0;
  score += primaryMatches * 30;
  score += automationMatches * 10;
  score += manualMatches * 8;
  score += engineeringMatches * 4;
  score -= negativeMatches * 20;

  const boundedScore = Math.max(0, Math.min(100, score));
  const hasQaSignal =
    primaryMatches > 0 || automationMatches > 0 || manualMatches > 0;
  const hasEngineeringSignal = engineeringMatches > 0 || localizedRole;
  const isRelevant =
    boundedScore >= QA_THRESHOLD && hasQaSignal && (hasEngineeringSignal || primaryMatches >= 2);

  // Preserve existing rankings. A precise title is worth the minimum qualifying
  // score, not an extra bonus on every vacancy that already matched.
  if (!isRelevant && explicitQaRole(title) && !blocksQaPromotion(haystack, companyName)) {
    return { score: Math.max(QA_THRESHOLD, boundedScore), isRelevant: true };
  }

  return {
    score: boundedScore,
    isRelevant,
  };
}

type RoleEvidence = Pick<Vacancy, "title" | "description" | "technologies" | "companyName">;

export function hasNewQaEvidence(before: RoleEvidence, after: RoleEvidence) {
  // Re-score both snapshots under today's rules. A classifier change, price,
  // location or refreshed timestamp alone must not replay the old catalogue.
  const matches = (job: RoleEvidence) =>
    calculateQaRelevance(job.title, job.description, ...job.technologies).isRelevant;
  // A developer or recruiter can mention a whole QA stack in the description.
  // Only announce an update when the position itself names testing work.
  const titleSignal = /\b(?:qa|aqa|sdet|quality assurance|test(?:ing)? (?:engineer|analyst|automation)|tester|software testing|engineer in test)\b|тестувальни[кц]|тестування/iu;
  if (!titleSignal.test(after.title) && !explicitQaRole(after.title)) return false;
  if (blocksQaPromotion(after.title, after.description, after.companyName, ...after.technologies)) return false;
  if (/\b(?:recruiter|talent acquisition|hr manager|sales manager|project manager|product manager)\b|рекрутер/iu.test(after.title)) return false;
  return !matches(before) && matches(after);
}

export function normalizeVacancy(raw: RawVacancy): Vacancy {
  const title = cleanText(raw.title) || "Untitled vacancy";
  const companyName = cleanText(raw.companyName) || "Unknown company";
  const description = raw.description?.trim() ?? "";
  const vacancyUrl = cleanText(raw.vacancyUrl);
  const qaType = inferQaType(title, description);
  const experienceLevel = inferExperienceLevel(title, description);
  const workFormat = normalizeWorkFormat(raw.location, title, description);
  const relevance = scoreQaRole([
    title,
    description,
    raw.location,
    raw.employmentType,
    raw.salaryText,
    ...(raw.technologies ?? []),
  ], companyName);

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
