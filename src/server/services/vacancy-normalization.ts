import { createHash } from "node:crypto";

import {
  resolveDomainFromSourceCategory,
  type ItDomain,
} from "@/features/vacancies/domains";
import {
  NON_IT_NOISE_PATTERNS,
  QA_AUTOMATION_PATTERNS,
  QA_ENGINEERING_PATTERNS,
  QA_MANUAL_PATTERNS,
  QA_MANAGEMENT_PATTERNS,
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
  const role = /^(?:(?:junior|middle|senior|lead) )?(?:тестувальник (?:пз|програмного забезпечення)|інженер з (?:(?:автоматизованого|ручного|функціонального) )?тестування(?: пз)?|керівник (?:відділу |команди |напряму )?(?:тестування|якості|qa))(?:$|\s*[(,/–—.-])/iu;
  const normalizedTitle = cleanText(title);
  if (!role.test(normalizedTitle)) return false;
  const hasSoftwareEvidence = /тестування (?:api|веб|мобільн)|\b(?:postman|selenium|playwright|cypress|appium|aqa)\b/u.test(text);
  const namesSoftware = /пз|програмного забезпечення|\b(?:aqa|qa)\b/iu.test(normalizedTitle);
  return hasSoftwareEvidence || (namesSoftware && /(?:ручне|автоматизован\p{L}*|регресійне|функціональне) тестування|тест[- ]кейси/u.test(text));
}

// Sparse provider summaries can contain the role name alone. Match a complete
// title, never a string inside a longer occupation or a description.
function explicitQaRole(title: string | null | undefined): "automation" | "qa" | "qa_management" | null {
  const withoutParens = cleanText(title).toLowerCase().replace(/\([^)]*\)/gu, " ");
  const role = withoutParens
    .replace(/[-‐‑–—|/(),:&]+/gu, " ").replace(/\s+/gu, " ").trim()
    .replace(/^(?:jr\.?|junior|middle|mid(?: level)?|sr\.?|senior|staff|principal|chief) /u, "");
  if (/^(?:lead )?(?:sdet|software (?:(?:development )?engineer|developer) in test)(?: (?:java|python|typescript|javascript|c#|\.net))?$/u.test(role)
    || /^(?:(?:lead|senior|middle|junior) )?(?:aqa|automation qa|qa automation)(?: engineer| specialist)?$/u.test(role)) {
    return "automation";
  }
  if (/^(?:(?:qa|quality assurance|quality|test|testing) (?:(?:practice|team|tech|department|chapter) )?(?:lead|manager|director)|(?:(?:team|tech) )?lead qa|head of (?:qa|quality(?: assurance)?)|director of (?:qa|quality(?: assurance)?)|it quality governance assurance manager)$/u.test(role)) {
    return "qa_management";
  }
  if (/^(?:lead )?(?:mobile qa|qa mobile)(?: (?:ios|android)){0,2}$/u.test(role)
    || /^(?:general |manual )?(?:qa|quality assurance|quality control|qc) (?:engineer|specialist|analyst|tester)(?: (?:embedded|hardware|mobile|web|game|games|pc|device|ai)){0,3}$/u.test(role)
    || /^(?:qa|general qa)(?: on site)?$/u.test(role) && /embedded|hardware/iu.test(cleanText(title))) {
    return "qa";
  }
  return null;
}

function isQaManagementTitle(title: string | null | undefined) {
  const normalized = cleanText(title).toLowerCase();
  if (!normalized) return false;
  if (explicitQaRole(title) === "qa_management") return true;
  if (/\b(?:generator|assistant|recruiter|sales)\b/u.test(normalized)) return false;
  return QA_MANAGEMENT_PATTERNS.some((pattern) => normalized.includes(pattern));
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
  const hasAutomation = role === "automation"
    || /\baqa\b/iu.test(cleanText(values[0]))
    || countPatternMatches(haystack, QA_AUTOMATION_PATTERNS) > 0;

  if (hasManual && hasAutomation) {
    return "mixed" satisfies QaType;
  }

  if (hasAutomation) {
    return "automation" satisfies QaType;
  }

  if (
    hasManual ||
    role === "qa" ||
    role === "qa_management" ||
    localizedRole ||
    countPatternMatches(haystack, QA_PRIMARY_PATTERNS) > 0 ||
    haystack.includes(" qa ")
  ) {
    return "manual" satisfies QaType;
  }

  return "unknown" satisfies QaType;
}

function matchExperienceLevel(text: string, allowManagerTitles = false): ExperienceLevel | null {
  if (!text.trim()) return null;

  if (
    /\b(?:lead|tech\s*lead|team\s*lead|principal|staff|head\s+of|director)\b/i.test(text)
    || (allowManagerTitles && /\b(?:qa|test|testing|quality(?:\s+assurance|\s+governance(?:\s*&\s*assurance)?)?|engineering|delivery)\s+manager\b/i.test(text))
  ) {
    return "lead";
  }
  if (/\bsenior\b|\bsr\.?\s+(?:qa|dev|engineer)\b/i.test(text)) {
    return "senior";
  }
  if (/\b(?:middle|mid[-\s]?level)\b/i.test(text)) {
    return "middle";
  }
  if (/\bjunior\b|\bjr\.?\s+(?:qa|dev|engineer)\b/i.test(text)) {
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
  const fromTitle = matchExperienceLevel(cleanText(title), true);
  if (fromTitle) return fromTitle;

  const descriptionText = buildHaystack(...rest)
    .replace(/\b(?:mentor(?:ing)?|coach(?:ing)?|guid(?:e|ing)|manage(?:ment)?)\s+(?:junior|trainee|intern|middle)\b/gi, " ");
  return matchExperienceLevel(descriptionText, false) ?? "unknown";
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
  const titleSignal = /\b(?:qa|aqa|sdet|quality assurance|quality control|qc (?:engineer|specialist)|test(?:ing)? (?:engineer|manager|lead|analyst|automation)|tester|software testing|engineer in test)\b|тестувальни[кц]|тестування/iu;
  if (!titleSignal.test(after.title) && !explicitQaRole(after.title)) return false;
  if (blocksQaPromotion(after.title, after.description, after.companyName, ...after.technologies)) return false;
  if (/\b(?:recruiter|talent acquisition|hr manager|sales manager|project manager|product manager)\b|рекрутер/iu.test(after.title)) return false;
  return !matches(before) && matches(after);
}

const TITLE_DOMAIN_RULES: Array<{ domain: ItDomain; pattern: RegExp }> = [
  {
    domain: "qa",
    pattern: /(?<![\p{L}\p{N}])(?:qa|aqa|sdet|quality assurance|quality control|qc engineer|qc specialist|test manager|qa manager|qa director|head of qa|test engineer|software tester|software (?:development )?engineer in test)\b|тестувальни[кц]|інженер з (?:автоматизованого |ручного )?тестування/iu,
  },
  {
    domain: "fullstack",
    pattern: /(?<![\p{L}\p{N}])(?:full[-\s]?stack|фулстек\p{L}*)(?![\p{L}\p{N}])/iu,
  },
  {
    domain: "engineering_mgmt",
    pattern: /(?<![\p{L}\p{N}])(?:engineering manager|vp of engineering|head of engineering|cto|chief technology officer|software architect|solution(?:s)? architect|enterprise architect|system architect)(?![\p{L}\p{N}])/iu,
  },
  {
    domain: "devops_security",
    pattern: /(?<![\p{L}\p{N}])(?:devops|devsecops|sre|site reliability|platform engineer|cloud engineer|kubernetes|cybersecurity|information security|infosec|penetration tester|pentester|soc analyst|sysadmin|system administrator|сисадмін|кібербезпек\p{L}*)(?![\p{L}\p{N}])/iu,
  },
  {
    domain: "data_ai",
    pattern: /(?<![\p{L}\p{N}])(?:data scientist|machine learning|ml engineer|ai engineer|llm engineer|nlp engineer|computer vision|data engineer|big data|data analyst|bi analyst|web analyst|database administrator|dba|аналітик даних)(?![\p{L}\p{N}])/iu,
  },
  {
    domain: "gamedev",
    pattern: /(?<![\p{L}\p{N}])(?:unity|unreal engine|game designer|game developer|level designer|3d artist|2d artist)(?![\p{L}\p{N}])/iu,
  },
  {
    domain: "design",
    pattern: /(?<![\p{L}\p{N}])(?:ui\/ux|ux\/ui|product designer|ui designer|ux designer|ux researcher|web designer|graphic designer|motion designer|дизайнер)(?![\p{L}\p{N}])/iu,
  },
  {
    domain: "product_project",
    pattern: /(?<![\p{L}\p{N}])(?:product manager|product owner|project manager|delivery manager|scrum master|agile coach|business analyst|system analyst|бізнес[- ]аналітик|проєктний менеджер|продакт[- ]менеджер)(?![\p{L}\p{N}])/iu,
  },
  {
    domain: "mobile",
    pattern: /(?<![\p{L}\p{N}])(?:ios|android|flutter|react native|kotlin multiplatform|mobile developer|mobile engineer|мобільн[а-яіїєґ]* розробни[а-яіїєґ]*|розробни[а-яіїєґ]* мобільних)(?![\p{L}\p{N}])/iu,
  },
  {
    domain: "frontend",
    pattern: /(?<![\p{L}\p{N}])(?:front[-\s]?end|фронтенд[а-яіїєґ]*|react(?:\.js)? developer|vue(?:\.js)? developer|angular developer|next\.js|markup developer|html\/css)(?![\p{L}\p{N}])/iu,
  },
  {
    domain: "embedded_hardware",
    pattern: /(?<![\p{L}\p{N}])(?:embedded|firmware|fpga|asic|pcb|hardware engineer|rf engineer|avionics|robotics engineer|uav)(?![\p{L}\p{N}])/iu,
  },
  {
    domain: "erp_nocode",
    pattern: /(?<![\p{L}\p{N}])(?:salesforce|sap\b|odoo|ms dynamics|business central|no[-\s]?code|bubble|webflow|blockchain|solidity|web3)(?![\p{L}\p{N}])/iu,
  },
  {
    domain: "support_docs",
    pattern: /(?<![\p{L}\p{N}])(?:technical writer|tech writer|technical support|customer support|support engineer|helpdesk|service desk|технічний письменник|техпідтримк\p{L}*)(?![\p{L}\p{N}])/iu,
  },
  {
    domain: "backend",
    pattern: /(?<![\p{L}\p{N}])(?:back[-\s]?end|бекенд[а-яіїєґ]*|бэкенд[а-яіїєґ]*|node\.?js|python developer|python engineer|java developer|java engineer|\.net|c# developer|golang|go developer|php developer|laravel|symfony|ruby developer|rust developer|scala developer|c\+\+ developer)(?![\p{L}\p{N}])/iu,
  },
  {
    domain: "non_tech_it",
    pattern: /(?<![\p{L}\p{N}])(?:recruiter|talent acquisition|hr manager|hrbp|people partner|seo specialist|ppc|media buyer|affiliate manager|copywriter|content manager|sales manager|account manager|business development|lead generation|рекрутер)(?![\p{L}\p{N}])/iu,
  },
];

function isQaTitleDisqualified(title: string) {
  return /\b(?:generator|assistant|recruiter|talent acquisition|sales|account manager|marketing)\b|рекрутер/iu.test(title);
}

export function classifyItDomain(raw: Pick<RawVacancy, "title" | "description" | "technologies" | "sourceCategory">): ItDomain {
  const title = cleanText(raw.title);
  const hintDomain = resolveDomainFromSourceCategory(raw.sourceCategory);

  for (const rule of TITLE_DOMAIN_RULES) {
    if (rule.domain === "qa" && isQaTitleDisqualified(title)) continue;
    if (rule.pattern.test(title)) {
      if (hintDomain === "qa" && rule.domain !== "qa" && !/\b(?:qa|aqa|sdet|test)\b/iu.test(title)) {
        return rule.domain;
      }
      return rule.domain;
    }
  }

  if (hintDomain) return hintDomain;

  // Description fallback: count evidence per domain instead of first-rule-wins,
  // so a mention of "kubernetes" in a backend ad cannot hijack the domain.
  const fullText = buildHaystack(title, raw.description, ...(raw.technologies ?? []));
  let best: ItDomain | null = null;
  let bestHits = 0;
  for (const rule of TITLE_DOMAIN_RULES) {
    if (rule.domain === "qa" || rule.domain === "non_tech_it") continue;
    const hits = fullText.match(new RegExp(rule.pattern.source, "giu"))?.length ?? 0;
    if (hits > bestHits) {
      best = rule.domain;
      bestHits = hits;
    }
  }
  if (best) return best;

  return "non_tech_it";
}

function mobileStack(text: string) {
  if (/\bflutter\b/u.test(text)) return "flutter";
  if (/\breact[ -]native\b/u.test(text)) return "react_native";
  if (/\b(?:ios|macos|swift|objective-c)\b/u.test(text)) return "ios";
  if (/\b(?:android|kotlin)\b/u.test(text)) return "android";
  return null;
}

export function inferSubSpecialization(
  itDomain: ItDomain,
  qaType: QaType,
  raw: Pick<RawVacancy, "title" | "description" | "technologies" | "sourceCategory">,
): string | null {
  const title = cleanText(raw.title).toLowerCase();
  const text = buildHaystack(raw.title, raw.description, raw.sourceCategory, ...(raw.technologies ?? []));

  if (itDomain === "qa") {
    if (isQaManagementTitle(raw.title)) return "qa_management";
    if (/hardware|embedded/u.test(text)) return "qa_hardware";
    if (qaType === "automation") return "automation_qa";
    if (qaType === "mixed") return "mixed_qa";
    if (qaType === "manual") return "manual_qa";
    return null;
  }

  if (itDomain === "frontend") {
    if (/next\.?js/u.test(text)) return "nextjs";
    if (/react/u.test(text)) return "react";
    if (/vue/u.test(text)) return "vue";
    if (/angular/u.test(text)) return "angular";
    return null;
  }

  if (itDomain === "backend") {
    if (/node\.?js|nest\.?js|express/u.test(text)) return "nodejs";
    if (/python|django|fastapi|flask/u.test(text)) return "python";
    if (/\bjava\b|spring/u.test(text)) return "java";
    if (/\.net|c#|asp\.net/u.test(text)) return "dotnet";
    if (/golang|\bgo\b/u.test(text)) return "golang";
    if (/php|laravel|symfony/u.test(text)) return "php";
    if (/ruby|rails/u.test(text)) return "ruby";
    if (/c\+\+|cpp/u.test(text)) return "cpp";
    if (/scala|rust|elixir|erlang/u.test(text)) return "scala_rust_elixir";
    return null;
  }

  if (itDomain === "mobile") {
    return mobileStack(title) ?? mobileStack(cleanText(raw.sourceCategory).toLowerCase()) ?? mobileStack(text);
  }

  if (itDomain === "devops_security") {
    if (/security|infosec|pentest|soc\b|ciso|кібербезпек/u.test(text)) return "security";
    if (/sysadmin|system administrator|сисадмін/u.test(text)) return "sysadmin";
    return "devops";
  }

  if (itDomain === "data_ai") {
    if (/ai\/ml|machine learning|\bml\b|data scien|llm|nlp/u.test(text)) return "ai_ml";
    if (/data engineer|big data|etl|airflow|spark/u.test(text)) return "data_engineering";
    if (/\bdba\b|database admin/u.test(title)) return "dba";
    return "data_analytics";
  }

  if (itDomain === "product_project") {
    if (/business analyst|системний аналітик|бізнес[- ]аналітик/u.test(title)) return "business_analyst";
    if (/scrum|agile/u.test(title)) return "scrum_master";
    if (/product manager|product owner|продакт/u.test(title)) return "product_manager";
    return "project_manager";
  }

  if (itDomain === "design") return "ui_ux";
  if (itDomain === "engineering_mgmt") return "tech_leadership";
  if (itDomain === "support_docs") {
    return /technical writer|tech writer|documentation/u.test(title) ? "tech_writer" : "support";
  }
  if (itDomain === "non_tech_it") {
    if (/recruit|hr\b|talent|people partner|рекрутер/u.test(title)) return "hr_recruiting";
    if (/marketing|seo|ppc|copywriter|smm|media buyer/u.test(title)) return "marketing_seo";
    if (/sales|account manager|business dev|lead gen|sdr/u.test(title)) return "sales_bd";
  }

  return null;
}

const IT_CONTEXT_PATTERNS = [
  "software", "web", "mobile", "api", "cloud", "sql", "git", "saas", "agile", "scrum",
  "jira", "figma", "react", "typescript", "javascript", "python", "java", ".net", "golang",
  "node", "docker", "kubernetes", "aws", "azure", "gcp", "ci/cd", "it", "іт", "програм",
  "продукт", "розроб", "тестуван", "аналітик", "дизайн", "техніч", "сервіс", "платформ",
] as const;

function calculateItDomainRelevance(
  itDomain: ItDomain,
  raw: RawVacancy,
  qaScore: { score: number; isRelevant: boolean },
): { score: number; isRelevant: boolean } {
  if (itDomain === "qa") {
    return qaScore;
  }

  const title = cleanText(raw.title).toLowerCase();
  const description = cleanText(raw.description).toLowerCase();
  const haystack = buildHaystack(title, description, ...(raw.technologies ?? []));

  // Reject clear non-IT industry noise (e.g. construction / retail PMs on robota.ua)
  const noiseMatches = countPatternMatches(haystack, NON_IT_NOISE_PATTERNS);
  const itContextMatches = countPatternMatches(haystack, IT_CONTEXT_PATTERNS)
    + Number(itDomain === "mobile" && mobileStack(title) !== null);
  if (noiseMatches > 0 && itContextMatches < 2) {
    return { score: 10, isRelevant: false };
  }

  const hasSourceCategory = Boolean(raw.sourceCategory && resolveDomainFromSourceCategory(raw.sourceCategory));

  // Preserve QA-filter guarantees when sparse non-IT titles (Sales, Recruiter, Receptionist)
  // are evaluated without a domain category hint or rich IT context.
  if (!hasSourceCategory && (itDomain === "non_tech_it" || itDomain === "support_docs") && itContextMatches < 2) {
    return { score: Math.min(25, itContextMatches * 10), isRelevant: false };
  }

  let score = 0;
  if (hasSourceCategory && (raw.source === "dou" || raw.source === "djinni")) {
    score += 45;
  }

  const titleMatchesDomain = TITLE_DOMAIN_RULES.some(
    (rule) => rule.domain === itDomain && rule.pattern.test(title),
  );
  if (titleMatchesDomain) {
    score += 40;
  }

  score += Math.min(40, itContextMatches * 8);
  const boundedScore = Math.max(0, Math.min(100, score));

  const minEvidence = hasSourceCategory ? itContextMatches >= 1 || titleMatchesDomain : titleMatchesDomain && itContextMatches >= 1;
  return {
    score: boundedScore,
    isRelevant: boundedScore >= 40 && minEvidence,
  };
}

export function normalizeVacancy(raw: RawVacancy): Vacancy {
  const title = cleanText(raw.title) || "Untitled vacancy";
  const companyName = cleanText(raw.companyName) || "Unknown company";
  const description = raw.description?.trim() ?? "";
  const vacancyUrl = cleanText(raw.vacancyUrl);
  const experienceLevel = inferExperienceLevel(title, description);
  const workFormat = normalizeWorkFormat(raw.location, title, description);
  const qaRelevance = scoreQaRole([
    title,
    description,
    raw.location,
    raw.employmentType,
    raw.salaryText,
    ...(raw.technologies ?? []),
  ], companyName);
  const itDomain = classifyItDomain({
    title,
    description,
    technologies: raw.technologies,
    sourceCategory: raw.sourceCategory,
  });
  const qaType = itDomain === "qa" ? inferQaType(title, description) : "unknown";
  const subSpecialization = inferSubSpecialization(itDomain, qaType, {
    title,
    description,
    technologies: raw.technologies,
    sourceCategory: raw.sourceCategory,
  });
  const relevance = calculateItDomainRelevance(itDomain, raw, qaRelevance);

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
    itDomain,
    subSpecialization,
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
