import { getHrAgentLanguage, hrAgentTranslator } from "@/features/hr-agent/i18n";
import { NextResponse } from "next/server";
import { analyzeHrAgent, getHrAgentContext, hrAgentInputSchema } from "@/server/services/hr-agent-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const language = getHrAgentLanguage(new URL(request.url).searchParams.get("language"));
  const t = hrAgentTranslator(language);
  const selectedId = new URL(request.url).searchParams.get("resumeBuilderDocumentId") || undefined;
  const resumeId = new URL(request.url).searchParams.get("resumeId") || undefined;
  const parsed = hrAgentInputSchema.safeParse({ resumeBuilderDocumentId: selectedId, resumeId });
  if (!parsed.success) return NextResponse.json({ error: t("Некоректні дані.") }, { status: 400 });
  try {
    return NextResponse.json(await getHrAgentContext(language, parsed.data.resumeBuilderDocumentId, parsed.data.resumeId));
  } catch (error) {
    if (error instanceof Error && error.message === "HR_RESUME_NOT_FOUND") return NextResponse.json({ error: t("Вибрану чернетку резюме не знайдено. Оновіть список резюме.") }, { status: 404 });
    return NextResponse.json({ error: t("Не вдалося завантажити джерела HR Агента.") }, { status: 500 });
  }
}

import { guardApiRoute } from "@/lib/security/api-guard";

export async function POST(request: Request) {
  const guardResponse = await guardApiRoute(request, { bucket: "hr-agent", limit: 10, windowMs: 60000, requireAuthIfConfigured: true });
  if (guardResponse) return guardResponse;
  const body: unknown = await request.json().catch(() => null);
  const language = getHrAgentLanguage(body && typeof body === "object" && "language" in body ? body.language : new URL(request.url).searchParams.get("language"));
  const t = hrAgentTranslator(language);
  const parsed = hrAgentInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: t(parsed.error.issues[0]?.message ?? "Некоректні дані.") }, { status: 400 });
  }
  try {
    return NextResponse.json(await analyzeHrAgent({ ...parsed.data, language }));
  } catch (error) {
    if (error instanceof Error && error.message === "HR_RESUME_NOT_FOUND") return NextResponse.json({ error: t("Вибрану чернетку резюме не знайдено. Оновіть список резюме.") }, { status: 404 });
    if (error instanceof Error && error.message === "HR_VACANCY_NOT_FOUND") {
      return NextResponse.json({ error: t("Обрану вакансію не знайдено.") }, { status: 404 });
    }
    return NextResponse.json({ error: t("Не вдалося виконати аналіз. Спробуйте ще раз.") }, { status: 500 });
  }
}
