import crypto from "node:crypto";

import { atsCheckResultSchema } from "@/features/ats/schemas";
import type {
  AtsCheckResult,
  AtsImprovement,
  AtsIssue,
} from "@/features/ats/types";
import { resumeBuilderDataSchema } from "@/features/resume-builder/schemas";
import type {
  ResumeBuilderData,
  ResumeBuilderTemplateId,
} from "@/features/resume-builder/types";
import {
  formatQaKeyword,
  hasQuantifiedEvidence,
  resolveAtsKeywordUniverse,
  startsWithActionVerb,
} from "@/features/ats/qa-keywords";
import {
  analyzeRoleChronology,
  detectEmploymentTypeInTitles,
  detectTypoAndPunctuationIssues,
  findUnverifiedCoreSkills,
  hasTitlePositioningConflict,
  isProfessionalEmail,
} from "@/features/ats/audit-heuristics";
import {
  buildAtsAnalysis,
  calculateAnalysisScore,
} from "@/server/services/ats-analysis-engine";
import { getAtsStatus } from "@/server/services/ats-score-service";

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
      return "Резюме має сильну ATS-сумісну структуру та добре покриває ключові сигнали цільової IT-ролі.";
    case "good":
      return issuesCount > 0
        ? `Резюме загалом сумісне з ATS, але ${issuesCount} пунктів потребують доопрацювання.`
        : "Резюме сумісне з ATS: критичних структурних проблем не знайдено.";
    case "medium":
      return "Резюме читається ATS, але структура або ключові слова ще знижують його оцінку.";
    case "high_risk":
      return "Резюме має високий ATS-ризик: виправте основні проблеми перед експортом або відгуком.";
  }
}

export function flattenResumeBuilderText(data: ResumeBuilderData) {
  return [
    data.personalInfo.firstName,
    data.personalInfo.lastName,
    data.personalInfo.jobTitle,
    data.personalInfo.location,
    data.summary,
    ...Object.values(data.skills).flat(),
    ...data.workExperience.flatMap((item) => [
      item.company,
      item.position,
      item.location,
      item.startDate,
      item.endDate,
      ...item.bullets,
      ...item.technologies,
    ]),
    ...data.education.flatMap((item) => [
      item.institution,
      item.degree,
      item.fieldOfStudy,
      item.startYear,
      item.endYear,
      item.location,
    ]),
  ]
    .map((item) => item.trim())
    .filter(Boolean)
    .join("\n");
}

export function runAtsCheckForResumeBuilder(input: {
  documentId: string;
  data: ResumeBuilderData;
  templateId?: ResumeBuilderTemplateId;
}) {
  const data = resumeBuilderDataSchema.parse(input.data);
  const text = flattenResumeBuilderText(data);
  const normalized = text.toLowerCase();
  const keywordUniverse = resolveAtsKeywordUniverse(text);

  const emailFound = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(
    data.personalInfo.email
  );
  const phoneFound = /(?:\+?\d[\d\s().-]{7,}\d)/.test(data.personalInfo.phone);
  const linkedinFound = /linkedin\.com\/in\//i.test(data.personalInfo.linkedin);
  const githubFound = /github\.com\//i.test(data.personalInfo.github);
  const portfolioFound = /^https?:\/\//i.test(data.personalInfo.portfolio);
  const linksFound = linkedinFound || githubFound || portfolioFound;

  const summaryFound = data.summary.trim().length > 0;
  const skillsFound = Object.values(data.skills).some((items) => items.length > 0);
  const experienceFound = data.workExperience.length > 0;
  const educationFound = data.education.length > 0;

  const keywordHits = keywordUniverse.filter((keyword) => normalized.includes(keyword));
  const summaryLength = data.summary.trim().length;
  const summaryLongEnough = summaryLength >= 90;
  const summaryNotTooLong = summaryLength <= 420;
  const experienceBulletsCount = data.workExperience.reduce(
    (total, item) => total + item.bullets.length,
    0
  );
  const shortBulletsCount = data.workExperience.flatMap((item) => item.bullets).filter(
    (bullet) => bullet.trim().length < 45
  ).length;
  const missingExperienceDates = data.workExperience.filter(
    (item) => !item.startDate.trim() || (!item.isCurrent && !item.endDate.trim())
  ).length;
  const missingEducationYears = data.education.filter(
    (item) => !item.startYear.trim() && !item.endYear.trim()
  ).length;
  const bullets = data.workExperience.flatMap((item) => item.bullets);
  const normalizedBullets = bullets.map((bullet) =>
    bullet.toLowerCase().replace(/\s+/g, " ").trim()
  );
  const duplicateBulletCount =
    normalizedBullets.length - unique(normalizedBullets).length;
  const quantifiedBulletCount = bullets.filter(hasQuantifiedEvidence).length;
  const actionVerbBulletCount = bullets.filter(startsWithActionVerb).length;
  const firstPersonCount = (
    text.match(/\b(?:I|me|my|mine|myself)\b/gi) ?? []
  ).length;
  const buzzwordCount = (
    normalized.match(
      /\b(?:hard[- ]working|team player|go[- ]getter|results[- ]driven|detail[- ]oriented|dynamic|passionate|guru|ninja|rockstar)\b/g
    ) ?? []
  ).length;
  const skillsInExperience = unique(
    data.workExperience.flatMap((item) => [
      ...item.technologies,
      ...keywordHits.filter((keyword) =>
        [...item.bullets, ...item.technologies]
          .join(" ")
          .toLowerCase()
          .includes(keyword)
      ),
    ])
  ).length;
  const datePatterns = data.workExperience
    .flatMap((item) => [item.startDate, item.endDate])
    .filter(Boolean)
    .map((date) => {
      if (/[A-Za-z]{3,9}\s+\d{4}/.test(date)) {
        return "month-word";
      }

      if (/\d{1,2}[/. -]\d{4}/.test(date)) {
        return "month-number";
      }

      return /^\d{4}$/.test(date) ? "year" : "other";
    });
  const emailProfessional = isProfessionalEmail(data.personalInfo.email);
  const chronologyAudit = analyzeRoleChronology(
    data.workExperience.map((item) => ({
      startDate: item.startDate,
      endDate: item.endDate,
      isCurrent: item.isCurrent,
      title: item.position,
      company: item.company,
    }))
  );
  const employmentTypeInTitleCount = detectEmploymentTypeInTitles(
    data.workExperience.map((item) => item.position)
  );
  const typoAudit = detectTypoAndPunctuationIssues(text, bullets);
  const claimedSkillsText = [
    data.summary,
    ...Object.values(data.skills).flat(),
  ].join(" ");
  const experienceEvidenceText = data.workExperience
    .flatMap((item) => [item.position, ...item.bullets, ...item.technologies])
    .join(" ");
  const unverifiedCoreSkills = findUnverifiedCoreSkills(
    claimedSkillsText,
    experienceEvidenceText
  );
  const titlePositioningConflict = hasTitlePositioningConflict(
    data.personalInfo.jobTitle,
    text
  );
  const totalSkillsListed = Object.values(data.skills).reduce(
    (sum, list) => sum + list.length,
    0
  );

  const analysis = buildAtsAnalysis({
    source: "builder",
    fileFormatSupported: true,
    fileSizeOk: true,
    textSelectable: true,
    cleanExtraction: true,
    singleColumnLikely: input.templateId !== "modern-two-column",
    nameFound:
      Boolean(data.personalInfo.firstName.trim()) &&
      Boolean(data.personalInfo.lastName.trim()),
    emailFound,
    phoneFound,
    locationFound: Boolean(data.personalInfo.location.trim()),
    professionalLinkFound: linksFound,
    summaryFound,
    skillsFound,
    experienceFound,
    educationFound,
    standardHeadings: true,
    datesConsistent: unique(datePatterns).length <= 1,
    chronologyComplete: missingExperienceDates === 0 && experienceFound,
    targetTitleFound: Boolean(data.personalInfo.jobTitle.trim()),
    summaryLength,
    wordCount:
      text.match(/\b[\p{L}\p{N}][\p{L}\p{N}+.#/-]*\b/gu)?.length ?? 0,
    bulletCount: bullets.length,
    rolesCount: data.workExperience.length,
    shortBulletCount: shortBulletsCount,
    longBulletCount: bullets.filter((bullet) => bullet.length > 220).length,
    quantifiedBulletCount,
    actionVerbBulletCount,
    duplicateBulletCount,
    keywordCount: keywordHits.length,
    keywordUniverseSize: keywordUniverse.length,
    evidencedSkillCount: skillsInExperience,
    firstPersonCount,
    buzzwordCount,
    emailProfessional,
    hyphenatedBreakCount: 0,
    usesDotNumericDates: chronologyAudit.usesDotNumericDates,
    chronologyOrdered: chronologyAudit.isReverseChronological,
    concurrentActiveRolesCount: chronologyAudit.concurrentActiveCount,
    maxConcurrentRolesCount: chronologyAudit.maxConcurrentCount,
    employmentTypeInTitleCount,
    typoOrPunctuationIssueCount: typoAudit.count,
    unverifiedCoreSkillsCount: unverifiedCoreSkills.length,
    unverifiedCoreSkills,
    titlePositioningConflict,
    totalSkillsListed,
  });

  const issuesWithFixes = [
    (!data.personalInfo.firstName.trim() || !data.personalInfo.lastName.trim()) &&
      createIssue(
        {
          code: "missing_name",
          severity: "critical",
          title: "Missing candidate name",
          description: "First name or last name is empty in Personal Information.",
          impact: "ATS and recruiters need a clear candidate identity at the top of the resume.",
        },
        {
          title: "Fill in first and last name",
          howToFix: "Add complete first and last name in Personal Information.",
          example: "Aleksandr Petrenko",
        }
      ),
    !data.personalInfo.jobTitle.trim() &&
      createIssue(
        {
          code: "missing_job_title",
          severity: "high",
          title: "Missing main job title",
          description: "The target QA title is not set.",
          impact: "ATS has less context about the role this resume targets.",
        },
        {
          title: "Add a target QA title",
          howToFix: "Set the main role under the candidate name.",
          example: "Manual QA Engineer",
        }
      ),
    !emailFound &&
      createIssue(
        {
          code: "missing_email",
          severity: "critical",
          title: "Missing valid email",
          description: "Email is empty or not in a valid format.",
          impact: "Recruiters cannot contact the candidate directly.",
        },
        {
          title: "Add a valid email",
          howToFix: "Use a standard email address format in Personal Information.",
          example: "email@example.com",
        }
      ),
    !phoneFound &&
      createIssue(
        {
          code: "missing_phone",
          severity: "high",
          title: "Missing valid phone",
          description: "Phone number is empty or not in a readable format.",
          impact: "ATS and recruiters may treat the contact block as incomplete.",
        },
        {
          title: "Add a readable phone number",
          howToFix: "Use a phone number with country code or standard formatting.",
          example: "+380 XX XXX XX XX",
        }
      ),
    !data.personalInfo.location.trim() &&
      createIssue(
        {
          code: "missing_location",
          severity: "medium",
          title: "Missing location",
          description: "Location field is empty.",
          impact: "Many job boards and ATS filters use location as a relevance signal.",
        },
        {
          title: "Add current location",
          howToFix: "Fill in city and country or another recruiter-friendly location.",
          example: "Odesa, Ukraine",
        }
      ),
    !summaryFound &&
      createIssue(
        {
          code: "missing_summary",
          severity: "high",
          title: "Missing professional summary",
          description: "The Summary section is empty.",
          impact: "The resume loses an important keyword-rich ATS block near the top.",
        },
        {
          title: "Add a short QA summary",
          howToFix: "Write a concise summary based on real QA experience, tools, and domains.",
          example:
            "Manual QA Engineer with experience in web testing, API testing, regression testing, and test documentation.",
        }
      ),
    summaryFound &&
      !summaryLongEnough &&
      createIssue(
        {
          code: "summary_too_short",
          severity: "medium",
          title: "Summary is too short",
          description: "The summary does not yet provide enough ATS context.",
          impact: "Too little domain and keyword coverage reduces match quality.",
        },
        {
          title: "Expand the summary slightly",
          howToFix: "Add testing domains, tools, and collaboration context without generic filler.",
          example:
            "Manual QA Engineer with experience in web and API testing, bug reporting, regression testing, and team collaboration.",
        }
      ),
    summaryFound &&
      !summaryNotTooLong &&
      createIssue(
        {
          code: "summary_too_long",
          severity: "low",
          title: "Summary is too long",
          description: "The summary is longer than a compact ATS-friendly intro.",
          impact: "An oversized summary pushes more relevant sections lower in the document.",
        },
        {
          title: "Trim the summary",
          howToFix: "Keep the summary focused on real QA experience and major tools.",
          example: null,
        }
      ),
    !skillsFound &&
      createIssue(
        {
          code: "missing_skills",
          severity: "high",
          title: "Missing skills section",
          description: "No grouped skills are present in the builder data.",
          impact: "ATS loses direct keyword coverage for tools, testing types, and processes.",
        },
        {
          title: "Add grouped QA skills",
          howToFix: "Populate Testing, Tools, Databases, Automation, Mobile, or Processes with real skills only.",
          example: "Testing: Functional Testing, Regression Testing, API Testing",
        }
      ),
    !experienceFound &&
      createIssue(
        {
          code: "missing_experience",
          severity: "critical",
          title: "Missing work experience",
          description: "No work experience entries are present.",
          impact: "ATS cannot evaluate relevance without role history.",
        },
        {
          title: "Add at least one role",
          howToFix: "Create at least one work experience block with dates and bullets.",
          example: null,
        }
      ),
    experienceFound &&
      experienceBulletsCount < data.workExperience.length * 2 &&
      createIssue(
        {
          code: "not_enough_bullets",
          severity: "medium",
          title: "Work experience needs more bullets",
          description: "Some roles have too few outcome or responsibility bullets.",
          impact: "ATS gets less evidence for tools, tasks, and QA scope.",
        },
        {
          title: "Add more concrete bullets",
          howToFix: "Aim for at least 2 to 4 concise bullets per relevant QA role.",
          example: "Executed regression testing for web releases and reported defects in Jira.",
        }
      ),
    shortBulletsCount > 0 &&
      createIssue(
        {
          code: "bullets_too_short",
          severity: "low",
          title: "Some bullets are too short",
          description: "Several experience bullets are too short to communicate meaningful QA work.",
          impact: "Short bullets often miss keywords, tools, or outcomes.",
        },
        {
          title: "Expand short bullets",
          howToFix: "Mention the testing type, tool, and action taken in each bullet.",
          example: "Validated API responses in Postman and documented issues with clear reproduction steps.",
        }
      ),
    missingExperienceDates > 0 &&
      createIssue(
        {
          code: "missing_experience_dates",
          severity: "medium",
          title: "Missing work experience dates",
          description: "One or more experience entries have incomplete dates.",
          impact: "ATS and recruiters rely on readable chronology.",
        },
        {
          title: "Complete role dates",
          howToFix: "Add at least a start date and either an end date or Current role flag.",
          example: "Jan 2024 - Present",
        }
      ),
    !educationFound &&
      createIssue(
        {
          code: "missing_education",
          severity: "high",
          title: "Missing education section",
          description: "No education entries are present.",
          impact: "The resume misses one of the ATS-expected core sections.",
        },
        {
          title: "Add education",
          howToFix: "Create at least one education record with institution and years if available.",
          example: null,
        }
      ),
    educationFound &&
      missingEducationYears > 0 &&
      createIssue(
        {
          code: "missing_education_years",
          severity: "low",
          title: "Education years are incomplete",
          description: "Some education entries do not include any year context.",
          impact: "Chronology becomes less clear.",
        },
        {
          title: "Add study years",
          howToFix: "Fill at least one year field where possible.",
          example: "2020 - 2024",
        }
      ),
    (chronologyAudit.concurrentActiveCount >= 2 ||
      chronologyAudit.maxConcurrentCount >= 3) &&
      createIssue(
        {
          code: "concurrent_roles_overlap",
          severity:
            chronologyAudit.concurrentActiveCount >= 3 ||
            chronologyAudit.maxConcurrentCount >= 4
              ? "critical"
              : "high",
          title: "Перетин паралельних робіт (ризик overemployment)",
          description: `Знайдено ${chronologyAudit.concurrentActiveCount} активні поточні ролі та до ${chronologyAudit.maxConcurrentCount} одночасних перетинів у досвіді.`,
          impact:
            "Для рекрутерів кілька активних Full-time/Contract робіт одночасно — головний стоп-фактор через ризик конфлікту інтересів і недоступності.",
        },
        {
          title: "Розділіть основну роботу та фріланс/консалтинг",
          howToFix:
            "Залиште в Work Experience одну актуальну роль Present, а фріланс або разові проєкти винесіть в окрему секцію або закрийте завершені контракти датами.",
          example: "Work Experience: Jun 2026 – Present | Freelance: окрема секція",
        }
      ),
    !chronologyAudit.isReverseChronological &&
      createIssue(
        {
          code: "chronology_out_of_order",
          severity: "high",
          title: "Порушено зворотний хронологічний порядок",
          description: "Одна або кілька ролей у Work Experience стоять не в порядку від новіших до старіших.",
          impact: "ATS і рекрутери очікують сувору зворотну хронологію за датою завершення ролі.",
        },
        {
          title: "Відсортуйте ролі від найновішої до найстарішої",
          howToFix: "Розташуйте досвід за спаданням дати завершення (Present — зверху).",
          example: "Jun 2026 – Present → Sep 2024 – Jul 2026 → Sep 2024 – Dec 2025",
        }
      ),
    !emailProfessional &&
      createIssue(
        {
          code: "unprofessional_email",
          severity: "high",
          title: "Неформальна email-адреса",
          description: "Поточний email містить неформальний фрагмент, що може викликати недовіру або спрацювати на спам-фільтрах.",
          impact: "Перше враження рекрутера погіршується ще до читання досвіду.",
        },
        {
          title: "Використайте нейтральний професійний email",
          howToFix: "Замініть адресу на формат firstname.lastname@gmail.com.",
          example: "oleksandr.volkhin@gmail.com",
        }
      ),
    titlePositioningConflict &&
      createIssue(
        {
          code: "title_positioning_conflict",
          severity: "high",
          title: "Конфлікт заголовка посади та реального профілю",
          description: "У заголовку вказано Manual QA, хоча досвід містить автоматизацію та роль QA Tech Lead.",
          impact: "ATS-фільтри на автоматизацію або Senior Full-Stack QA можуть відсіяти резюме.",
        },
        {
          title: "Узгодьте заголовок із цільовою роллю",
          howToFix: "Оновіть тайтл так, щоб він відображав і мануальний, і automation/AI досвід.",
          example: "Senior QA Engineer (Manual & AI-Assisted Automation)",
        }
      ),
    unverifiedCoreSkills.length >= 2 &&
      createIssue(
        {
          code: "unverified_core_skills",
          severity: "high",
          title: "Інструменти в Skills не підтверджені в досвіді",
          description: `Заявлені в Summary/Skills інструменти (${unverifiedCoreSkills.slice(0, 5).join(", ")}) жодного разу не згадуються у Work Experience.`,
          impact: "ATS і техрекрутери сприймають непідтверджені технології як keyword stuffing.",
        },
        {
          title: "Підтвердіть інструменти в досвіді або приберіть зайві",
          howToFix: "Додайте конкретні буліти з використанням цих інструментів у досвіді чи проєктах, або видаліть їх із Skills.",
          example: null,
        }
      ),
    chronologyAudit.usesDotNumericDates &&
      createIssue(
        {
          code: "dot_numeric_dates",
          severity: "medium",
          title: "Формат дат MM.YYYY погіршує парсинг ATS",
          description: "Використання дат із крапкою (наприклад 06.2026) погано розпізнається західними ATS-парсерами.",
          impact: "ATS може некоректно порахувати тривалість комерційного стажу.",
        },
        {
          title: "Перейдіть на формат Mon YYYY – Mon YYYY",
          howToFix: "Замініть числові дати з крапкою на стандартний текстовий місяць і рік.",
          example: "Jun 2026 – Present",
        }
      ),
    employmentTypeInTitleCount > 0 &&
      createIssue(
        {
          code: "employment_type_in_title",
          severity: "medium",
          title: "Тип зайнятості (/ Full time, / Part time) у назві посади",
          description: "Символ «/» та тип зайнятості всередині поля Position заважають ATS нормалізувати назву ролі.",
          impact: "Знижується точність співставлення тайтлу з вакансіями.",
        },
        {
          title: "Очистьте назви посад",
          howToFix: "Пишіть чистий тайтл (Senior QA Engineer) без `/ Full time` чи `/ Part time`.",
          example: "Senior QA Engineer",
        }
      ),
    typoAudit.count > 0 &&
      createIssue(
        {
          code: "typos_and_punctuation",
          severity: "high",
          title: "Описки або непослідовна пунктуація",
          description: typoAudit.samples.join("; ") + ".",
          impact: "Для QA-інженера будь-які описки прямо суперечать уважності до деталей.",
        },
        {
          title: "Виправте описки та пунктуацію",
          howToFix: "Приберіть подвійні коми, виправте регістр iOS та уніфікуйте крапки в кінці булітів.",
          example: null,
        }
      ),
    totalSkillsListed > 45 &&
      createIssue(
        {
          code: "bloated_skills_list",
          severity: "medium",
          title: "Перевантажена секція Skills",
          description: `У секції Skills вказано ${totalSkillsListed} пунктів — це розмиває фокус резюме.`,
          impact: "Рекрутеру важко швидко виділити ваш ключовий стек.",
        },
        {
          title: "Скоротіть Skills до 25–40 ключових хард-скілів",
          howToFix: "Приберіть загальні софт-скіли та зайві таск-трекери, залиште релевантні інструменти.",
          example: null,
        }
      ),
    keywordHits.length < 5 &&
      createIssue(
        {
          code: "low_keyword_coverage",
          severity: "high",
          title: "Low QA keyword coverage",
          description: "The builder data currently contains too few common QA ATS keywords.",
          impact: "The resume may underperform for QA vacancy matching.",
        },
        {
          title: "Add true QA keywords",
          howToFix: "Expand skills, summary, and experience only with technologies and testing types you actually used.",
          example: "API Testing, Postman, SQL, Regression Testing, Jira",
        }
      ),
  ].filter(
    (
      item
    ): item is {
      issue: AtsIssue;
      improvement: AtsImprovement;
    } => Boolean(item)
  );

  const analysisIssuesCount = analysis.checks.filter((check) => check.status !== "pass").length;
  const score = calculateAnalysisScore(analysis);
  const status = getAtsStatus(score);

  const goodPoints = unique(
    [
      "Builder data is already structured for ATS-safe PDF export.",
      emailFound ? "Valid email is present." : null,
      phoneFound ? "Valid phone number is present." : null,
      linksFound ? "At least one professional link is present." : null,
      summaryFound && summaryLongEnough && summaryNotTooLong
        ? "Summary length is within a good ATS-friendly range."
        : null,
      skillsFound ? "Skills section is present." : null,
      experienceFound ? "Work experience section is present." : null,
      educationFound ? "Education section is present." : null,
      keywordHits.includes("manual testing") ? "Manual Testing is present." : null,
      keywordHits.includes("api testing") ? "API Testing is present." : null,
      keywordHits.includes("postman") ? "Postman is present." : null,
      keywordHits.includes("sql") ? "SQL is present." : null,
      keywordHits.includes("jira") ? "Jira is present." : null,
    ].filter((item): item is string => Boolean(item))
  );

  const detectedSkills = unique(keywordHits.map(formatQaKeyword)).sort(
    (left, right) => left.localeCompare(right)
  );
  const missingRecommendedSkills = keywordUniverse.filter(
    (keyword) => !keywordHits.includes(keyword)
  ).map(formatQaKeyword);

  const result = atsCheckResultSchema.parse({
    id: null,
    resumeId: input.documentId,
    score,
    status,
    summary: buildSummary(status, analysisIssuesCount),
    goodPoints,
    issues: issuesWithFixes.map((item) => item.issue),
    improvements: issuesWithFixes.map((item) => item.improvement),
    detectedSkills,
    missingRecommendedSkills,
    extractedTextPreview: text.slice(0, 2500) || null,
    parsedDataPreview: {
      emailFound,
      phoneFound,
      linksFound,
      summaryFound,
      skillsFound,
      experienceFound,
      educationFound,
      analysis,
    },
    analysis,
    inputHash: crypto
      .createHash("sha256")
      .update(
        JSON.stringify({
          atsCheckVersion: "builder_v8",
          documentId: input.documentId,
          templateId: input.templateId ?? "ats-classic",
          data,
        })
      )
      .digest("hex"),
    createdAt: null,
    updatedAt: null,
  });

  return result;
}
