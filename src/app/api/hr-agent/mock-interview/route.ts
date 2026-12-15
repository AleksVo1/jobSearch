import { z } from "zod";

import { hrMockInterviewTypes } from "@/features/hr-agent/copilot-schemas";
import { guardApiRoute } from "@/lib/security/api-guard";
import { startHrMockInterviewSession } from "@/server/services/hr-copilot-ai-service";
import { handleHrCopilotError, hrJson, resolveHrResumeAndVacancy, resolveRequestLanguage } from "@/server/services/hr-copilot-http";
import { getHrCareerProfile, listHrMockInterviews } from "@/server/services/hr-copilot-storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const startSchema = z.object({
  interviewType: z.enum(hrMockInterviewTypes).default("behavioral_star"),
  resumeId: z.string().uuid().optional(),
  resumeBuilderDocumentId: z.string().uuid().optional(),
  selectedVacancyId: z.string().uuid().optional(),
  externalVacancyText: z.string().trim().max(20_000).optional(),
  externalVacancyTitle: z.string().trim().max(160).optional(),
  language: z.enum(["uk", "en"]).optional(),
});

export async function GET(request: Request) {
  const guard = await guardApiRoute(request, { bucket: "hr-copilot:mock:list", limit: 60, windowMs: 60_000, requireAuthIfConfigured: true });
  if (guard) return guard;
  const language = resolveRequestLanguage(request);
  try {
    const sessions = await listHrMockInterviews();
    return hrJson({ sessions });
  } catch (error) {
    return handleHrCopilotError(error, language);
  }
}

export async function POST(request: Request) {
  const guard = await guardApiRoute(request, { bucket: "ai:hr-mock:start", limit: 15, windowMs: 60_000, requireAuthIfConfigured: true });
  if (guard) return guard;
  const body = await request.json().catch(() => null);
  const language = resolveRequestLanguage(request, body);
  const parsed = startSchema.safeParse(body);
  if (!parsed.success) {
    return hrJson({ error: language === "uk" ? "Перевірте параметри симуляції співбесіди." : "Check your mock interview parameters." }, 400);
  }
  try {
    const [{ resumeText, vacancyId, vacancyTitle, vacancyDescription }, profile] = await Promise.all([
      resolveHrResumeAndVacancy({ ...parsed.data, language }),
      getHrCareerProfile().catch(() => null),
    ]);
    const roleTitle = vacancyTitle || profile?.targetRole || (language === "uk" ? "IT-спеціаліст" : "IT Specialist");
    const description = vacancyDescription || `Target role: ${roleTitle} (${profile?.targetSeniority ?? "middle"})`;
    const started = await startHrMockInterviewSession({
      vacancyId,
      roleTitle,
      vacancyDescription: description,
      resumeText,
      interviewType: parsed.data.interviewType,
      language,
    });
    return hrJson(started, 201);
  } catch (error) {
    return handleHrCopilotError(error, language);
  }
}
