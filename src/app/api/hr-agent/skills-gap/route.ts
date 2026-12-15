import { z } from "zod";

import { hrCareerProfileInputSchema } from "@/features/hr-agent/copilot-schemas";
import { guardApiRoute } from "@/lib/security/api-guard";
import { runHrSkillsGapAnalysis } from "@/server/services/hr-copilot-ai-service";
import { handleHrCopilotError, hrJson, resolveHrResumeAndVacancy, resolveRequestLanguage } from "@/server/services/hr-copilot-http";
import { upsertHrCareerProfile } from "@/server/services/hr-copilot-storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const requestSchema = z.object({
  profile: hrCareerProfileInputSchema,
  resumeId: z.string().uuid().optional(),
  resumeBuilderDocumentId: z.string().uuid().optional(),
  language: z.enum(["uk", "en"]).optional(),
});

export async function POST(request: Request) {
  const guard = await guardApiRoute(request, { bucket: "ai:hr-skills-gap", limit: 12, windowMs: 60_000, requireAuthIfConfigured: true });
  if (guard) return guard;
  const body = await request.json().catch(() => null);
  const language = resolveRequestLanguage(request, body);
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return hrJson({ error: language === "uk" ? "Заповніть цільову роль і параметри профілю." : "Fill in your target role and profile parameters." }, 400);
  }
  try {
    const savedProfile = await upsertHrCareerProfile(parsed.data.profile);
    const { context, resumeText } = await resolveHrResumeAndVacancy({
      language,
      resumeId: parsed.data.resumeId,
      resumeBuilderDocumentId: parsed.data.resumeBuilderDocumentId,
    });
    if (resumeText.trim().length < 20) {
      return hrJson({ error: language === "uk" ? "Завантажте або створіть резюме, щоб провести Skills Gap аудит." : "Upload or create a resume to run Skills Gap analysis." }, 422);
    }
    const report = await runHrSkillsGapAnalysis({
      profile: savedProfile,
      resumeText,
      sampleVacancies: context.vacancies,
      language,
    });
    return hrJson({ profile: { ...savedProfile, valueProposition: savedProfile.valueProposition || report.valueProposition, skillsGapSnapshot: report }, report });
  } catch (error) {
    return handleHrCopilotError(error, language);
  }
}
