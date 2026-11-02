import { NextResponse } from "next/server";
import { z } from "zod";
import { getHrAgentLanguage } from "@/features/hr-agent/i18n";
import { HR_RECRUITING_REQUEST_MAX_BYTES, readBoundedHrRequestBody } from "@/features/hr-agent/recruiting";
import { HrRecruitingError, hrRecruitingErrorMessage } from "./hr-agent-recruiting-service";
import { HrTailorError } from "./hr-agent-tailor-service";

const messages = {
  invalid_input: ["Перевірте вибране резюме, вакансію та пункти досвіду. Можна адаптувати до трьох пунктів однієї посади.", "Check the selected resume, job and experience bullets. Select up to three bullets from one role."],
  not_found: ["Вибране джерело або попередній перегляд не знайдено. Оновіть дані.", "The selected source or preview was not found. Reload the sources."],
  source_error: ["Не вдалося завантажити джерела. Повторіть спробу.", "Could not load the sources. Please retry."],
  stale: ["Резюме або кейс змінилися після перегляду. Завантажте джерела й підготуйте пропозиції заново.", "The resume or case changed after this preview. Reload sources and prepare a new preview."],
  storage: ["Не вдалося зберегти перевірені пропозиції або нову версію. Повторіть спробу; успішне збереження не підтверджено.", "Could not store the reviewed suggestions or new version. Retry; a successful save has not been confirmed."],
  validation: ["Пропозиції не пройшли перевірку фактів, джерел або мови. Непідтверджений текст не показано.", "The suggestions failed fact, source or language checks. Unsupported text is not shown."],
  empty_resume: ["Немає достатньо тексту резюме для адаптації. Перевірте вибране джерело.", "There is not enough resume text to tailor. Check the selected source."],
  expired: ["Термін попереднього перегляду минув. Підготуйте пропозиції заново.", "This preview has expired. Prepare new suggestions."],
  conflict: ["Для цього перегляду вже збережено інший набір змін або копію видалено. Підготуйте новий перегляд.", "A different selection was already saved for this preview, or its copy was deleted. Prepare a new preview."],
  pdf: ["Спочатку імпортуйте PDF у конструктор і перевірте структуру досвіду. Після цього виберіть цю чернетку в HR Agent.", "First import the PDF into Resume Builder and review its experience structure. Then select that draft in HR Agent."],
  too_large: ["Запит завеликий.", "The request is too large."],
} as const;
export async function handleHrTailorRequest<T extends z.ZodType>(request: Request, schema: T, handler: (input: z.infer<T>) => Promise<unknown>) {
  let language = getHrAgentLanguage(new URL(request.url).searchParams.get("language"));
  const reply = (code: keyof typeof messages, status: number) => NextResponse.json({ error: messages[code][language === "en" ? 1 : 0], code }, { status, headers: { "Cache-Control": "no-store" } });
  let raw;
  try { raw = await readBoundedHrRequestBody(request, HR_RECRUITING_REQUEST_MAX_BYTES); } catch { return reply("invalid_input", 400); }
  if (raw === null) return reply("too_large", 413);
  let body;
  try { body = JSON.parse(raw); } catch { return reply("invalid_input", 400); }
  if (body && typeof body === "object" && "language" in body) language = getHrAgentLanguage(body.language);
  const parsed = schema.safeParse(body && typeof body === "object" ? { ...body, ...("language" in body ? {} : { language }) } : body);
  if (!parsed.success) return reply("invalid_input", 400);
  try { return NextResponse.json(await handler(parsed.data), { headers: { "Cache-Control": "no-store" } }); }
  catch (error) {
    if (error instanceof HrRecruitingError) return NextResponse.json({ code: error.code, error: hrRecruitingErrorMessage(error.code, language) }, { status: error.code === "validation" ? 422 : error.code === "not_found" ? 404 : error.code === "rate_limit" ? 429 : 503, headers: { "Cache-Control": "no-store" } });
    if (error instanceof HrTailorError) return reply(error.code, error.code === "not_found" ? 404 : error.code === "stale" ? 409 : error.code === "invalid_input" ? 400 : error.code === "empty_resume" || error.code === "validation" ? 422 : 503);
    const code = error instanceof Error ? error.message : "";
    const known = { HR_TAILOR_NOT_FOUND: ["not_found", 404], HR_TAILOR_EXPIRED: ["expired", 409], HR_TAILOR_STALE: ["stale", 409], HR_TAILOR_INVALID_ITEMS: ["invalid_input", 400], HR_TAILOR_CONFLICT: ["conflict", 409], HR_TAILOR_PDF_REQUIRES_IMPORT: ["pdf", 409] } as const;
    if (Object.hasOwn(known, code)) { const [key, status] = known[code as keyof typeof known]; return reply(key, status); }
    return reply("storage", 503);
  }
}
