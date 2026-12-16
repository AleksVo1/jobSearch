import crypto from "node:crypto";

import { and, desc, eq } from "drizzle-orm";

import { atsCheckResultSchema } from "@/features/ats/schemas";
import type {
  AtsCheckResult,
  AtsImprovement,
  AtsIssue,
  AtsParsedDataPreview,
} from "@/features/ats/types";
import {
  formatQaKeyword,
  hasQuantifiedEvidence,
  resolveAtsKeywordUniverse,
  startsWithActionVerb,
} from "@/features/ats/qa-keywords";
import {
  analyzeRoleChronology,
  countHyphenatedLineBreaks,
  detectEmploymentTypeInTitles,
  detectTypoAndPunctuationIssues,
  findUnverifiedCoreSkills,
  hasTitlePositioningConflict,
  isProfessionalEmail,
} from "@/features/ats/audit-heuristics";
import { getDb } from "@/lib/db";
import { resolveOwnerKey } from "@/lib/auth/identity";
import { atsChecks, resumes } from "@/lib/db/schema";
import {
  buildAtsAnalysis,
  calculateAnalysisScore,
} from "@/server/services/ats-analysis-engine";
import { getAtsStatus } from "@/server/services/ats-score-service";
import {
  ensureResumeWithExtractedText,
  getActiveResume,
  getResumeById,
} from "@/server/services/resume-service";
import { getErrorChain } from "@/lib/db/errors";

const ATS_CHECK_VERSION = "v12";

const MAJOR_SECTION_LINE_EXPRESSION =
  /^(summary|profile|about|skills|tech stack|tools|work experience|professional experience|experience|employment|education|projects|certifications|languages|contact)\s*:?\s*$/i;

const EXPERIENCE_HEADING_EXPRESSION =
  /^(work experience|professional experience|experience|employment)\s*:?\s*$/i;

const MONTH_YEAR_RANGE_EXPRESSION =
  /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{4}\s*(?:-|–|—|to)\s*(?:present|current|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{4}|\d{4})\b/i;

const MONTH_NUMERIC_RANGE_EXPRESSION =
  /\b\d{1,2}[/. -]\d{4}\s*(?:-|–|—|to)\s*(?:present|current|\d{1,2}[/. -]\d{4}|\d{4})\b/i;

const YEAR_RANGE_EXPRESSION =
  /(?<![\d./-])(?:19|20)\d{2}\s*(?:-|–|—|to)\s*(?:present|current|(?:19|20)\d{2})\b/i;

const BULLET_EXPRESSION = /^(?:[-•●▪◦*]|\d+[.)])\s+/;
const WEAK_PHRASES = [
  "was responsible for", "helped to", "assisted with", "worked on", "participated in", "duties included",
  "відповідав за", "брав участь у", "займався тестуванням", "допомагав у",
] as const;

function isMissingAtsChecksTableError(error: unknown) {
  return getErrorChain(error).some((item) => {
    if (!(item instanceof Error)) {
      return false;
    }

    const errorWithCode = item as Error & { code?: unknown };
    const pgCode =
      typeof errorWithCode.code === "string"
        ? errorWithCode.code
        : null;

    return (
      item.message.includes('relation "ats_checks" does not exist') ||
      item.message.includes("DATABASE_URL is not configured") ||
      pgCode === "42P01"
    );
  });
}

function normalizeText(value: string) {
  return value.toLowerCase();
}

function hasSection(text: string, variants: string[]) {
  return variants.some((variant) =>
    new RegExp(`(^|\\n)\\s*${variant}\\s*[:\\n]`, "i").test(text)
  );
}

function countRegexMatches(text: string, expression: RegExp) {
  return [...text.matchAll(expression)].length;
}

function unique(values: string[]) {
  return Array.from(new Set(values));
}

function isContactLikeLine(line: string) {
  return (
    /@|linkedin\.com|github\.com|https?:\/\/|(?:\+?\d[\d\s().-]{7,}\d)/i.test(line) ||
    /\b(?:remote|hybrid|onsite|on-site)\b/i.test(line) ||
    /\b[A-Z][A-Za-z.' -]+,\s*[A-Z][A-Za-z.' -]+\b/.test(line)
  );
}

function inferSummaryBlock(lines: string[]) {
  const explicitSummaryIndex = lines.findIndex((line) =>
    /^(summary|profile|about)\s*:?\s*$/i.test(line)
  );
  const firstMajorSectionIndex = lines.findIndex((line) =>
    MAJOR_SECTION_LINE_EXPRESSION.test(line)
  );

  if (explicitSummaryIndex >= 0) {
    const endIndex = lines.findIndex(
      (line, index) =>
        index > explicitSummaryIndex && MAJOR_SECTION_LINE_EXPRESSION.test(line)
    );
    const summaryLines = lines
      .slice(explicitSummaryIndex + 1, endIndex >= 0 ? endIndex : lines.length)
      .filter((line) => !/^(?:[-•●▪◦*]|\d+[.)])\s+/.test(line));

    return summaryLines.join(" ").trim();
  }

  const preSectionLines =
    firstMajorSectionIndex > 0
      ? lines.slice(0, firstMajorSectionIndex)
      : lines.slice(0, Math.min(lines.length, 10));
  const candidateLines = preSectionLines
    .slice(2)
    .filter((line) => !isContactLikeLine(line))
    .filter((line) => !/^(?:[-•●▪◦*]|\d+[.)])\s+/.test(line));
  const summaryText = candidateLines.join(" ").trim();
  const summaryWordCount = summaryText.match(/\b[\p{L}\p{N}][\p{L}\p{N}+.#/-]*\b/gu)?.length ?? 0;

  if (summaryText.length >= 120 && summaryWordCount >= 18) {
    return summaryText;
  }

  return "";
}

function getExperienceSectionLines(lines: string[]) {
  const experienceStartIndex = lines.findIndex((line) =>
    EXPERIENCE_HEADING_EXPRESSION.test(line)
  );

  if (experienceStartIndex < 0) {
    return lines;
  }

  const nextSectionIndex = lines.findIndex(
    (line, index) =>
      index > experienceStartIndex && MAJOR_SECTION_LINE_EXPRESSION.test(line)
  );

  return lines.slice(
    experienceStartIndex + 1,
    nextSectionIndex >= 0 ? nextSectionIndex : lines.length
  );
}

function detectExperienceDateFormats(lines: string[]) {
  const monthWord = lines.filter((line) =>
    MONTH_YEAR_RANGE_EXPRESSION.test(line)
  ).length;
  const monthNumeric = lines.filter((line) =>
    MONTH_NUMERIC_RANGE_EXPRESSION.test(line)
  ).length;
  const yearOnly = lines.filter((line) => YEAR_RANGE_EXPRESSION.test(line)).length;

  return {
    monthWord,
    monthNumeric,
    yearOnly,
    mixed:
      Number(monthWord > 0) + Number(monthNumeric > 0) + Number(yearOnly > 0) > 1,
    rangeCount: monthWord + monthNumeric + yearOnly,
  };
}

function createIssue(
  issue: AtsIssue,
  improvement: Omit<AtsImprovement, "issueCode">
) {
  return {
    issue,
    improvement: {
      issueCode: issue.code,
      ...improvement,
    } satisfies AtsImprovement,
  };
}

function buildSummary(status: AtsCheckResult["status"], issuesCount: number) {
  switch (status) {
    case "excellent":
      return "Резюме добре читається ATS-системами і вже має сильну базову структуру.";
    case "good":
      return issuesCount > 0
        ? "Резюме загалом підходить для ATS, але є кілька моментів, які варто допрацювати."
        : "Резюме добре читається ATS-системами та не має критичних проблем.";
    case "medium":
      return "Резюме можна прочитати, але структура й ключові слова ще помітно знижують шанси на хороший ATS match.";
    case "high_risk":
      return "Резюме має високий ризик для ATS: перед відправкою варто виправити базові проблеми з форматом, структурою або змістом.";
  }
}

function mapStoredAtsCheck(row: typeof atsChecks.$inferSelect): AtsCheckResult | null {
  const parsedDataPreview = row.parsedDataPreview as
    | (AtsParsedDataPreview & { analysis?: AtsCheckResult["analysis"] })
    | null;

  if (!parsedDataPreview?.analysis) {
    return null;
  }

  return atsCheckResultSchema.parse({
    id: row.id,
    resumeId: row.resumeId,
    score: row.score,
    status: row.status,
    summary: row.summary,
    goodPoints: row.goodPoints,
    issues: row.issues,
    improvements: row.improvements,
    detectedSkills: row.detectedSkills,
    missingRecommendedSkills: row.missingRecommendedSkills,
    extractedTextPreview: row.extractedTextPreview,
    parsedDataPreview,
    analysis: parsedDataPreview.analysis,
    inputHash: row.inputHash,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  });
}

function buildInputHash(resume: typeof resumes.$inferSelect, extractedText: string) {
  return crypto
    .createHash("sha256")
    .update(
      JSON.stringify({
        atsCheckVersion: ATS_CHECK_VERSION,
        resumeId: resume.id,
        fileName: resume.fileName,
        fileType: resume.fileType,
        fileSizeBytes: resume.fileSizeBytes,
        updatedAt: resume.updatedAt.toISOString(),
        extractedText,
      })
    )
    .digest("hex");
}

function extractTimeline(lines: string[]) {
  const dateRange = new RegExp(
    `(?:${MONTH_YEAR_RANGE_EXPRESSION.source}|${MONTH_NUMERIC_RANGE_EXPRESSION.source}|${YEAR_RANGE_EXPRESSION.source})`,
    "i"
  );

  return lines.flatMap((line, index) => {
    const period = line.match(dateRange)?.[0];
    if (!period) return [];

    const context = lines.slice(Math.max(0, index - 3), index).filter((item) => !BULLET_EXPRESSION.test(item));
    const following = lines.slice(index + 1, index + 8);
    return [{
      title: context.at(-1) ?? null,
      company: context.at(-2) ?? null,
      period,
      durationMonths: null,
      bulletCount: following.filter((item) => BULLET_EXPRESSION.test(item)).length,
    }];
  });
}

function buildBulletInspection(bulletLines: string[], keywordUniverse: readonly string[]) {
  const normalizedCounts = new Map<string, number>();
  const cleaned = bulletLines.map((line) => line.replace(BULLET_EXPRESSION, "").trim());
  for (const line of cleaned) {
    const key = normalizeText(line);
    normalizedCounts.set(key, (normalizedCounts.get(key) ?? 0) + 1);
  }

  return cleaned.map((text, index) => {
    const normalized = normalizeText(text);
    return {
      index: index + 1,
      text,
      wordCount: text.match(/[\p{L}\p{N}][\p{L}\p{N}+.#/-]*/gu)?.length ?? 0,
      hasActionVerb: startsWithActionVerb(text),
      hasMetric: hasQuantifiedEvidence(text),
      contextKeywords: keywordUniverse.filter((keyword) => normalized.includes(keyword)),
      weakPhrases: WEAK_PHRASES.filter((phrase) => normalized.includes(phrase)),
      isDuplicate: (normalizedCounts.get(normalized) ?? 0) > 1,
    };
  });
}

function buildAtsPayload(resume: typeof resumes.$inferSelect, extractedText: string) {
  const text = extractedText.trim();
  const normalized = normalizeText(text);
  const keywordUniverse = resolveAtsKeywordUniverse(text);
  const lines = text.split(/\n+/).map((line) => line.trim()).filter(Boolean);
  const summaryText = inferSummaryBlock(lines);
  const experienceLines = getExperienceSectionLines(lines);

  const emailFound = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(text);
  const phoneFound = /(?:\+?\d[\d\s().-]{7,}\d)/.test(text);
  const linkedinFound = /linkedin\.com\/in\//i.test(text);
  const githubFound = /github\.com\//i.test(text);
  const portfolioFound = /(portfolio|behance|dribbble|notion\.site|personal website)/i.test(text);
  const linksFound = linkedinFound || githubFound || portfolioFound;

  const summaryFound = summaryText.length > 0;
  const skillsFound = hasSection(text, ["skills", "tech stack", "tools"]);
  const experienceFound = hasSection(text, [
    "work experience",
    "experience",
    "employment",
    "professional experience",
  ]);
  const educationFound = hasSection(text, ["education"]);
  const locationFound =
    /\b(?:remote|hybrid|onsite|on-site)\b/i.test(text) ||
    /\b[A-Z][A-Za-z.' -]+,\s*[A-Z][A-Za-z.' -]+\b/.test(text);
  const nameFound = lines
    .slice(0, 5)
    .some(
      (line) =>
        /^[A-Z][A-Za-z.'-]+(?:\s+[A-Z][A-Za-z.'-]+){1,3}$/.test(line) &&
        !/summary|skills|experience|education|contact/i.test(line)
    );
  const targetTitleFound = lines
    .slice(0, 10)
    .some((line) =>
      /\b(engineer|tester|developer|analyst|manager|designer|specialist|consultant|administrator|lead|director)\b/i.test(
        line
      )
    );

  const extractedLength = text.length;
  const words = text.match(/\b[\p{L}\p{N}][\p{L}\p{N}+.#/-]*\b/gu) ?? [];
  const brokenSymbolCount = countRegexMatches(text, /\ufffd|□|■|▪/g);
  const suspiciousSpacing = countRegexMatches(text, /\b\w\s\w\s\w\b/g);
  const repeatedWhitespace = countRegexMatches(text, / {3,}/g);
  const dateFormats = detectExperienceDateFormats(experienceLines);

  const multiColumnRisk =
    lines.filter((line) => /\s{6,}/.test(line)).length >= 4 ||
    countRegexMatches(text, /\b[A-Z][a-z]+\s{5,}[A-Z][a-z]+/g) >= 3;
  const imageOnlyRisk = extractedLength < 200;
  const keywordHits = keywordUniverse.filter((keyword) => normalized.includes(keyword));
  const bulletLines = experienceLines.filter((line) =>
    /^(?:[-•●▪◦*]|\d+[.)])\s+/.test(line)
  );
  const quantifiedBulletCount = bulletLines.filter(hasQuantifiedEvidence).length;
  const actionVerbBulletCount = bulletLines.filter(startsWithActionVerb).length;
  const normalizedBullets = bulletLines.map((line) =>
    line.toLowerCase().replace(/\s+/g, " ").trim()
  );
  const duplicateBulletCount =
    normalizedBullets.length - unique(normalizedBullets).length;
  const firstPersonCount = countRegexMatches(
    text,
    /\b(?:I|me|my|mine|myself)\b/gi
  );
  const buzzwordCount = countRegexMatches(
    normalized,
    /\b(?:hard[- ]working|team player|go[- ]getter|results[- ]driven|detail[- ]oriented|dynamic|passionate|guru|ninja|rockstar)\b/g
  );
  const experienceText = experienceLines.join("\n").toLowerCase();
  const evidencedSkillCount = keywordHits.filter((keyword) =>
    experienceText.includes(keyword)
  ).length;
  const parsedDataPreview: AtsParsedDataPreview = {
    emailFound,
    phoneFound,
    linksFound,
    summaryFound,
    skillsFound,
    experienceFound,
    educationFound,
    profile: {
      name: lines.slice(0, 5).find((line) => /^[A-Z][A-Za-z.'-]+(?:\s+[A-Z][A-Za-z.'-]+){1,3}$/.test(line)) ?? null,
      email: text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] ?? null,
      phone: text.match(/(?:\+?\d[\d\s().-]{7,}\d)/)?.[0] ?? null,
      location: lines.find((line) => /\b(?:remote|hybrid|onsite|on-site)\b/i.test(line) || /\b[A-Z][A-Za-z.' -]+,\s*[A-Z][A-Za-z.' -]+\b/.test(line)) ?? null,
      links: Array.from(text.matchAll(/(?:https?:\/\/)?(?:www\.)?(?:linkedin\.com\/in\/[^\s]+|github\.com\/[^\s]+)/gi)).map((match) => match[0]),
      timeline: extractTimeline(experienceLines),
    },
    bulletInspection: buildBulletInspection(bulletLines, keywordUniverse),
  };

  const detectedEmail = parsedDataPreview.profile?.email ?? null;
  const emailProfessional = isProfessionalEmail(detectedEmail);
  const hyphenatedBreakCount = countHyphenatedLineBreaks(extractedText);
  const timelineRoles = (parsedDataPreview.profile?.timeline ?? []).map((item) => {
    const parts = item.period.split(/\s*(?:-|–|—| to )\s*/i);
    return {
      startDate: parts[0]?.trim() ?? "",
      endDate: parts[1]?.trim() ?? "",
      isCurrent: /present|current/i.test(parts[1] ?? ""),
      title: item.title ?? undefined,
      company: item.company ?? undefined,
    };
  });
  const chronologyAudit = analyzeRoleChronology(timelineRoles);
  const employmentTypeInTitleCount = detectEmploymentTypeInTitles(experienceLines);
  const typoAudit = detectTypoAndPunctuationIssues(text, bulletLines);
  const skillsSectionEnd = lines.findIndex(
    (line, idx) => idx > 0 && EXPERIENCE_HEADING_EXPRESSION.test(line)
  );
  const claimedSkillsText = lines
    .slice(0, skillsSectionEnd > 0 ? skillsSectionEnd : Math.min(lines.length, 30))
    .join(" ");
  const unverifiedCoreSkills = findUnverifiedCoreSkills(
    claimedSkillsText,
    experienceText
  );
  const headlineLine = lines.slice(0, 4).join(" ");
  const titlePositioningConflict = hasTitlePositioningConflict(headlineLine, text);

  const analysis = buildAtsAnalysis({
    source: "uploaded",
    fileFormatSupported: ["pdf", "docx", "txt"].includes(resume.fileType),
    fileSizeOk: resume.fileSizeBytes <= Math.round(2.5 * 1024 * 1024),
    textSelectable: !imageOnlyRisk,
    cleanExtraction:
      brokenSymbolCount === 0 &&
      suspiciousSpacing <= 1 &&
      repeatedWhitespace <= 4,
    singleColumnLikely: !multiColumnRisk,
    nameFound,
    emailFound,
    phoneFound,
    locationFound,
    professionalLinkFound: linksFound,
    summaryFound,
    skillsFound,
    experienceFound,
    educationFound,
    standardHeadings:
      [summaryFound, skillsFound, experienceFound, educationFound].filter(Boolean)
        .length >= 3,
    datesConsistent: !dateFormats.mixed,
    chronologyComplete: experienceFound && dateFormats.rangeCount > 0,
    targetTitleFound,
    summaryLength: Math.min(700, summaryText.length),
    wordCount: words.length,
    bulletCount: bulletLines.length,
    rolesCount: Math.max(
      experienceFound ? 1 : 0,
      countRegexMatches(text, /\b(?:19|20)\d{2}\s*(?:-|–|—|to)\s*(?:present|current|(?:19|20)\d{2})\b/gi)
    ),
    shortBulletCount: bulletLines.filter((line) => line.length < 45).length,
    longBulletCount: bulletLines.filter((line) => line.length > 220).length,
    quantifiedBulletCount,
    actionVerbBulletCount,
    duplicateBulletCount,
    keywordCount: keywordHits.length,
    keywordUniverseSize: keywordUniverse.length,
    evidencedSkillCount,
    firstPersonCount,
    buzzwordCount,
    emailProfessional,
    hyphenatedBreakCount,
    usesDotNumericDates: chronologyAudit.usesDotNumericDates,
    chronologyOrdered: chronologyAudit.isReverseChronological,
    concurrentActiveRolesCount: chronologyAudit.concurrentActiveCount,
    maxConcurrentRolesCount: chronologyAudit.maxConcurrentCount,
    employmentTypeInTitleCount,
    typoOrPunctuationIssueCount: typoAudit.count,
    unverifiedCoreSkillsCount: unverifiedCoreSkills.length,
    unverifiedCoreSkills,
    titlePositioningConflict,
  });
  parsedDataPreview.analysis = analysis;

  const issuesWithFixes = [];

  if (!linksFound) {
    issuesWithFixes.push(
      createIssue(
        {
          code: "missing_profile_links",
          severity: "medium",
          title: "Не знайдено LinkedIn або GitHub",
          description: "У контактному блоці немає професійного профілю або технічного посилання.",
          impact:
            "Рекрутеру та ATS складніше швидко підтвердити профіль кандидата і релевантний стек.",
        },
        {
          title: "Додайте професійні посилання",
          howToFix:
            "Розмістіть LinkedIn або GitHub у верхній частині резюме поруч з email і телефоном.",
          example: "LinkedIn: linkedin.com/in/your-profile\nGitHub: github.com/your-profile",
        }
      )
    );
  }

  if (!skillsFound) {
    issuesWithFixes.push(
      createIssue(
        {
          code: "missing_skills_block",
          severity: "high",
          title: "Слабкий або відсутній блок Skills",
          description: "ATS не бачить окремого блоку з інструментами та видами тестування.",
          impact:
            "Ключові слова для QA можуть не збігтися з вимогами вакансії, навіть якщо досвід реально є.",
        },
        {
          title: "Створіть окремий Skills block",
          howToFix:
            "Винесіть типи тестування, інструменти, бази даних і automation basics в один короткий блок.",
          example:
            "Skills:\n- Testing: Functional, Regression, Smoke, API, Web, Mobile\n- Tools: Postman, Jira, TestRail, DevTools\n- Database: SQL",
        }
      )
    );
  }

  if (!summaryFound) {
    issuesWithFixes.push(
      createIssue(
        {
          code: "missing_summary",
          severity: "medium",
          title: "Не знайдено короткий Summary",
          description: "У резюме немає короткого вступу з позиціонуванням під QA Engineer.",
          impact:
            "ATS і рекрутер не одразу розуміють фокус кандидата, тип ролі та сильні сторони.",
        },
        {
          title: "Додайте короткий QA Summary",
          howToFix:
            "Напишіть 3-4 рядки з фокусом на Manual QA, web/mobile testing, API testing і документацію.",
          example:
            "Manual QA Engineer with hands-on experience in web and mobile testing, test documentation, bug reporting, regression testing and API validation with Postman.",
        }
      )
    );
  }

  if (dateFormats.mixed) {
    issuesWithFixes.push(
      createIssue(
        {
          code: "mixed_date_formats",
          severity: "medium",
          title: "Дати в досвіді мають різний формат",
          description: "У різних частинах резюме дати оформлені не однаково.",
          impact:
            "ATS може гірше визначати тривалість досвіду та послідовність кар’єрного шляху.",
        },
        {
          title: "Уніфікуйте формат дат",
          howToFix:
            "Використовуйте один формат у всьому резюме, бажано `Jan 2022 — Mar 2024` або `Apr 2024 — Present`.",
          example: "Jan 2021 — Mar 2024\nApr 2024 — Present",
        }
      )
    );
  }

  if (keywordHits.length < 6) {
    issuesWithFixes.push(
      createIssue(
        {
          code: "weak_qa_keywords",
          severity: "high",
          title: "Недостатньо QA keywords",
          description: "У резюме знайдено мало явних згадок про QA practice, tools або test artifacts.",
          impact:
            "ATS нижче оцінює релевантність резюме до QA вакансій навіть при реальному досвіді.",
        },
        {
          title: "Додайте релевантні QA keywords",
          howToFix:
            "Підсиліть Summary, Skills та Experience реальними інструментами і видами тестування, які у вас справді були.",
          example:
            "Manual testing, Regression testing, API testing, Postman, SQL, Jira, TestRail, Bug reports, Test cases",
        }
      )
    );
  }

  if (multiColumnRisk) {
    issuesWithFixes.push(
      createIssue(
        {
          code: "multi_column_layout_risk",
          severity: "medium",
          title: "Є ознаки складного layout",
          description: "Текст виглядає так, ніби секції могли бути розташовані у двох колонках або з великими візуальними відступами.",
          impact:
            "ATS може прочитати текст у неправильному порядку або пропустити частину змісту.",
        },
        {
          title: "Спростіть layout резюме",
          howToFix:
            "Перейдіть на одноколонкову структуру без складних таблиць, текстових блоків збоку та графічних елементів.",
          example: "Contact\nSummary\nSkills\nWork Experience\nEducation",
        }
      )
    );
  }

  if (brokenSymbolCount > 0 || suspiciousSpacing > 1 || repeatedWhitespace > 4) {
    issuesWithFixes.push(
      createIssue(
        {
          code: "parseability_noise",
          severity: "high",
          title: "Текст витягнуто неідеально",
          description: "У тексті є зламані символи, неприродні пробіли або ознаки проблемного парсингу.",
          impact:
            "ATS може втратити частину ключових слів або некоректно інтерпретувати зміст резюме.",
        },
        {
          title: "Перезбережіть файл у простішому форматі",
          howToFix:
            "Спробуйте експортувати резюме ще раз у текстовий PDF або DOCX без складної візуальної верстки.",
          example: "Використайте стандартний одноколонковий шаблон без іконок і декоративних колонок.",
        }
      )
    );
  }

  if (
    chronologyAudit.concurrentActiveCount >= 2 ||
    chronologyAudit.maxConcurrentCount >= 3
  ) {
    issuesWithFixes.push(
      createIssue(
        {
          code: "concurrent_roles_overlap",
          severity:
            chronologyAudit.concurrentActiveCount >= 3 ||
            chronologyAudit.maxConcurrentCount >= 4
              ? "critical"
              : "high",
          title: "Кілька паралельних робіт одночасно (ризик overemployment)",
          description: `Виявлено ${chronologyAudit.concurrentActiveCount} активні поточні ролі та до ${chronologyAudit.maxConcurrentCount} одночасних перетинів.`,
          impact: "Рекрутери часто відсіюють резюме з кількома активними фултайм/контракт ролями через ризик конфлікту інтересів.",
        },
        {
          title: "Розділіть основну роботу та фріланс",
          howToFix: "Залиште в Work Experience одну активну роль Present, а фріланс і crowdtesting винесіть в окремий блок.",
          example: null,
        }
      )
    );
  }

  if (!chronologyAudit.isReverseChronological) {
    issuesWithFixes.push(
      createIssue(
        {
          code: "chronology_out_of_order",
          severity: "high",
          title: "Порушено зворотний хронологічний порядок ролей",
          description: "Деякі позиції у Work Experience розташовані не за спаданням дати завершення.",
          impact: "Погіршує читання кар'єрного шляху в ATS і на скринінгу.",
        },
        {
          title: "Відсортуйте ролі від новіших до старіших",
          howToFix: "Розташуйте досвід у суворому зворотному хронологічному порядку.",
          example: null,
        }
      )
    );
  }

  if (!emailProfessional) {
    issuesWithFixes.push(
      createIssue(
        {
          code: "unprofessional_email",
          severity: "high",
          title: "Непрофесійна email-адреса",
          description: "Email містить неформальний фрагмент, що може знизити довіру або потрапити під спам-фільтри.",
          impact: "Негативне перше враження на етапі скринінгу.",
        },
        {
          title: "Замініть email на нейтральний",
          howToFix: "Використайте формат firstname.lastname@gmail.com.",
          example: "oleksandr.volkhin@gmail.com",
        }
      )
    );
  }

  if (unverifiedCoreSkills.length >= 2) {
    issuesWithFixes.push(
      createIssue(
        {
          code: "unverified_core_skills",
          severity: "high",
          title: "Ключові інструменти в Skills не підтверджені в досвіді",
          description: `Інструменти (${unverifiedCoreSkills.slice(0, 5).join(", ")}) вказані в Summary/Skills, але відсутні в Work Experience.`,
          impact: "Сприймається ATS і техрекрутерами як keyword stuffing без реального підтвердження.",
        },
        {
          title: "Додайте контекст у досвід або приберіть непідтверджені інструменти",
          howToFix: "Опишіть реальне використання цих технологій у булітах або видаліть їх із Skills.",
          example: null,
        }
      )
    );
  }

  if (hyphenatedBreakCount > 0) {
    issuesWithFixes.push(
      createIssue(
        {
          code: "hyphenated_word_breaks",
          severity: "medium",
          title: "Жорсткі переноси слів із дефісами в PDF",
          description: `Знайдено ${hyphenatedBreakCount} перенос(ів) слів через дефіс, що розривають ключові слова при парсингу.`,
          impact: "ATS може не проіндексувати розірвані слова.",
        },
        {
          title: "Вимкніть автоматичні переноси при експорті PDF",
          howToFix: "Експортуйте PDF без hyphenation (у Resume Builder це вже виправлено).",
          example: null,
        }
      )
    );
  }

  if (typoAudit.count > 0) {
    issuesWithFixes.push(
      createIssue(
        {
          code: "typos_and_punctuation",
          severity: "high",
          title: "Описки або непослідовна пунктуація",
          description: typoAudit.samples.join("; ") + ".",
          impact: "Для QA-резюме описки знижують довіру до уважності кандидата.",
        },
        {
          title: "Виправте описки та пунктуацію",
          howToFix: "Приберіть подвійні коми, виправте регістр iOS та уніфікуйте крапки в кінці булітів.",
          example: null,
        }
      )
    );
  }

  if (imageOnlyRisk) {
    issuesWithFixes.push(
      createIssue(
        {
          code: "image_only_pdf_risk",
          severity: "critical",
          title: "Файл схожий на скан або image-only документ",
          description: "З файлу витягнуто занадто мало тексту для повноцінного ATS аналізу.",
          impact:
            "ATS може взагалі не прочитати резюме або пропустити більшість секцій і ключових слів.",
        },
        {
          title: "Завантажте текстовий PDF, DOCX або TXT",
          howToFix:
            "Експортуйте резюме з редактора документів, а не з картинки або скану.",
          example: "Збережіть файл з Google Docs, Word або Notion у PDF/DOCX.",
        }
      )
    );
  }

  const fileScore = resume.fileSizeBytes <= Math.round(2.5 * 1024 * 1024) ? 100 : 0;
  const analysisIssuesCount = analysis.checks.filter((check) => check.status !== "pass").length;
  const score = calculateAnalysisScore(analysis);
  const status = getAtsStatus(score);
  const summary = buildSummary(status, analysisIssuesCount);

  const goodPoints = unique(
    [
      fileScore === 100 ? "Файл у підтримуваному форматі та в межах рекомендованого розміру." : null,
      extractedLength > 300 ? "Файл успішно прочитано і текст доступний для ATS-аналізу." : null,
      emailFound ? "Email знайдено." : null,
      phoneFound ? "Телефон знайдено." : null,
      experienceFound ? "Секцію Work Experience знайдено." : null,
      educationFound ? "Секцію Education знайдено." : null,
      summaryFound ? "Є короткий Summary блок." : null,
      keywordHits.includes("manual testing") ? "Є згадки про Manual testing." : null,
      keywordHits.includes("api testing") ? "Є досвід API testing." : null,
      keywordHits.includes("postman") ? "Є згадка про Postman." : null,
    ].filter((item): item is string => Boolean(item))
  );

  const detectedSkills = keywordHits
    .map(formatQaKeyword)
    .sort((left, right) => left.localeCompare(right));
  const missingRecommendedSkills = keywordUniverse.filter(
    (keyword) => !keywordHits.includes(keyword)
  ).map(formatQaKeyword);

  return {
    score,
    status,
    summary,
    goodPoints,
    issues: issuesWithFixes.map((item) => item.issue),
    improvements: issuesWithFixes.map((item) => item.improvement),
    detectedSkills,
    missingRecommendedSkills,
    extractedTextPreview: text.slice(0, 2500) || null,
    parsedDataPreview,
    analysis,
  };
}

async function saveAtsCheck(input: {
  resumeId: string;
  ownerKey: string;
  score: number;
  status: AtsCheckResult["status"];
  summary: string;
  goodPoints: string[];
  issues: AtsIssue[];
  improvements: AtsImprovement[];
  detectedSkills: string[];
  missingRecommendedSkills: string[];
  extractedTextPreview: string | null;
  parsedDataPreview: AtsParsedDataPreview;
  analysis: AtsCheckResult["analysis"];
  inputHash: string;
}) {
  const db = getDb();

  try {
    const [created] = await db
      .insert(atsChecks)
      .values({
        ownerKey: input.ownerKey,
        resumeId: input.resumeId,
        score: input.score,
        status: input.status,
        summary: input.summary,
        goodPoints: input.goodPoints,
        issues: input.issues,
        improvements: input.improvements,
        detectedSkills: input.detectedSkills,
        missingRecommendedSkills: input.missingRecommendedSkills,
        extractedTextPreview: input.extractedTextPreview,
        parsedDataPreview: {
          ...input.parsedDataPreview,
          analysis: input.analysis,
        },
        inputHash: input.inputHash,
      })
      .onConflictDoNothing()
      .returning();

    if (created) {
      return mapStoredAtsCheck(created);
    }

    const [existing] = await db
      .update(atsChecks)
      .set({ score: input.score, status: input.status, summary: input.summary, goodPoints: input.goodPoints, issues: input.issues, improvements: input.improvements, detectedSkills: input.detectedSkills, missingRecommendedSkills: input.missingRecommendedSkills, extractedTextPreview: input.extractedTextPreview, parsedDataPreview: { ...input.parsedDataPreview, analysis: input.analysis }, updatedAt: new Date() })
      .where(
        and(eq(atsChecks.ownerKey, input.ownerKey), eq(atsChecks.resumeId, input.resumeId), eq(atsChecks.inputHash, input.inputHash))
      )
      .returning();

    return existing ? mapStoredAtsCheck(existing) : null;
  } catch (error) {
    if (isMissingAtsChecksTableError(error)) {
      return atsCheckResultSchema.parse({
        id: null,
        resumeId: input.resumeId,
        score: input.score,
        status: input.status,
        summary: input.summary,
        goodPoints: input.goodPoints,
        issues: input.issues,
        improvements: input.improvements,
        detectedSkills: input.detectedSkills,
        missingRecommendedSkills: input.missingRecommendedSkills,
        extractedTextPreview: input.extractedTextPreview,
        parsedDataPreview: input.parsedDataPreview,
        analysis: input.analysis,
        inputHash: input.inputHash,
        createdAt: null,
        updatedAt: null,
      });
    }

    throw error;
  }
}

export async function getLatestAtsCheckForResume(
  resumeId: string,
  ownerKey?: string
) {
  ownerKey = await resolveOwnerKey(ownerKey);
  const db = getDb();

  try {
    const [item] = await db
      .select()
      .from(atsChecks)
      .where(and(eq(atsChecks.ownerKey, ownerKey), eq(atsChecks.resumeId, resumeId)))
      .orderBy(desc(atsChecks.updatedAt))
      .limit(1);

    return item ? mapStoredAtsCheck(item) : null;
  } catch (error) {
    if (isMissingAtsChecksTableError(error)) {
      return null;
    }

    throw error;
  }
}

// Dashboard reads only: never download, extract, or rerun ATS to display a metric.
// A present file with no current score must not fall through to a builder score.
export async function getStoredActiveResumeAtsScore() {
  const ownerKey = await resolveOwnerKey();
  if (!ownerKey || ownerKey === "default") throw new Error("A personal workspace is required.");
  const resume = await getActiveResume(ownerKey);
  if (!resume) return null;
  if (!resume.extractedText?.trim()) return { score: null };

  const cached = await getLatestAtsCheckForResume(resume.id, ownerKey);
  return {
    score: cached && cached.inputHash === buildInputHash(resume, resume.extractedText)
      ? cached.score
      : null,
  };
}

export async function getCurrentAtsCheckForResume(
  resumeId: string,
  ownerKey?: string
) {
  ownerKey = await resolveOwnerKey(ownerKey);
  const resume = await getResumeById(resumeId, ownerKey);

  if (!resume) {
    return null;
  }

  const cached = await getLatestAtsCheckForResume(resume.id, ownerKey);

  if (!cached) {
    return null;
  }

  const stored = await ensureResumeWithExtractedText(resume, { requirePersisted: true });
  const inputHash = buildInputHash(stored, stored.extractedText);

  return cached.inputHash === inputHash ? cached : null;
}

export async function runAtsCheckForResume(
  resumeId: string,
  ownerKey?: string,
  force = false
) {
  ownerKey = await resolveOwnerKey(ownerKey);
  const resume = await getResumeById(resumeId, ownerKey);

  if (!resume) {
    throw new Error("Resume not found.");
  }

  const stored = await ensureResumeWithExtractedText(resume, { requirePersisted: true });
  const inputHash = buildInputHash(stored, stored.extractedText);

  const cached = await getLatestAtsCheckForResume(resume.id, ownerKey);

  if (!force && cached?.inputHash === inputHash) {
    return cached;
  }

  const payload = buildAtsPayload(stored, stored.extractedText);

  return saveAtsCheck({
    resumeId: resume.id,
    ownerKey,
    score: payload.score,
    status: payload.status,
    summary: payload.summary,
    goodPoints: payload.goodPoints,
    issues: payload.issues,
    improvements: payload.improvements,
    detectedSkills: payload.detectedSkills,
    missingRecommendedSkills: payload.missingRecommendedSkills,
    extractedTextPreview: payload.extractedTextPreview,
    parsedDataPreview: payload.parsedDataPreview,
    analysis: payload.analysis,
    inputHash,
  });
}
