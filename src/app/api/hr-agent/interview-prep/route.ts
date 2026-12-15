import { z } from "zod";

import { guardApiRoute } from "@/lib/security/api-guard";
import { listHrUserCases } from "@/server/services/hr-agent-case-service";
import { runHrInterviewPrepSheet } from "@/server/services/hr-copilot-ai-service";
import { handleHrCopilotError, hrJson, resolveHrResumeAndVacancy, resolveRequestLanguage } from "@/server/services/hr-copilot-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const requestSchema = z.object({
  resumeId: z.string().uuid().optional(),
  resumeBuilderDocumentId: z.string().uuid().optional(),
  selectedVacancyId: z.string().uuid().optional(),
  externalVacancyText: z.string().trim().min(40).max(20_000).optional(),
  externalVacancyTitle: z.string().trim().max(160).optional(),
  externalCompanyName: z.string().trim().max(160).optional(),
  language: z.enum(["uk", "en"]).optional(),
});

export async function POST(request: Request) {
  const guard = await guardApiRoute(request, { bucket: "ai:hr-interview-prep", limit: 15, windowMs: 60_000, requireAuthIfConfigured: true });
  if (guard) return guard;
  const body = await request.json().catch(() => null);
  const language = resolveRequestLanguage(request, body);
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success || (!parsed.data.selectedVacancyId && !parsed.data.externalVacancyText)) {
    return hrJson({ error: language === "uk" ? "Оберіть вакансію або вставте опис від 40 символів." : "Select a vacancy or paste a description of at least 40 characters." }, 400);
  }
  try {
    const [{ resumeText, vacancyTitle, companyName, vacancyDescription }, cases] = await Promise.all([
      resolveHrResumeAndVacancy({ ...parsed.data, language }),
      listHrUserCases().catch(() => []),
    ]);
    if (vacancyDescription.trim().length < 20) {
      return hrJson({ error: language === "uk" ? "Опис вакансії порожній." : "Job description is empty." }, 404);
    }
    const sheet = await runHrInterviewPrepSheet({
      vacancyTitle: vacancyTitle || (language === "uk" ? "Цільова IT-роль" : "Target IT Role"),
      companyName,
      vacancyDescription,
      resumeText,
      cases,
      language,
    });
    return hrJson({ sheet });
  } catch (error) {
    return handleHrCopilotError(error, language);
  }
}
