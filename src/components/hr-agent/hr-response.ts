import type { HrAgentLanguage } from "@/features/hr-agent/i18n";
import type { HrSubmissionContext, HrSubmissionView } from "@/features/hr-agent/submissions";

// Only errors deliberately mapped for the current locale may reach the UI.
// Do not render raw browser, proxy, JSON parser, or shared API-guard messages.
export class HrPromptError extends Error {}

export function hrFailure(status: number, message: unknown, language: HrAgentLanguage, fallback: string) {
  const uk = language === "uk";
  if (status === 401) return uk ? "Увійдіть в обліковий запис і повторіть спробу." : "Sign in and try again.";
  if (status === 403) return uk ? "Немає доступу до цих даних." : "You don’t have access to this information.";
  if (status === 429) return uk ? "Забагато запитів. Спробуйте трохи пізніше." : "Too many requests. Please try again shortly.";
  if (typeof message !== "string" || !message.trim() || message.length > 500 || !/\s/u.test(message)) return fallback;
  if (uk !== /[а-яіїєґ]/iu.test(message)) return fallback;
  return message;
}

export async function hrResponse(response: Response, language: HrAgentLanguage, fallback: string) {
  const data = await response.json().catch(() => null);
  if (!response.ok || !data || typeof data !== "object" || Array.isArray(data)) {
    throw new HrPromptError(hrFailure(response.status, data?.error, language, fallback));
  }
  return data;
}

const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/iu;
const hash = /^[0-9a-f]{64}$/iu;

export function validReview(context: HrSubmissionContext | undefined) {
  return !!context && hash.test(context.reviewHash)
    && uuid.test(context.resume?.id) && hash.test(context.resume.hash)
    && (context.resume.kind === "uploaded" ? context.resume.versionId === null :
      context.resume.kind === "builder" && uuid.test(context.resume.versionId ?? ""))
    && !!context.vacancy?.description && !!context.vacancy?.title;
}

// A 200 status or a link alone is not a receipt. An external vacancy acquires
// a server ID on capture; compare it to the manual fields that were reviewed.
export function matchesReceipt(
  data: { snapshot?: HrSubmissionView; href?: string },
  reviewed: HrSubmissionContext,
  sentAt: string,
  answers: HrSubmissionView["answers"],
) {
  const saved = data.snapshot;
  if (!saved || !uuid.test(saved.id) || !uuid.test(saved.applicationId) ||
    data.href !== "/applications/" + saved.applicationId ||
    !saved.resume || !saved.vacancy || !uuid.test(saved.vacancy.id ?? "") ||
    Date.parse(saved.sentAt) !== Date.parse(sentAt) ||
    !Array.isArray(saved.answers) || saved.answers.length !== answers.length) return false;
  const { resume, vacancy } = reviewed;
  return saved.resume.id === resume.id && saved.resume.kind === resume.kind
    && saved.resume.versionId === resume.versionId && saved.resume.hash === resume.hash
    && saved.resume.text === resume.text
    && (vacancy.id === null ? saved.vacancy.manual : saved.vacancy.id === vacancy.id)
    && saved.vacancy.title === vacancy.title && saved.vacancy.companyName === vacancy.companyName
    && saved.vacancy.description === vacancy.description && saved.vacancy.url === vacancy.url
    && answers.every((answer, index) => answer.question === saved.answers[index]?.question &&
      answer.answer === saved.answers[index]?.answer);
}
