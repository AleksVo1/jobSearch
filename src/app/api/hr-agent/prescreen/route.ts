import { guardApiRoute } from "@/lib/security/api-guard";
import { NextResponse } from "next/server";
import { HR_RECRUITING_REQUEST_MAX_BYTES, readBoundedHrRequestBody, hrPrescreenInputSchema } from "@/features/hr-agent/recruiting";
import { getHrAgentLanguage } from "@/features/hr-agent/i18n";
import { generateHrPrescreenAnswer, HrRecruitingError, hrRecruitingErrorMessage } from "@/server/services/hr-agent-recruiting-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
export async function POST(request: Request) {
  const guardResponse = await guardApiRoute(request, { bucket: "ai:hr-prescreen", limit: 15, windowMs: 60000, requireAuthIfConfigured: true });
  if (guardResponse) return guardResponse;

  const queryLanguage = getHrAgentLanguage(new URL(request.url).searchParams.get("language"));
  let raw: string | null;
  try { raw = await readBoundedHrRequestBody(request, HR_RECRUITING_REQUEST_MAX_BYTES); }
  catch { return NextResponse.json({ error: queryLanguage === "en" ? "Could not read the request body." : "Не вдалося прочитати тіло запиту.", code: "invalid_input" }, { status: 400 }); }
  if (raw === null) return NextResponse.json({ error: queryLanguage === "en" ? "The request is too large." : "Запит завеликий.", code: "invalid_input" }, { status: 413 });
  let body: unknown;
  try { body = JSON.parse(raw); } catch { body = null; }
  const language = getHrAgentLanguage(body && typeof body === "object" && "language" in body ? body.language : queryLanguage);
  const parsed = hrPrescreenInputSchema.safeParse(body && typeof body === "object" ? { ...body, ...("language" in body ? {} : { language: queryLanguage }) } : body);
  if (!parsed.success) return NextResponse.json({ error: language === "en" ? "Add the application question, choose a job and up to three distinct cases." : "Додайте питання анкети, оберіть вакансію та до трьох різних кейсів.", code: "invalid_input" }, { status: 400 });
  try { return NextResponse.json({ answer: await generateHrPrescreenAnswer(parsed.data) }, { headers: { "Cache-Control": "no-store" } }); }
  catch (error) {
    const code = error instanceof HrRecruitingError ? error.code : "provider_error";
    return NextResponse.json({ error: hrRecruitingErrorMessage(code, language), code }, { status: code === "not_found" ? 404 : code === "validation" ? 422 : code === "rate_limit" ? 429 : 503 });
  }
}
