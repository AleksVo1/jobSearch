import { z } from "zod";

import { hrMessageScenarios, hrMessageTones } from "@/features/hr-agent/copilot-schemas";
import { guardApiRoute } from "@/lib/security/api-guard";
import { listHrUserCases } from "@/server/services/hr-agent-case-service";
import { runHrAdaptiveMessage } from "@/server/services/hr-copilot-ai-service";
import { handleHrCopilotError, hrJson, resolveHrResumeAndVacancy, resolveRequestLanguage } from "@/server/services/hr-copilot-http";
import { getHrCareerProfile } from "@/server/services/hr-copilot-storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const requestSchema = z.object({
  scenario: z.enum(hrMessageScenarios).default("cover_letter"),
  tone: z.enum(hrMessageTones).default("startup"),
  resumeId: z.string().uuid().optional(),
  resumeBuilderDocumentId: z.string().uuid().optional(),
  selectedVacancyId: z.string().uuid().optional(),
  externalVacancyText: z.string().trim().max(20_000).optional(),
  externalVacancyTitle: z.string().trim().max(160).optional(),
  externalCompanyName: z.string().trim().max(160).optional(),
  recipientName: z.string().trim().max(120).optional(),
  extraNotes: z.string().trim().max(1000).optional(),
  draftLanguage: z.enum(["uk", "en"]).optional(),
  language: z.enum(["uk", "en"]).optional(),
});

export async function POST(request: Request) {
  const guard = await guardApiRoute(request, { bucket: "ai:hr-cover-letter", limit: 20, windowMs: 60_000, requireAuthIfConfigured: true });
  if (guard) return guard;
  const body = await request.json().catch(() => null);
  const language = resolveRequestLanguage(request, body);
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return hrJson({ error: language === "uk" ? "Перевірте параметри генерації повідомлення." : "Check your message generation parameters." }, 400);
  }
  try {
    const [{ resumeText, vacancyTitle, companyName, vacancyDescription }, profile, cases] = await Promise.all([
      resolveHrResumeAndVacancy({ ...parsed.data, language }),
      getHrCareerProfile().catch(() => null),
      listHrUserCases().catch(() => []),
    ]);
    if (resumeText.trim().length < 20) {
      return hrJson({ error: language === "uk" ? "Спочатку додайте резюме, щоб персоналізувати текст." : "Add a resume first to personalize the message." }, 422);
    }
    const message = await runHrAdaptiveMessage({
      scenario: parsed.data.scenario,
      tone: parsed.data.tone,
      language: parsed.data.draftLanguage ?? language,
      resumeText,
      vacancyTitle,
      companyName,
      vacancyDescription,
      recipientName: parsed.data.recipientName,
      extraNotes: parsed.data.extraNotes,
      profile,
      cases,
    });
    return hrJson({ message });
  } catch (error) {
    return handleHrCopilotError(error, language);
  }
}
