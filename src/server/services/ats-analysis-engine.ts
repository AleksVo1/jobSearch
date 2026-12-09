import type {
  AtsAnalysis,
  AtsCategoryId,
  AtsCheckItem,
  AtsCheckStatus,
} from "@/features/ats/types";

export const ATS_ANALYSIS_VERSION = "ats_analysis_v8";

export interface AtsAnalysisSignals {
  source: "uploaded" | "builder";
  fileFormatSupported: boolean;
  fileSizeOk: boolean;
  textSelectable: boolean;
  cleanExtraction: boolean;
  singleColumnLikely: boolean;
  nameFound: boolean;
  emailFound: boolean;
  phoneFound: boolean;
  locationFound: boolean;
  professionalLinkFound: boolean;
  summaryFound: boolean;
  skillsFound: boolean;
  experienceFound: boolean;
  educationFound: boolean;
  standardHeadings: boolean;
  datesConsistent: boolean;
  chronologyComplete: boolean;
  targetTitleFound: boolean;
  summaryLength: number;
  wordCount: number;
  bulletCount: number;
  rolesCount: number;
  shortBulletCount: number;
  longBulletCount: number;
  quantifiedBulletCount: number;
  actionVerbBulletCount: number;
  duplicateBulletCount: number;
  keywordCount: number;
  keywordUniverseSize: number;
  evidencedSkillCount: number;
  firstPersonCount: number;
  buzzwordCount: number;
  // v8 strict recruiter & ATS parser signals (optional for backward compatibility)
  emailProfessional?: boolean;
  hyphenatedBreakCount?: number;
  usesDotNumericDates?: boolean;
  chronologyOrdered?: boolean;
  concurrentActiveRolesCount?: number;
  maxConcurrentRolesCount?: number;
  employmentTypeInTitleCount?: number;
  typoOrPunctuationIssueCount?: number;
  unverifiedCoreSkillsCount?: number;
  unverifiedCoreSkills?: string[];
  titlePositioningConflict?: boolean;
  totalSkillsListed?: number;
}

const CATEGORY_META: Record<
  AtsCategoryId,
  { label: string; weight: number }
> = {
  parseability: { label: "Читабельність ATS", weight: 10 },
  contact: { label: "Контактна інформація", weight: 5 },
  structure: { label: "Структура та хронологія", weight: 20 },
  content: { label: "Якість змісту", weight: 20 },
  impact: { label: "Вплив і досягнення", weight: 20 },
  optimization: { label: "Ключові слова та позиціонування", weight: 25 },
};

function clamp(value: number) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function createCheck(input: {
  id: string;
  category: AtsCategoryId;
  label: string;
  status: AtsCheckStatus;
  message: string;
  recommendation?: string;
}): AtsCheckItem {
  return {
    ...input,
    recommendation: input.recommendation ?? null,
  };
}

function booleanCheck(input: {
  id: string;
  category: AtsCategoryId;
  label: string;
  passed: boolean;
  passMessage: string;
  failMessage: string;
  recommendation: string;
  warning?: boolean;
}) {
  return createCheck({
    id: input.id,
    category: input.category,
    label: input.label,
    status: input.passed ? "pass" : input.warning ? "warning" : "fail",
    message: input.passed ? input.passMessage : input.failMessage,
    recommendation: input.passed ? undefined : input.recommendation,
  });
}

function ratioStatus(value: number, good: number, warning: number): AtsCheckStatus {
  if (value >= good) {
    return "pass";
  }

  return value >= warning ? "warning" : "fail";
}

function statusScore(status: AtsCheckStatus) {
  if (status === "pass") {
    return 100;
  }

  return status === "warning" ? 45 : 0;
}

function smoothCheckScore(check: AtsCheckItem, signals: AtsAnalysisSignals) {
  if (signals.bulletCount > 0 && check.id === "action_verbs") {
    return (signals.actionVerbBulletCount / signals.bulletCount) * 100;
  }

  if (signals.bulletCount > 0 && check.id === "quantified_impact") {
    return Math.min(
      100,
      Math.floor(((signals.quantifiedBulletCount / signals.bulletCount) / 0.5) * 100)
    );
  }

  return statusScore(check.status);
}

export function buildAtsAnalysis(signals: AtsAnalysisSignals): AtsAnalysis {
  const estimatedPages = Math.max(1, Math.ceil(signals.wordCount / 520));
  const bulletsPerRole =
    signals.rolesCount > 0 ? signals.bulletCount / signals.rolesCount : 0;
  const quantifiedRatio =
    signals.bulletCount > 0
      ? signals.quantifiedBulletCount / signals.bulletCount
      : 0;
  const actionVerbRatio =
    signals.bulletCount > 0
      ? signals.actionVerbBulletCount / signals.bulletCount
      : 0;
  const keywordRatio =
    signals.keywordUniverseSize > 0
      ? signals.keywordCount / signals.keywordUniverseSize
      : 0;

  const emailProfessional = signals.emailProfessional ?? true;
  const hyphenatedBreakCount = signals.hyphenatedBreakCount ?? 0;
  const usesDotNumericDates = signals.usesDotNumericDates ?? false;
  const chronologyOrdered = signals.chronologyOrdered ?? true;
  const concurrentActiveRolesCount = signals.concurrentActiveRolesCount ?? 0;
  const maxConcurrentRolesCount = signals.maxConcurrentRolesCount ?? 0;
  const employmentTypeInTitleCount = signals.employmentTypeInTitleCount ?? 0;
  const typoOrPunctuationIssueCount = signals.typoOrPunctuationIssueCount ?? 0;
  const unverifiedCoreSkillsCount = signals.unverifiedCoreSkillsCount ?? 0;
  const unverifiedCoreSkills = signals.unverifiedCoreSkills ?? [];
  const titlePositioningConflict = signals.titlePositioningConflict ?? false;
  const totalSkillsListed = signals.totalSkillsListed ?? 0;

  const hasOveremploymentRisk =
    concurrentActiveRolesCount >= 2 || maxConcurrentRolesCount >= 3;
  const severeOveremploymentRisk =
    concurrentActiveRolesCount >= 3 || maxConcurrentRolesCount >= 4;

  const checks: AtsCheckItem[] = [
    booleanCheck({
      id: "supported_file_type",
      category: "parseability",
      label: "Supported file type",
      passed: signals.fileFormatSupported,
      passMessage: "The resume uses an ATS-readable file type.",
      failMessage: "The file type may not be supported consistently by ATS platforms.",
      recommendation: "Use a text-based PDF or DOCX file.",
    }),
    booleanCheck({
      id: "safe_file_size",
      category: "parseability",
      label: "File size",
      passed: signals.fileSizeOk,
      passMessage: "The file is below the common 2.5 MB upload limit.",
      failMessage: "The file is larger than the common ATS upload limit.",
      recommendation: "Compress images and export a file below 2.5 MB.",
    }),
    booleanCheck({
      id: "selectable_text",
      category: "parseability",
      label: "Selectable text",
      passed: signals.textSelectable,
      passMessage: "Resume text can be extracted and indexed.",
      failMessage: "Too little text was extracted; the document may be image-based.",
      recommendation: "Export directly from Word, Google Docs, or the Resume Builder.",
    }),
    booleanCheck({
      id: "clean_text_extraction",
      category: "parseability",
      label: "Clean text extraction",
      passed: signals.cleanExtraction && hyphenatedBreakCount === 0,
      passMessage: "No broken characters or mid-word hyphenation splits were detected.",
      failMessage:
        hyphenatedBreakCount > 0
          ? `Detected ${hyphenatedBreakCount} mid-word hyphenated line break(s) that can split keywords in ATS parsers.`
          : "The extracted text contains parsing noise or broken characters.",
      recommendation:
        hyphenatedBreakCount > 0
          ? "Disable automatic hyphenation when exporting PDF so keywords are not split across lines."
          : "Remove decorative fonts, text boxes, and unusual bullet symbols.",
      warning: true,
    }),
    booleanCheck({
      id: "simple_reading_order",
      category: "parseability",
      label: "Simple reading order",
      passed: signals.singleColumnLikely,
      passMessage: "The content is likely to be read in the expected order.",
      failMessage: "The document shows signs of columns or layout-driven reading order.",
      recommendation: "Use single-column ATS Classic layout, including for Certifications.",
      warning: true,
    }),
    booleanCheck({
      id: "candidate_name",
      category: "contact",
      label: "Candidate name",
      passed: signals.nameFound,
      passMessage: "A candidate name is present near the top.",
      failMessage: "A clear candidate name was not detected.",
      recommendation: "Place your full name at the top as plain text.",
    }),
    booleanCheck({
      id: "email",
      category: "contact",
      label: "Email address",
      passed: signals.emailFound && emailProfessional,
      passMessage: "A valid, professional email address is present.",
      failMessage: !signals.emailFound
        ? "A valid email address was not detected."
        : "The email address looks informal or risky for corporate filters.",
      recommendation: !signals.emailFound
        ? "Add a professional email address in the header."
        : "Use a clean firstname.lastname@gmail.com address instead of informal handles.",
      warning: signals.emailFound && !emailProfessional,
    }),
    booleanCheck({
      id: "phone",
      category: "contact",
      label: "Phone number",
      passed: signals.phoneFound,
      passMessage: "A readable phone number is present.",
      failMessage: "A readable phone number was not detected.",
      recommendation: "Add a phone number with country code as plain text.",
    }),
    booleanCheck({
      id: "location",
      category: "contact",
      label: "Location",
      passed: signals.locationFound,
      passMessage: "Location information is present.",
      failMessage: "Location information was not detected.",
      recommendation: "Add city and country, or a clear remote-work location.",
      warning: true,
    }),
    booleanCheck({
      id: "professional_link",
      category: "contact",
      label: "Professional profile",
      passed: signals.professionalLinkFound,
      passMessage: "A LinkedIn, GitHub, or portfolio link is present.",
      failMessage: "No professional profile link was detected.",
      recommendation: "Add clickable LinkedIn, GitHub, or portfolio links.",
      warning: true,
    }),
    booleanCheck({
      id: "summary_section",
      category: "structure",
      label: "Professional summary",
      passed: signals.summaryFound,
      passMessage: "A professional summary section is present.",
      failMessage: "A professional summary section was not detected.",
      recommendation: "Add a concise 3-5 line summary tailored to the target role.",
    }),
    booleanCheck({
      id: "skills_section",
      category: "structure",
      label: "Skills section",
      passed: signals.skillsFound,
      passMessage: "A dedicated skills section is present.",
      failMessage: "A dedicated skills section was not detected.",
      recommendation: "Use a standard Skills heading and list only real skills.",
    }),
    booleanCheck({
      id: "experience_section",
      category: "structure",
      label: "Work experience",
      passed: signals.experienceFound,
      passMessage: "A work experience section is present.",
      failMessage: "A work experience section was not detected.",
      recommendation: "Add reverse-chronological work experience with dates.",
    }),
    booleanCheck({
      id: "education_section",
      category: "structure",
      label: "Education",
      passed: signals.educationFound,
      passMessage: "An education section is present.",
      failMessage: "An education section was not detected.",
      recommendation: "Add education using a standard section heading.",
      warning: true,
    }),
    booleanCheck({
      id: "standard_headings",
      category: "structure",
      label: "Standard section headings",
      passed: signals.standardHeadings,
      passMessage: "Core sections use recognizable ATS headings.",
      failMessage: "One or more core sections use missing or non-standard headings.",
      recommendation: "Use Summary, Skills, Work Experience, and Education.",
    }),
    booleanCheck({
      id: "complete_chronology",
      category: "structure",
      label: "Complete & ordered chronology",
      passed: signals.chronologyComplete && chronologyOrdered,
      passMessage: "Employment chronology is complete and in reverse-chronological order.",
      failMessage: !signals.chronologyComplete
        ? "Employment dates appear incomplete or missing."
        : "Roles are not strictly ordered from newest to oldest.",
      recommendation:
        "Order roles in strict reverse chronological order and move freelance/crowdtesting to a separate block.",
    }),
    booleanCheck({
      id: "consistent_dates",
      category: "structure",
      label: "ATS-safe date format",
      passed: signals.datesConsistent && !usesDotNumericDates,
      passMessage: "Dates use a consistent ATS-friendly month/year format.",
      failMessage: usesDotNumericDates
        ? "Dot-numeric dates (MM.YYYY) can be misparsed by Western ATS platforms."
        : "Multiple date formats were detected.",
      recommendation: "Use `Mon YYYY – Mon YYYY` (e.g. `Jun 2026 – Present`) throughout.",
      warning: true,
    }),
    createCheck({
      id: "concurrent_roles_risk",
      category: "structure",
      label: "Overlapping roles check",
      status: severeOveremploymentRisk
        ? "fail"
        : hasOveremploymentRisk
          ? "warning"
          : "pass",
      message: !hasOveremploymentRisk
        ? "No suspicious simultaneous full-time/contract overlaps were detected."
        : `Detected ${concurrentActiveRolesCount} active current role(s) and up to ${maxConcurrentRolesCount} overlapping roles simultaneously.`,
      recommendation: !hasOveremploymentRisk
        ? undefined
        : "Keep one primary active role in Work Experience and separate freelance/consulting into its own section to avoid overemployment red flags.",
    }),
    booleanCheck({
      id: "clean_role_titles",
      category: "structure",
      label: "Clean ATS job titles",
      passed: employmentTypeInTitleCount === 0,
      passMessage: "Role titles do not mix employment-type slashes into ATS title fields.",
      failMessage: `${employmentTypeInTitleCount} role title(s) include "/ Full time" or "/ Part time", which can break ATS title normalization.`,
      recommendation:
        "Keep job titles clean (e.g. `Senior QA Engineer`) and omit `/ Full time` or `/ Part time` from the title string.",
      warning: true,
    }),
    createCheck({
      id: "summary_length",
      category: "content",
      label: "Summary length",
      status:
        !signals.summaryFound
          ? "fail"
          : signals.summaryLength >= 90 && signals.summaryLength <= 500
            ? "pass"
            : "warning",
      message:
        !signals.summaryFound
          ? "No summary is available to evaluate."
          : signals.summaryLength < 90
            ? "The summary is too short to establish role focus and strengths."
            : signals.summaryLength > 500
              ? "The summary is longer than a focused ATS introduction."
              : "The summary length is focused and scannable.",
      recommendation:
        signals.summaryLength >= 90 && signals.summaryLength <= 500
          ? undefined
          : "Keep the summary to roughly 3-5 concise lines.",
    }),
    createCheck({
      id: "resume_length",
      category: "content",
      label: "Resume length",
      status:
        signals.wordCount >= 220 && estimatedPages <= 2
          ? "pass"
          : signals.wordCount >= 120 && estimatedPages <= 3
            ? "warning"
            : "fail",
      message:
        signals.wordCount < 120
          ? "The resume has too little text to show sufficient evidence."
          : estimatedPages > 2
            ? `The resume is estimated at ${estimatedPages} pages (${signals.wordCount} words), exceeding the 1-2 page standard.`
            : "Resume length is within the common 1-2 page target.",
      recommendation:
        signals.wordCount >= 220 && estimatedPages <= 2
          ? undefined
          : "Trim repetitive bullets and older irrelevant roles so the resume fits cleanly on 1-2 pages.",
    }),
    createCheck({
      id: "bullets_per_role",
      category: "content",
      label: "Experience detail",
      status:
        signals.rolesCount === 0
          ? "fail"
          : bulletsPerRole >= 2.5
            ? "pass"
            : bulletsPerRole >= 1
              ? "warning"
              : "fail",
      message:
        signals.rolesCount === 0
          ? "No roles are available to evaluate."
          : bulletsPerRole >= 2.5
            ? "Relevant roles contain enough evidence bullets."
            : "Some roles need more concrete responsibility or achievement bullets.",
      recommendation:
        bulletsPerRole >= 2.5
          ? undefined
          : "Use 3-5 concise bullets for recent roles and 1-2 bullets for older roles.",
    }),
    createCheck({
      id: "bullet_readability",
      category: "content",
      label: "Bullet readability",
      status:
        signals.bulletCount === 0
          ? "fail"
          : signals.shortBulletCount === 0 && signals.longBulletCount === 0
            ? "pass"
            : "warning",
      message:
        signals.bulletCount === 0
          ? "No experience bullets were detected."
          : signals.shortBulletCount + signals.longBulletCount === 0
            ? "Experience bullets are concise and descriptive."
            : `${signals.shortBulletCount} short and ${signals.longBulletCount} long bullets may need editing.`,
      recommendation:
        signals.shortBulletCount + signals.longBulletCount === 0
          ? undefined
          : "Keep each bullet specific, usually between 45 and 220 characters.",
    }),
    booleanCheck({
      id: "first_person",
      category: "content",
      label: "Professional writing style",
      passed: signals.firstPersonCount === 0,
      passMessage: "The resume avoids first-person pronouns.",
      failMessage: "First-person pronouns were detected.",
      recommendation: "Remove I, me, and my; begin bullets with direct action verbs.",
      warning: true,
    }),
    booleanCheck({
      id: "duplicate_content",
      category: "content",
      label: "Унікальний зміст",
      passed: signals.duplicateBulletCount === 0,
      passMessage: "Повторюваних пунктів у досвіді не знайдено.",
      failMessage: "Повторювані пункти в описі різних місць роботи знижують конкретику резюме.",
      recommendation: "Замініть дубльовані фрази на унікальні задачі та результати для кожного проєкту.",
      warning: true,
    }),
    booleanCheck({
      id: "typos_and_punctuation",
      category: "content",
      label: "Уважність до деталей (описки та пунктуація)",
      passed: typoOrPunctuationIssueCount === 0,
      passMessage: "Описок, подвійної пунктуації та проблем із крапками не виявлено.",
      failMessage: `Виявлено ${typoOrPunctuationIssueCount} тип(ів) описок або проблем із пунктуацією — критично для QA-ролей.`,
      recommendation:
        "Виправте подвійну пунктуацію (,,), регістр (iOS замість IOS), описки в назвах та уніфікуйте крапки в кінці булітів.",
      warning: true,
    }),
    createCheck({
      id: "action_verbs",
      category: "impact",
      label: "Пункти з дієсловами дії",
      status: ratioStatus(actionVerbRatio, 0.7, 0.35),
      message:
        signals.bulletCount === 0
          ? "Немає пунктів досвіду для перевірки."
          : `${signals.actionVerbBulletCount} із ${signals.bulletCount} пунктів досвіду починаються з активного дієслова дії.`,
      recommendation:
        actionVerbRatio >= 0.7
          ? undefined
          : "Починайте пункти з дієслів, наприклад Tested, Validated, Automated, Created або Improved.",
    }),
    createCheck({
      id: "quantified_impact",
      category: "impact",
      label: "Вимірювані результати",
      status: ratioStatus(quantifiedRatio, 0.5, 0.2),
      message:
        signals.bulletCount === 0
          ? "Немає пунктів досвіду для перевірки."
          : `${signals.quantifiedBulletCount} із ${signals.bulletCount} пунктів містять вимірюваний масштаб або результат у цифрах.`,
      recommendation:
        quantifiedRatio >= 0.5
          ? undefined
          : "Додавайте лише правдиві кількості, відсотки, частоту релізів, тестове покриття або заощаджений час.",
    }),
    booleanCheck({
      id: "specific_evidence",
      category: "impact",
      label: "Specific evidence",
      passed: signals.evidencedSkillCount >= 4 && unverifiedCoreSkillsCount <= 1,
      passMessage: "Core tools and skills are backed by concrete experience bullets.",
      failMessage:
        unverifiedCoreSkillsCount > 1
          ? `${unverifiedCoreSkillsCount} claimed technical tool(s) (${unverifiedCoreSkills.slice(0, 4).join(", ")}) are not evidenced in Work Experience.`
          : "Few skills are demonstrated inside work experience.",
      recommendation:
        "Back every key tool listed in Summary/Skills with at least one concrete bullet in Work Experience, or remove unverified tools.",
      warning: true,
    }),
    booleanCheck({
      id: "limited_buzzwords",
      category: "impact",
      label: "Evidence over buzzwords",
      passed: signals.buzzwordCount <= 2,
      passMessage: "The resume relies on specific evidence rather than generic claims.",
      failMessage: "Several generic buzzwords were detected without clear evidence.",
      recommendation: "Replace generic claims with a concrete action, tool, and outcome.",
      warning: true,
    }),
    booleanCheck({
      id: "target_title",
      category: "optimization",
      label: "Target job title & positioning",
      passed: signals.targetTitleFound && !titlePositioningConflict,
      passMessage: "A clear, consistent target job title is present.",
      failMessage: !signals.targetTitleFound
        ? "A clear target job title was not detected."
        : "Job title ('Manual QA') conflicts with automation and Tech Lead experience in the resume.",
      recommendation: !signals.targetTitleFound
        ? "Add a truthful role title near the candidate name."
        : "Align the headline with your actual profile (e.g. `Senior QA Engineer (Manual & AI-Assisted Automation)`).",
      warning: signals.targetTitleFound && titlePositioningConflict,
    }),
    createCheck({
      id: "keyword_breadth",
      category: "optimization",
      label: "Relevant keyword breadth",
      status: ratioStatus(keywordRatio, 0.35, 0.18),
      message: `${signals.keywordCount} relevant role keywords were detected.`,
      recommendation:
        keywordRatio >= 0.35
          ? undefined
          : "Add missing skills only when they accurately reflect your experience.",
    }),
    createCheck({
      id: "skills_in_context",
      category: "optimization",
      label: "Keywords in context",
      status:
        unverifiedCoreSkillsCount >= 3
          ? "fail"
          : signals.evidencedSkillCount >= 4 && unverifiedCoreSkillsCount <= 1
            ? "pass"
            : "warning",
      message:
        unverifiedCoreSkillsCount > 1
          ? `${unverifiedCoreSkillsCount} core tool(s) appear in Skills/Summary without experience evidence (${unverifiedCoreSkills.slice(0, 4).join(", ")}).`
          : signals.evidencedSkillCount >= 4
            ? "Important skills also appear in experience context."
            : "Most keywords appear only in the skills list.",
      recommendation:
        unverifiedCoreSkillsCount <= 1 && signals.evidencedSkillCount >= 4
          ? undefined
          : "Reference every key automation/API/CI tool naturally in experience bullets or trim unverified items from Skills.",
    }),
    booleanCheck({
      id: "focused_skills_list",
      category: "optimization",
      label: "Focused skills list",
      passed: totalSkillsListed === 0 || totalSkillsListed <= 45,
      passMessage: "Skills section is focused and scannable.",
      failMessage: `Skills section lists ${totalSkillsListed} items, which dilutes keyword signal and reads like keyword stuffing.`,
      recommendation:
        "Trim redundant trackers and generic soft skills down to 25-40 high-signal hard skills.",
      warning: true,
    }),
    booleanCheck({
      id: "role_specific_content",
      category: "optimization",
      label: "Role-specific content",
      passed: signals.keywordCount >= 5 && signals.targetTitleFound,
      passMessage: "The resume communicates a clear role focus.",
      failMessage: "The resume is too generic for reliable ATS matching.",
      recommendation: "Tailor the title, summary, skills, and strongest experience to each vacancy.",
    }),
  ];

  const categories = (
    Object.entries(CATEGORY_META) as Array<
      [AtsCategoryId, (typeof CATEGORY_META)[AtsCategoryId]]
    >
  ).map(([id, meta]) => {
    const categoryChecks = checks.filter((check) => check.category === id);
    const score = clamp(
      categoryChecks.reduce(
        (total, check) => total + smoothCheckScore(check, signals),
        0
      ) / categoryChecks.length
    );

    return {
      id,
      label: meta.label,
      score,
      weight: meta.weight,
      passedChecks: categoryChecks.filter((check) => check.status === "pass")
        .length,
      totalChecks: categoryChecks.length,
    };
  });

  return {
    version: ATS_ANALYSIS_VERSION,
    checks,
    categories,
    metrics: {
      wordCount: signals.wordCount,
      estimatedPages,
      bulletCount: signals.bulletCount,
      quantifiedBulletCount: signals.quantifiedBulletCount,
      actionVerbBulletCount: signals.actionVerbBulletCount,
      detectedKeywordCount: signals.keywordCount,
    },
  };
}

const CRITICAL_CAP_CHECK_IDS = new Set([
  "concurrent_roles_risk",
  "complete_chronology",
  "skills_in_context",
]);

export function calculateAnalysisScore(analysis: AtsAnalysis) {
  const weightedScore = analysis.categories.reduce(
    (total, category) => total + category.score * (category.weight / 100),
    0
  );

  const failedChecks = analysis.checks.filter((check) => check.status === "fail");
  const failPenalty = Math.min(20, failedChecks.length * 4);
  const hasCriticalBlocker = failedChecks.some((check) =>
    CRITICAL_CAP_CHECK_IDS.has(check.id)
  );

  let finalScore = weightedScore - failPenalty;
  if (hasCriticalBlocker) {
    finalScore = Math.min(finalScore, 68);
  }

  return clamp(finalScore);
}
