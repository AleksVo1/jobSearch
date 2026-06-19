import crypto from "node:crypto";

import { and, desc, eq } from "drizzle-orm";

import { atsCheckResultSchema } from "@/features/ats/schemas";
import type {
  AtsCheckResult,
  AtsImprovement,
  AtsIssue,
  AtsParsedDataPreview,
} from "@/features/ats/types";
import { getDb } from "@/lib/db";
import { atsChecks, resumes } from "@/lib/db/schema";
import {
  calculateAtsScore,
  getAtsStatus,
} from "@/server/services/ats-score-service";
import {
  ensureResumeExtractedText,
  getResumeById,
} from "@/server/services/resume-service";

const DEFAULT_OWNER_KEY = "default";
const ATS_CHECK_VERSION = "v2";
const QA_KEYWORDS = [
  "manual testing",
  "functional testing",
  "regression testing",
  "api testing",
  "postman",
  "sql",
  "jira",
  "testrail",
  "bug reports",
  "test cases",
  "checklists",
  "web testing",
  "mobile testing",
  "cross-browser testing",
  "selenium",
  "playwright",
  "cypress",
  "appium",
  "git",
  "ci/cd",
] as const;

function getErrorChain(error: unknown) {
  const chain: unknown[] = [];
  let current = error;

  while (current) {
    chain.push(current);

    if (
      typeof current === "object" &&
      current !== null &&
      "cause" in current
    ) {
      current = (current as { cause?: unknown }).cause;
      continue;
    }

    break;
  }

  return chain;
}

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

function mapStoredAtsCheck(row: typeof atsChecks.$inferSelect): AtsCheckResult {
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
    parsedDataPreview: row.parsedDataPreview,
    inputHash: row.inputHash,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  });
}

function buildInputHash(input: {
  resumeId: string;
  fileName: string;
  fileType: string;
  fileSizeBytes: number;
  updatedAt: Date;
  extractedText: string;
}) {
  return crypto
    .createHash("sha256")
    .update(
      JSON.stringify({
        atsCheckVersion: ATS_CHECK_VERSION,
        resumeId: input.resumeId,
        fileName: input.fileName,
        fileType: input.fileType,
        fileSizeBytes: input.fileSizeBytes,
        updatedAt: input.updatedAt.toISOString(),
        extractedText: input.extractedText,
      })
    )
    .digest("hex");
}

function buildAtsPayload(resume: typeof resumes.$inferSelect, extractedText: string) {
  const text = extractedText.trim();
  const normalized = normalizeText(text);
  const lines = text.split(/\n+/).map((line) => line.trim()).filter(Boolean);

  const emailFound = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(text);
  const phoneFound = /(?:\+?\d[\d\s().-]{7,}\d)/.test(text);
  const linkedinFound = /linkedin\.com\/in\//i.test(text);
  const githubFound = /github\.com\//i.test(text);
  const portfolioFound = /(portfolio|behance|dribbble|notion\.site|personal website)/i.test(text);
  const linksFound = linkedinFound || githubFound || portfolioFound;

  const summaryFound = hasSection(text, ["summary", "profile", "about"]);
  const skillsFound = hasSection(text, ["skills", "tech stack", "tools"]);
  const experienceFound = hasSection(text, [
    "work experience",
    "experience",
    "employment",
    "professional experience",
  ]);
  const educationFound = hasSection(text, ["education"]);
  const contactFound = hasSection(text, ["contact", "contacts"]) || emailFound || phoneFound;
  const certificationsFound = hasSection(text, ["certifications", "certificates"]);
  const languagesFound = hasSection(text, ["languages"]);
  const projectsFound = hasSection(text, ["projects"]);

  const extractedLength = text.length;
  const brokenSymbolCount = countRegexMatches(text, /�|□|■|▪/g);
  const suspiciousSpacing = countRegexMatches(text, /\b\w\s\w\s\w\b/g);
  const repeatedWhitespace = countRegexMatches(text, / {3,}/g);
  const longParagraphs = lines.filter((line) => line.length > 260).length;
  const duplicateLines = unique(lines).length < lines.length;
  const dateFormats = {
    monthWord: countRegexMatches(text, /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{4}\b/gi),
    monthNumeric: countRegexMatches(text, /\b\d{1,2}[/. -]\d{4}\b/g),
    yearOnly: countRegexMatches(text, /\b(19|20)\d{2}\b/g),
  };
  const mixedDateFormats =
    Number(dateFormats.monthWord > 0) +
      Number(dateFormats.monthNumeric > 0) +
      Number(dateFormats.yearOnly > 1) >
    1;

  const multiColumnRisk =
    lines.filter((line) => /\s{6,}/.test(line)).length >= 4 ||
    countRegexMatches(text, /\b[A-Z][a-z]+\s{5,}[A-Z][a-z]+/g) >= 3;
  const imageOnlyRisk = extractedLength < 200;
  const keywordHits = QA_KEYWORDS.filter((keyword) => normalized.includes(keyword));
  const coreSectionsFound = [
    contactFound,
    summaryFound,
    skillsFound,
    experienceFound,
    educationFound,
  ].filter(Boolean).length;
  const optionalSignalsFound = [
    linkedinFound || githubFound,
    portfolioFound,
    certificationsFound,
    languagesFound,
    projectsFound,
  ].filter(Boolean).length;

  const parsedDataPreview: AtsParsedDataPreview = {
    emailFound,
    phoneFound,
    linksFound,
    summaryFound,
    skillsFound,
    experienceFound,
    educationFound,
  };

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

  if (mixedDateFormats) {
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
  const parseabilityScore = Math.max(
    0,
    100 -
      brokenSymbolCount * 12 -
      suspiciousSpacing * 10 -
      repeatedWhitespace * 4 -
      (multiColumnRisk ? 20 : 0) -
      (imageOnlyRisk ? 65 : 0)
  );
  const structureScore = Math.min(
    100,
    coreSectionsFound * 16 + optionalSignalsFound * 4
  );
  const formattingScore = Math.max(
    0,
    100 - (mixedDateFormats ? 25 : 0) - longParagraphs * 10 - (duplicateLines ? 12 : 0)
  );
  const keywordScore = Math.min(100, Math.round((keywordHits.length / QA_KEYWORDS.length) * 100));
  const contactScore = [
    emailFound,
    phoneFound,
    linkedinFound || githubFound,
    summaryFound,
  ].filter(Boolean).length * 25;

  const score = calculateAtsScore({
    fileScore,
    parseabilityScore,
    structureScore,
    formattingScore,
    keywordScore,
    contactScore,
  });
  const status = getAtsStatus(score);
  const summary = buildSummary(status, issuesWithFixes.length);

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
    .map((item) => {
      if (item === "ci/cd") {
        return "CI/CD";
      }

      if (item === "sql") {
        return "SQL";
      }

      if (item === "jira") {
        return "Jira";
      }

      if (item === "testrail") {
        return "TestRail";
      }

      return item.replace(/\b\w/g, (letter) => letter.toUpperCase());
    })
    .sort((left, right) => left.localeCompare(right));
  const missingRecommendedSkills = QA_KEYWORDS.filter(
    (keyword) => !keywordHits.includes(keyword)
  ).map((keyword) =>
    keyword === "ci/cd" ? "CI/CD" : keyword.replace(/\b\w/g, (letter) => letter.toUpperCase())
  );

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
        parsedDataPreview: input.parsedDataPreview,
        inputHash: input.inputHash,
      })
      .onConflictDoNothing()
      .returning();

    if (created) {
      return mapStoredAtsCheck(created);
    }

    const [existing] = await db
      .select()
      .from(atsChecks)
      .where(
        and(eq(atsChecks.resumeId, input.resumeId), eq(atsChecks.inputHash, input.inputHash))
      )
      .limit(1);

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
  ownerKey = DEFAULT_OWNER_KEY
) {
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

export async function getCurrentAtsCheckForResume(
  resumeId: string,
  ownerKey = DEFAULT_OWNER_KEY
) {
  const resume = await getResumeById(resumeId, ownerKey);

  if (!resume) {
    return null;
  }

  const cached = await getLatestAtsCheckForResume(resume.id, ownerKey);

  if (!cached) {
    return null;
  }

  const extractedText = await ensureResumeExtractedText(resume);
  const inputHash = buildInputHash({
    resumeId: resume.id,
    fileName: resume.fileName,
    fileType: resume.fileType,
    fileSizeBytes: resume.fileSizeBytes,
    updatedAt: resume.updatedAt,
    extractedText,
  });

  return cached.inputHash === inputHash ? cached : null;
}

export async function runAtsCheckForResume(
  resumeId: string,
  ownerKey = DEFAULT_OWNER_KEY
) {
  const resume = await getResumeById(resumeId, ownerKey);

  if (!resume) {
    throw new Error("Resume not found.");
  }

  const extractedText = await ensureResumeExtractedText(resume);
  const inputHash = buildInputHash({
    resumeId: resume.id,
    fileName: resume.fileName,
    fileType: resume.fileType,
    fileSizeBytes: resume.fileSizeBytes,
    updatedAt: resume.updatedAt,
    extractedText,
  });

  const cached = await getLatestAtsCheckForResume(resume.id, ownerKey);

  if (cached?.inputHash === inputHash) {
    return cached;
  }

  const payload = buildAtsPayload(resume, extractedText);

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
    inputHash,
  });
}
