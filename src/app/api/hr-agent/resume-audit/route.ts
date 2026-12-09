import { guardApiRoute } from "@/lib/security/api-guard";
import { NextResponse } from "next/server";
import { hrXrayInputSchema, readBoundedHrRequestBody, HR_RECRUITING_REQUEST_MAX_BYTES } from "@/features/hr-agent/recruiting";
import { getHrAgentLanguage } from "@/features/hr-agent/i18n";
import { auditHrResume, HrResumeAuditError } from "@/server/services/hr-agent-resume-audit-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const messages = {
  invalid_input: ["Оберіть одне резюме та одну вакансію або вставте її опис.", "Choose one resume and one job, or paste the job description."],
  not_found: ["Вибране резюме або вакансію не знайдено. Оновіть джерела.", "The selected resume or job was not found. Refresh the sources."],
  empty_resume: ["Немає достатнього тексту резюме для аудиту. Виберіть резюме або перевірте витягування тексту PDF.", "There is not enough resume text to audit. Select a resume or check PDF text extraction."],
  source_error: ["Не вдалося завантажити джерела аудиту. Повторіть спробу.", "The audit sources could not be loaded. Please retry."],
  too_large: ["Текст завеликий для цієї перевірки. Скоротіть джерело.", "The source text is too large for this check. Use a shorter source."],
} as const;
export async function POST(request: Request) {
  const guardResponse = await guardApiRoute(request, { bucket: "ai:hr-resume-audit", limit: 15, windowMs: 60000, requireAuthIfConfigured: true });
  if (guardResponse) return guardResponse;

  let language = getHrAgentLanguage(new URL(request.url).searchParams.get("language"));
  const reply = (code: keyof typeof messages, status: number) => NextResponse.json({ code, error: messages[code][language === "en" ? 1 : 0] }, { status, headers: { "Cache-Control": "no-store" } });
  let raw;
  try { raw = await readBoundedHrRequestBody(request, HR_RECRUITING_REQUEST_MAX_BYTES); } catch { return reply("invalid_input", 400); }
  if (raw === null) return reply("too_large", 413);
  let body;
  try { body = JSON.parse(raw); } catch { return reply("invalid_input", 400); }
  if (body && typeof body === "object" && "language" in body) language = getHrAgentLanguage(body.language);
  const parsed = hrXrayInputSchema.safeParse(body && typeof body === "object" ? { ...body, ...("language" in body ? {} : { language }) } : body);
  if (!parsed.success) return reply("invalid_input", 400);
  try { return NextResponse.json({ audit: await auditHrResume(parsed.data) }, { headers: { "Cache-Control": "no-store" } }); }
  catch (error) { const code = error instanceof HrResumeAuditError ? error.code : "source_error"; return reply(code, code === "not_found" ? 404 : code === "empty_resume" ? 422 : code === "too_large" ? 413 : 503); }
}
