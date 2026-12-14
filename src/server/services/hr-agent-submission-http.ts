import { NextResponse } from "next/server";
import { z } from "zod";
import { getHrAgentLanguage } from "@/features/hr-agent/i18n";
import { HR_SUBMISSION_MAX_BYTES } from "@/features/hr-agent/submissions";
import { readBoundedHrRequestBody } from "@/features/hr-agent/recruiting";
import { HrSubmissionError } from "./hr-agent-submission-service";

const messages = {
  invalid_input: ["Перевірте резюме, вакансію, дату відправки та підтвердження. Можна зберегти до п’яти відповідей.", "Check the resume, job, sent date and confirmation. You can save up to five answers."],
  not_found: ["Вибраний відгук, резюме або вакансію не знайдено.", "The selected application, resume or job was not found."],
  stale: ["Джерело змінилося після перегляду. Завантажте його й перевірте ще раз.", "The source changed after review. Load and check it again."],
  conflict: ["Цей запит уже збережено з іншими даними. Оновіть форму перед новою відправкою.", "This request was already saved with different data. Refresh the form before submitting again."],
  ambiguous_posting: ["Є кілька заявок із цим посиланням. Виберіть відповідну вакансію з трекера.", "More than one application matches this link. Select the intended job from the tracker."],
  source_error: ["Не вдалося завантажити або зберегти відгук. Повторіть спробу; збереження не підтверджено.", "Could not load or save the application. Retry; a successful save has not been confirmed."],
  too_large: ["Запит завеликий. Скоротіть опис або відповіді.", "The request is too large. Shorten the description or answers."],
} as const;
export function submissionError(error: unknown, language: "uk" | "en") {
  const code = error instanceof HrSubmissionError ? error.code : "source_error";
  return NextResponse.json({ code, error: messages[code][language === "en" ? 1 : 0] }, { status: code === "not_found" ? 404 : code === "stale" || code === "conflict" || code === "ambiguous_posting" ? 409 : code === "invalid_input" ? 400 : 503, headers: { "Cache-Control": "no-store" } });
}
export async function handleSubmissionRequest<T extends z.ZodType>(request: Request, schema: T, handler: (input: z.infer<T>) => Promise<unknown>) {
  let language = getHrAgentLanguage(new URL(request.url).searchParams.get("language"));
  const fail = (code: "invalid_input" | "too_large", status: number) => NextResponse.json({ code, error: messages[code][language === "en" ? 1 : 0] }, { status, headers: { "Cache-Control": "no-store" } });
  let raw;
  try { raw = await readBoundedHrRequestBody(request, HR_SUBMISSION_MAX_BYTES); } catch { return fail("invalid_input", 400); }
  if (raw === null) return fail("too_large", 413);
  let body;
  try { body = JSON.parse(raw); } catch { return fail("invalid_input", 400); }
  if (body && typeof body === "object" && "language" in body) language = getHrAgentLanguage(body.language);
  const parsed = schema.safeParse(body && typeof body === "object" ? { ...body, ...("language" in body ? {} : { language }) } : body);
  if (!parsed.success) return fail("invalid_input", 400);
  try { return NextResponse.json(await handler(parsed.data), { headers: { "Cache-Control": "no-store" } }); }
  catch (error) { return submissionError(error, language); }
}
