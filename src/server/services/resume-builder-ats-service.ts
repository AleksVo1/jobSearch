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
  buildAtsAnalysis,
  calculateAnalysisScore,
} from "@/server/services/ats-analysis-engine";
import { getAtsStatus } from "@/server/services/ats-score-service";

const QA_KEYWORDS = [
  "manual testing",
  "functional testing",
  "regression testing",
  "smoke testing",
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
      return "Builder resume already has a strong ATS-safe structure and covers the key QA signals well.";
    case "good":
      return issuesCount > 0
        ? "Builder resume is generally ATS-friendly, but a few targeted fixes should improve match quality."
        : "Builder resume is ATS-friendly and has no critical structural issues.";
    case "medium":
      return "Builder resume is readable, but missing structure or keyword coverage is still reducing ATS strength.";
    case "high_risk":
      return "Builder resume has high ATS risk and should be fixed before export or application.";
  }
}

function toTitleCase(value: string) {
  if (value === "ci/cd") {
    return "CI/CD";
  }

  if (value === "sql") {
    return "SQL";
  }

  if (value === "jira") {
    return "Jira";
  }

  if (value === "testrail") {
    return "TestRail";
  }

  return value.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function flattenResumeText(data: ResumeBuilderData) {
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

const ACTION_VERB_EXPRESSION =
  /^(?:achieved|analyzed|automated|built|collaborated|created|designed|developed|executed|implemented|improved|increased|led|managed|optimized|reduced|reported|resolved|tested|validated|verified)\b/i;

export function runAtsCheckForResumeBuilder(input: {
  documentId: string;
  data: ResumeBuilderData;
  templateId?: ResumeBuilderTemplateId;
}) {
  const data = resumeBuilderDataSchema.parse(input.data);
  const text = flattenResumeText(data);
  const normalized = text.toLowerCase();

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

  const keywordHits = QA_KEYWORDS.filter((keyword) => normalized.includes(keyword));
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
  const quantifiedBulletCount = bullets.filter((bullet) =>
    /(?:\b\d+(?:[.,]\d+)?%?\b|\b(?:daily|weekly|monthly)\b)/i.test(bullet)
  ).length;
  const actionVerbBulletCount = bullets.filter((bullet) =>
    ACTION_VERB_EXPRESSION.test(bullet.trim())
  ).length;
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
    keywordUniverseSize: QA_KEYWORDS.length,
    evidencedSkillCount: skillsInExperience,
    firstPersonCount,
    buzzwordCount,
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

  const detectedSkills = unique(keywordHits.map((item) => toTitleCase(item))).sort(
    (left, right) => left.localeCompare(right)
  );
  const missingRecommendedSkills = QA_KEYWORDS.filter(
    (keyword) => !keywordHits.includes(keyword)
  ).map((keyword) => toTitleCase(keyword));

  const result = atsCheckResultSchema.parse({
    id: null,
    resumeId: input.documentId,
    score,
    status,
    summary: buildSummary(status, issuesWithFixes.length),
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
          atsCheckVersion: "builder_v2",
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
