import { z } from "zod";

import { guardApiRoute } from "@/lib/security/api-guard";
import { runHrOfferNegotiation } from "@/server/services/hr-copilot-ai-service";
import { handleHrCopilotError, hrJson, resolveRequestLanguage } from "@/server/services/hr-copilot-http";
import { listHrJobOffers } from "@/server/services/hr-copilot-storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const requestSchema = z.object({
  targetOfferId: z.string().uuid().optional(),
  desiredIncreasePercent: z.number().int().min(1).max(60).optional(),
  prioritiesNote: z.string().trim().max(1000).optional(),
  language: z.enum(["uk", "en"]).optional(),
});

export async function POST(request: Request) {
  const guard = await guardApiRoute(request, { bucket: "ai:hr-offers:negotiate", limit: 15, windowMs: 60_000, requireAuthIfConfigured: true });
  if (guard) return guard;
  const body = await request.json().catch(() => null);
  const language = resolveRequestLanguage(request, body);
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return hrJson({ error: language === "uk" ? "Перевірте параметри переговорів." : "Check your negotiation parameters." }, 400);
  }
  try {
    const offers = await listHrJobOffers();
    if (!offers.length) {
      return hrJson({ error: language === "uk" ? "Спочатку додайте хоча б один офер для аналізу." : "Add at least one job offer first." }, 422);
    }
    const strategy = await runHrOfferNegotiation({
      offers,
      targetOfferId: parsed.data.targetOfferId,
      desiredIncreasePercent: parsed.data.desiredIncreasePercent,
      prioritiesNote: parsed.data.prioritiesNote,
      language,
    });
    return hrJson({ strategy });
  } catch (error) {
    return handleHrCopilotError(error, language);
  }
}
