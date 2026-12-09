export interface ChronologyRoleInput {
  startDate: string;
  endDate: string;
  isCurrent?: boolean;
  title?: string;
  company?: string;
}

export interface ChronologyAuditResult {
  isReverseChronological: boolean;
  concurrentActiveCount: number;
  maxConcurrentCount: number;
  usesDotNumericDates: boolean;
  parsedRoleCount: number;
}

export interface TypoAuditResult {
  count: number;
  samples: string[];
}

const UNPROFESSIONAL_EMAIL_TOKENS =
  /(?:xxx|69|420|666|sexy|babe|killer|pimp|drunk|swag|hotboy|hotgirl)/i;

const EMPLOYMENT_TYPE_IN_TITLE_RE =
  /\s*\/\s*(?:full[- ]?time|part[- ]?time|contract|freelance)\b/i;

const CORE_EVIDENCE_TOOLS = [
  { key: "playwright", label: "Playwright", pattern: /\bplaywright\b/i },
  { key: "restassured", label: "RestAssured", pattern: /\brest\s*assured\b/i },
  { key: "cypress", label: "Cypress", pattern: /\bcypress\b/i },
  { key: "selenium", label: "Selenium", pattern: /\bselenium\b/i },
  { key: "selenide", label: "Selenide", pattern: /\bselenide\b/i },
  { key: "appium", label: "Appium", pattern: /\bappium\b/i },
  { key: "jenkins", label: "Jenkins", pattern: /\bjenkins\b/i },
  { key: "github actions", label: "GitHub Actions", pattern: /\bgithub\s+actions\b/i },
  { key: "gitlab ci", label: "GitLab CI", pattern: /\bgitlab\s+ci\b/i },
  { key: "docker", label: "Docker", pattern: /\bdocker\b/i },
  { key: "kubernetes", label: "Kubernetes", pattern: /\bkubernetes\b/i },
  { key: "jmeter", label: "JMeter", pattern: /\bjmeter\b/i },
  { key: "k6", label: "k6", pattern: /\bk6\b/i },
  { key: "postman", label: "Postman", pattern: /\bpostman\b/i },
  { key: "swagger", label: "Swagger", pattern: /\bswagger\b/i },
  { key: "charles proxy", label: "Charles Proxy", pattern: /\bcharles\s+proxy\b/i },
  { key: "sql", label: "SQL", pattern: /\bsql\b/i },
  { key: "firebase", label: "Firebase", pattern: /\bfirebase\b/i },
  { key: "graphql", label: "GraphQL", pattern: /\bgraphql\b/i },
] as const;

const MONTH_MAP: Record<string, number> = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
};

export function isProfessionalEmail(email: string | null | undefined): boolean {
  const value = (email ?? "").trim();
  if (!value || !value.includes("@")) {
    return true;
  }
  const localPart = value.split("@")[0] ?? "";
  return !UNPROFESSIONAL_EMAIL_TOKENS.test(localPart);
}

export function countHyphenatedLineBreaks(rawText: string): number {
  return (rawText.match(/[A-Za-z]{2,}-\s*\n\s*[a-z]{2,}/g) ?? []).length;
}

export function detectEmploymentTypeInTitles(titles: string[]): number {
  return titles.filter((title) => EMPLOYMENT_TYPE_IN_TITLE_RE.test(title)).length;
}

export function detectTypoAndPunctuationIssues(
  text: string,
  bullets: string[]
): TypoAuditResult {
  const samples: string[] = [];

  const doublePunct = text.match(/,,|;;|(?<!\.)\.\.(?!\.)/g) ?? [];
  if (doublePunct.length > 0) {
    samples.push(`Повторювана пунктуація (${doublePunct[0]})`);
  }

  if (/\bIOS\b/.test(text)) {
    samples.push("Регістр «IOS» замість «iOS»");
  }

  if (/\bfreelanshunt\b/i.test(text)) {
    samples.push("Описка «Freelanshunt» замість «Freelancehunt»");
  }

  const trimmedBullets = bullets
    .map((item) => item.replace(/^[-•●▪◦*]\s+/, "").trim())
    .filter((item) => item.length >= 20 && !/^https?:\/\//i.test(item));

  if (trimmedBullets.length >= 6) {
    const withPeriod = trimmedBullets.filter((b) => /[.!?]$/.test(b)).length;
    const withoutPeriod = trimmedBullets.length - withPeriod;
    const minority = Math.min(withPeriod, withoutPeriod);
    if (minority >= 2 && minority / trimmedBullets.length >= 0.1) {
      samples.push(
        `Непослідовні крапки в кінці булітів (${withoutPeriod} без крапки із ${trimmedBullets.length})`
      );
    }
  }

  return { count: samples.length, samples };
}

export function parseYearMonth(raw: string, isCurrent?: boolean): number | null {
  const value = raw.trim();
  if (isCurrent || /^(?:present|current|now|теперішній час|дотепер)$/i.test(value)) {
    const now = new Date();
    return now.getUTCFullYear() * 12 + (now.getUTCMonth() + 1);
  }
  if (!value) {
    return null;
  }

  const wordMatch = value.match(/^([A-Za-z]{3,9})\.?\s+((?:19|20)\d{2})$/);
  if (wordMatch) {
    const month = MONTH_MAP[wordMatch[1].toLowerCase()];
    const year = Number(wordMatch[2]);
    if (month && year) {
      return year * 12 + month;
    }
  }

  const numMonthYear = value.match(/^(\d{1,2})[./-]((?:19|20)\d{2})$/);
  if (numMonthYear) {
    const month = Number(numMonthYear[1]);
    const year = Number(numMonthYear[2]);
    if (month >= 1 && month <= 12) {
      return year * 12 + month;
    }
  }

  const yearMonth = value.match(/^((?:19|20)\d{2})[./-](\d{1,2})$/);
  if (yearMonth) {
    const year = Number(yearMonth[1]);
    const month = Number(yearMonth[2]);
    if (month >= 1 && month <= 12) {
      return year * 12 + month;
    }
  }

  const yearOnly = value.match(/^((?:19|20)\d{2})$/);
  if (yearOnly) {
    return Number(yearOnly[1]) * 12 + 6;
  }

  return null;
}

export function analyzeRoleChronology(
  roles: ChronologyRoleInput[]
): ChronologyAuditResult {
  const usesDotNumericDates = roles.some(
    (role) =>
      /^\d{1,2}\.(?:19|20)\d{2}$/.test(role.startDate.trim()) ||
      /^\d{1,2}\.(?:19|20)\d{2}$/.test(role.endDate.trim())
  );

  const parsed = roles
    .map((role) => {
      const start = parseYearMonth(role.startDate, false);
      const isCurrent =
        Boolean(role.isCurrent) ||
        /^(?:present|current|now|теперішній час|дотепер)$/i.test(
          role.endDate.trim()
        );
      const end = parseYearMonth(role.endDate, isCurrent);
      return start !== null && end !== null
        ? { start, end: Math.max(start, end), isCurrent }
        : null;
    })
    .filter(
      (item): item is { start: number; end: number; isCurrent: boolean } =>
        item !== null
    );

  let isReverseChronological = true;
  for (let i = 1; i < parsed.length; i += 1) {
    const prev = parsed[i - 1];
    const curr = parsed[i];
    // Allow small 1-month tolerance for overlapping transitions; flag clear out-of-order end dates.
    if (curr.end > prev.end + 1) {
      isReverseChronological = false;
      break;
    }
  }

  const concurrentActiveCount = parsed.filter((item) => item.isCurrent).length;

  // Sweep-line to measure peak simultaneous roles (strict overlap > 1 month).
  const events: Array<{ time: number; delta: number }> = [];
  for (const item of parsed) {
    events.push({ time: item.start, delta: 1 });
    events.push({ time: item.end, delta: -1 });
  }
  events.sort((a, b) => a.time - b.time || a.delta - b.delta);

  let current = 0;
  let maxConcurrentCount = 0;
  for (const event of events) {
    current += event.delta;
    if (current > maxConcurrentCount) {
      maxConcurrentCount = current;
    }
  }

  return {
    isReverseChronological,
    concurrentActiveCount,
    maxConcurrentCount,
    usesDotNumericDates,
    parsedRoleCount: parsed.length,
  };
}

export function findUnverifiedCoreSkills(
  claimedText: string,
  experienceText: string
): string[] {
  if (!claimedText.trim() || !experienceText.trim()) {
    return [];
  }

  return CORE_EVIDENCE_TOOLS.filter(
    (tool) =>
      tool.pattern.test(claimedText) && !tool.pattern.test(experienceText)
  ).map((tool) => tool.label);
}

export function hasTitlePositioningConflict(
  jobTitle: string,
  fullText: string
): boolean {
  const title = jobTitle.trim();
  if (!title) {
    return false;
  }

  const isManualOnlyTitle =
    /\bmanual\s+qa\b/i.test(title) &&
    !/\b(automation|full[- ]?stack|sdet|lead|hybrid|ai)\b/i.test(title);
  if (!isManualOnlyTitle) {
    return false;
  }

  const hasAutomationInExperience =
    /\b(automated|selenium|playwright|appium|cypress|restassured|selenide)\b/i.test(
      fullText
    );
  const hasLeadInExperience = /\b(qa\s+tech\s+lead|qa\s+lead|test\s+lead)\b/i.test(
    fullText
  );

  return hasAutomationInExperience && hasLeadInExperience;
}
