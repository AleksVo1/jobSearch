import { z } from "zod";

import { guardApiRoute } from "@/lib/security/api-guard";
import { runHrLinkedinAudit } from "@/server/services/hr-copilot-ai-service";
import { handleHrCopilotError, hrJson, resolveHrResumeAndVacancy, resolveRequestLanguage } from "@/server/services/hr-copilot-http";
import { getHrCareerProfile } from "@/server/services/hr-copilot-storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const requestSchema = z.object({
  linkedinText: z.string().trim().min(20).max(30_000),
  targetRole: z.string().trim().max(160).optional(),
  resumeId: z.string().uuid().optional(),
  resumeBuilderDocumentId: z.string().uuid().optional(),
  draftLanguage: z.enum(["uk", "en"]).optional(),
  language: z.enum(["uk", "en"]).optional(),
});

export async function POST(request: Request) {
  const guard = await guardApiRoute(request, { bucket: "ai:hr-linkedin-audit", limit: 15, windowMs: 60_000, requireAuthIfConfigured: true });
  if (guard) return guard;
  const body = await request.json().catch(() => null);
  const language = resolveRequestLanguage(request, body);
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return hrJson({ error: language === "uk" ? "Завантажте PDF профілю LinkedIn або вставте його текст (від 20 символів)." : "Upload your LinkedIn PDF or paste your profile text (at least 20 characters)." }, 400);
  }
  try {
    const [{ resumeText }, profile] = await Promise.all([
      resolveHrResumeAndVacancy({
        language,
        resumeId: parsed.data.resumeId,
        resumeBuilderDocumentId: parsed.data.resumeBuilderDocumentId,
      }),
      getHrCareerProfile().catch(() => null),
    ]);
    const audit = await runHrLinkedinAudit({
      linkedinText: parsed.data.linkedinText,
      resumeText,
      targetRole: parsed.data.targetRole || profile?.targetRole || "",
      language: parsed.data.draftLanguage ?? language,
    });
    return hrJson({ audit });
  } catch (error) {
    return handleHrCopilotError(error, language);
  }
}
