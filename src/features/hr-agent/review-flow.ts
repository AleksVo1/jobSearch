import type { HrResumeAudit } from "./resume-audit";
import type { HrAgentContext, HrAgentVacancy } from "./types";
import type { HrAgentLanguage } from "./i18n";

export type HrScreen = "job" | "review" | "letter" | "details" | "xray" | "cases" | "question" |
  "tailor" | "submission" | "practice" | "linkedin" | "ats" | "matches" | "outreach" | "funnel" | "pitch";

export type ReviewRow = HrResumeAudit["skills"][number];
export type Finding = "example" | "mention" | "clarify" | "missing" | "negative";
export type Proof = { item: ReviewRow; finding: Finding; quote: string | null };

// Only in React memory: never put these keys (which contain source texts) in
// markup, URLs, telemetry or storage. IDs alone are not versions.
export function selectionKey(resume: HrAgentContext["resume"], job: HrAgentVacancy | undefined, pasted: string) {
  return JSON.stringify([
    resume && [resume.id, resume.source, resume.title, resume.updatedAt, resume.text],
    job ? [job.id, job.title, job.companyName, job.description] : pasted.trim(),
  ]);
}

export function descriptionError(value: string) {
  const text = value.trim();
  if (!text) return "empty";
  if (text.length > 20_000) return "long";
  const remaining = text.replace(/(?:https?:\/\/|www\.)\S+/giu, "").trim();
  if (remaining.length < 40 && remaining !== text) return "link";
  if (text.length < 40) return "short";
  if (!/\s/u.test(text) && /^[\p{L}\d.-]+\.[a-z]{2,}(?:[/?#]|$)/iu.test(text)) return "link";
  return null;
}

export function sameAuditSource(audit: HrResumeAudit, resume: NonNullable<HrAgentContext["resume"]>,
  job: HrAgentVacancy | undefined, pasted: string, language: HrAgentLanguage) {
  if (!audit || audit.language !== language || !audit.inputHash || !audit.version ||
    audit.resume?.id !== resume.id || audit.resume.source !== resume.source ||
    audit.resume.updatedAt !== resume.updatedAt || audit.resume.title !== resume.title ||
    !audit.vacancy || audit.vacancy.id !== (job?.id ?? null) ||
    !audit.parser?.preview || !Array.isArray(audit.skills)) return false;
  const text = job?.description ?? pasted.trim();
  const title = job?.title ?? text.split(/\r?\n/)[0].trim().slice(0, 160);
  // The builder audit formats structured fields differently from context.text.
  if (resume.source === "uploaded" && audit.parser.preview !== resume.text) return false;
  return audit.vacancy.title === title &&
    audit.skills.every(row => !!row.jobEvidence && text.includes(row.jobEvidence));
}

const anotherActor = /\b(?:he|she|they|we|colleagues?|coworkers?|co-workers?|teammates?|team|managers?|qa lead|lead|supervisors?|others?|mentors?|peers?|developers?|engineers?|partner|client)\b|(?:^|[^\p{L}])(?:колег|керівник|менеджер|тімлід|напарник|наставник|команд|розробник|співробітник|інш[іа]|вони|він|вона|ми)(?:\p{L}*)/iu;
const uncertain = /\b(?:without|never|no|not|didn['’]t|couldn['’]t|planning|learning|studying|tutorial|hypothetical|would|might|want|considering)\b|(?:^|[^\p{L}])(?:не|без|ніколи|вивчаю|планую|хочу|розглядаю)(?!\p{L})/iu;
const qualified = /\b(?:years?|months?|commercial|professional|production|expert|advanced|certified|proficiency)\b|(?:^|\s)(?:рок(?:и|у|ів)|комерційн\p{L}*|експерт\p{L}*|місяц\p{L}*)(?!\p{L})/iu;
const ownAction = /^(?:(?:i|я)\s+)?(?:tested|test|verified|checked|used|built|implemented|automated|designed|wrote|executed|performed|developed|created|validated|investigated|тестува\p{L}*|перевір\p{L}*|використов\p{L}*|створ\p{L}*|розроб\p{L}*|автоматиз\p{L}*|написа\p{L}*|дослід\p{L}*)(?!\p{L})/iu;
const escapePattern = (value: string) => value.replace(/[.*+?^$(){}|[\]\\]/g, "\\$&");

// A positive label means a relevant action in a resume bullet, not years,
// commercial use, fluency or suitability. Mixed-actor bullets stay unverified.
export function reviewEvidence(item: ReviewRow, parser: HrResumeAudit["parser"]): Proof {
  const quote = item.resumeEvidence;
  // Only show the original full sentence on an explicit first-person denial.
  // Never invent a quote for an absent, partial or unreadable source.
  const denied = new RegExp("^(?:[-•*]\\s*)?(?:I (?:did not|never|didn['’]t) use|(?:I (?:have (?:not|never)|haven['’]t)|I['’]ve (?:not|never)) used|(?:Я )?не (?:використовува[вл]а?|застосовува[вл]а?))\\s+" + escapePattern(item.skill) + "[.!]?$", "iu");
  const direct = quote ? denied.test(quote.trim()) ? quote : undefined : parser.preview.split(/\r?\n/u).find(line => denied.test(line.trim()));
  if (direct) return { item, finding: "negative", quote: direct.trim() };
  if (item.status === "experience" && quote) {
    const skill = new RegExp("(?:^|[^\\p{L}\\d])" + escapePattern(item.skill) + "(?![\\p{L}\\d])", "iu");
    const firstClause = quote.split(/[.;!?,:\n]|\b(?:whereas|while|but|although|then|when|except)\b/iu)[0].slice(0, 150);
    const own = ownAction.test(firstClause) && !anotherActor.test(quote) && !uncertain.test(quote) &&
      !qualified.test(item.jobEvidence) && skill.test(firstClause) && !parser.corruptedCharacters;
    return { item, finding: own ? "example" : "clarify", quote };
  }
  if (item.status === "mentioned" || item.status === "skills_only") {
    return { item, finding: quote && !uncertain.test(quote) && !anotherActor.test(quote) ? "mention" : "clarify", quote };
  }
  return { item, finding: item.status === "not_found" && !parser.corruptedCharacters ? "missing" : "clarify", quote };
}

export function findings(audit: HrResumeAudit) {
  const priority = { must: 0, secondary: 1, nice: 2 };
  return [...audit.skills].sort((a, b) => priority[a.priority] - priority[b.priority])
    .map(item => reviewEvidence(item, audit.parser));
}

const localizedSkills: Record<string, string> = {
  "Regression testing": "Регресійне тестування", "Functional testing": "Функціональне тестування",
  "Mobile testing": "Тестування мобільних застосунків", "Test cases": "Тест-кейси",
  "Bug reports": "Звіти про помилки", Accessibility: "Доступність", Localization: "Локалізація",
  "Exploratory testing": "Дослідницьке тестування", "Smoke testing": "Димове тестування",
};
export function skillName(skill: string, language: HrAgentLanguage) {
  return language === "uk" ? localizedSkills[skill] ?? skill : skill;
}

// Local editing starter, not an AI response. No name, invented experience,
// contact details, CV translation or arbitrary first line from a pasted job.
export function letterStarter(title: string | undefined, rows: Proof[], language: HrAgentLanguage) {
  const proof = rows.find(row => row.finding === "example");
  const skill = proof && skillName(proof.item.skill, language);
  const role = title && title.length <= 110 && !/[@\n<>]|https?:/iu.test(title) ? title : null;
  const text = language === "uk" ? [
    "Вітаю!",
    role ? "Мене зацікавила вакансія «" + role + "»." : "Мене зацікавила ваша вакансія.",
    skill ? "В описі згадано «" + skill + "». Хотілося б дізнатися, як це виглядає на практиці та з яких завдань я почну."
      : "Хочу більше дізнатися про перші завдання на цій посаді й обговорити, який мій досвід буде корисним вашій команді.",
    "Коли вам буде зручно поспілкуватися?",
  ] : [
    "Hello,",
    role ? "I’m interested in the " + role + " position." : "I’m interested in your opening.",
    skill ? "I noticed " + skill + " in the job description. I’d like to hear how your team uses it and discuss how my experience could help."
      : "I’d like to learn more about the first projects in this role and discuss how my experience could help your team.",
    "When would be a good time to talk?",
  ];
  return { text: text[0] + "\n\n" + text[1] + " " + text[2] + "\n\n" + text[3], proof };
}
