import { getHrAgentLanguage, hrAgentTranslator } from "@/features/hr-agent/i18n";
import { guardApiRoute } from "@/lib/security/api-guard";
import { NextResponse } from "next/server";
import { getVacancyById } from "@/server/services/vacancy-query-service";
import { analyzeHrAgent, getHrAgentContext, hrAgentInputSchema } from "@/server/services/hr-agent-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const guard = await guardApiRoute(request, { bucket: "hr-agent-context", limit: 60, windowMs: 60000, requireAuthIfConfigured: true });
  if (guard) return guard;
  const params = new URL(request.url).searchParams;
  const language = getHrAgentLanguage(params.get("language"));
  const t = hrAgentTranslator(language);
  const reply = (data: unknown, status = 200) => NextResponse.json(data, {
    status, headers: { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" },
  });
  const parsed = hrAgentInputSchema.safeParse({
    resumeBuilderDocumentId: params.get("resumeBuilderDocumentId") ?? undefined,
    resumeId: params.get("resumeId") ?? undefined,
    selectedVacancyId: params.get("selectedVacancyId") ?? undefined,
  });
  if (!parsed.success || ["selectedVacancyId", "resumeId", "resumeBuilderDocumentId"].some(key => params.getAll(key).length > 1)) {
    return reply({ error: t("Некоректні дані.") }, 400);
  }
  try {
    const { resumeBuilderDocumentId, resumeId, selectedVacancyId } = parsed.data;
    const context = await getHrAgentContext(language, resumeBuilderDocumentId, resumeId);
    // A link from a job card can point outside the 100-row sample. The service
    // resolves the current owner from the session, never from query parameters.
    if (selectedVacancyId && !context.vacancies.some(job => job.id === selectedVacancyId)) {
      const job = await getVacancyById(selectedVacancyId);
      if (!job) return reply({ code: "job_not_found", error: t("Обрану вакансію не знайдено.") }, 404);
      context.vacancies.unshift({
        id: job.id, title: job.title, companyName: job.companyName, description: job.description,
        source: job.source, url: job.vacancyUrl, publishedAt: job.publishedAt?.toISOString() ?? null,
      });
    }
    return reply(context);
  } catch (error) {
    if (error instanceof Error && error.message === "HR_RESUME_NOT_FOUND") {
      return reply({ code: "resume_not_found", error: t("Вибрану чернетку резюме не знайдено. Оновіть список резюме.") }, 404);
    }
    return reply({ error: t("Не вдалося завантажити джерела HR Агента.") }, 500);
  }
}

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
