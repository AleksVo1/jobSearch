import { z } from "zod";

import { guardApiRoute } from "@/lib/security/api-guard";
import { listHrUserCases } from "@/server/services/hr-agent-case-service";
import { runHrBulletRewriter } from "@/server/services/hr-copilot-ai-service";
import { handleHrCopilotError, hrJson, resolveHrResumeAndVacancy, resolveRequestLanguage } from "@/server/services/hr-copilot-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const requestSchema = z.object({
  bullets: z.array(z.string().trim().min(5).max(800)).min(1).max(6),
  framework: z.enum(["XYZ", "STAR"]).default("XYZ"),
  selectedVacancyId: z.string().uuid().optional(),
  externalVacancyText: z.string().trim().max(20_000).optional(),
  draftLanguage: z.enum(["uk", "en"]).optional(),
  language: z.enum(["uk", "en"]).optional(),
});

export async function POST(request: Request) {
  const guard = await guardApiRoute(request, { bucket: "ai:hr-bullet-rewrite", limit: 20, windowMs: 60_000, requireAuthIfConfigured: true });
  if (guard) return guard;
  const body = await request.json().catch(() => null);
  const language = resolveRequestLanguage(request, body);
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return hrJson({ error: language === "uk" ? "Додайте від 1 до 6 пунктів досвіду (від 5 символів кожен)." : "Provide 1 to 6 experience bullets (at least 5 characters each)." }, 400);
  }
  try {
    const [{ vacancyTitle, vacancyDescription }, cases] = await Promise.all([
      parsed.data.selectedVacancyId || parsed.data.externalVacancyText
        ? resolveHrResumeAndVacancy({
            language,
            selectedVacancyId: parsed.data.selectedVacancyId,
            externalVacancyText: parsed.data.externalVacancyText,
          })
        : Promise.resolve({ vacancyTitle: "", vacancyDescription: "" }),
      listHrUserCases().catch(() => []),
    ]);
    const rewritten = await runHrBulletRewriter({
      bullets: parsed.data.bullets,
      framework: parsed.data.framework,
      vacancyTitle,
      vacancyDescription,
      language: parsed.data.draftLanguage ?? language,
      cases,
    });
    return hrJson({ rewritten });
  } catch (error) {
    return handleHrCopilotError(error, language);
  }
}
