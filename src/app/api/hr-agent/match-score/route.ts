import { z } from "zod";

import { guardApiRoute } from "@/lib/security/api-guard";
import { runHrCompatibilityScore } from "@/server/services/hr-copilot-ai-service";
import { handleHrCopilotError, hrJson, resolveHrResumeAndVacancy, resolveRequestLanguage } from "@/server/services/hr-copilot-http";
import { getHrCareerProfile } from "@/server/services/hr-copilot-storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const requestSchema = z.object({
  resumeId: z.string().uuid().optional(),
  resumeBuilderDocumentId: z.string().uuid().optional(),
  selectedVacancyId: z.string().uuid().optional(),
  externalVacancyText: z.string().trim().min(40).max(20_000).optional(),
  externalVacancyTitle: z.string().trim().max(160).optional(),
  language: z.enum(["uk", "en"]).optional(),
});

export async function POST(request: Request) {
  const guard = await guardApiRoute(request, { bucket: "ai:hr-match-score", limit: 15, windowMs: 60_000, requireAuthIfConfigured: true });
  if (guard) return guard;
  const body = await request.json().catch(() => null);
  const language = resolveRequestLanguage(request, body);
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success || (!parsed.data.selectedVacancyId && !parsed.data.externalVacancyText)) {
    return hrJson({ error: language === "uk" ? "Оберіть вакансію або вставте опис від 40 символів." : "Select a vacancy or paste a description of at least 40 characters." }, 400);
  }
  try {
    const [{ resumeText, vacancyTitle, vacancyDescription }, profile] = await Promise.all([
      resolveHrResumeAndVacancy({ ...parsed.data, language }),
      getHrCareerProfile().catch(() => null),
    ]);
    if (resumeText.trim().length < 20) {
      return hrJson({ error: language === "uk" ? "Спочатку додайте резюме у «Моє резюме» або Конструкторі." : "Add a resume first in My Resume or Resume Builder." }, 422);
    }
    if (vacancyDescription.trim().length < 20) {
      return hrJson({ error: language === "uk" ? "Опис вакансії порожній або недоступний." : "Job description is empty or unavailable." }, 404);
    }
    const match = await runHrCompatibilityScore({
      resumeText,
      vacancyTitle,
      vacancyDescription,
      language,
      profile,
    });
    return hrJson({ match });
  } catch (error) {
    return handleHrCopilotError(error, language);
  }
}
