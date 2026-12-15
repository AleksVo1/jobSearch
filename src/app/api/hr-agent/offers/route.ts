import { z } from "zod";

import { hrJobOfferInputSchema } from "@/features/hr-agent/copilot-schemas";
import { calculateOfferTotalComp } from "@/features/hr-agent/salary-benchmarks";
import { guardApiRoute } from "@/lib/security/api-guard";
import { handleHrCopilotError, hrJson, resolveRequestLanguage } from "@/server/services/hr-copilot-http";
import { createHrJobOffer, deleteHrJobOffer, listHrJobOffers } from "@/server/services/hr-copilot-storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const guard = await guardApiRoute(request, { bucket: "hr-copilot:offers:list", limit: 60, windowMs: 60_000, requireAuthIfConfigured: true });
  if (guard) return guard;
  const language = resolveRequestLanguage(request);
  try {
    const offers = await listHrJobOffers();
    return hrJson({
      offers: offers.map(offer => ({ ...offer, breakdown: calculateOfferTotalComp(offer) })),
    });
  } catch (error) {
    return handleHrCopilotError(error, language);
  }
}

export async function POST(request: Request) {
  const guard = await guardApiRoute(request, { bucket: "hr-copilot:offers:create", limit: 30, windowMs: 60_000, requireAuthIfConfigured: true });
  if (guard) return guard;
  const body = await request.json().catch(() => null);
  const language = resolveRequestLanguage(request, body);
  const parsed = hrJobOfferInputSchema.safeParse(body);
  if (!parsed.success) {
    return hrJson({ error: language === "uk" ? "Перевірте дані оферу (компанія, посада, базова ставка)." : "Check offer fields (company, role, base salary)." }, 400);
  }
  try {
    const offer = await createHrJobOffer(parsed.data);
    return hrJson({ offer: { ...offer, breakdown: calculateOfferTotalComp(offer) } }, 201);
  } catch (error) {
    return handleHrCopilotError(error, language);
  }
}

export async function DELETE(request: Request) {
  const guard = await guardApiRoute(request, { bucket: "hr-copilot:offers:delete", limit: 30, windowMs: 60_000, requireAuthIfConfigured: true });
  if (guard) return guard;
  const body = await request.json().catch(() => null);
  const language = resolveRequestLanguage(request, body);
  const id = body && typeof body === "object" && "id" in body ? (body as { id?: unknown }).id : null;
  if (!z.string().uuid().safeParse(id).success) {
    return hrJson({ error: language === "uk" ? "Некоректний ID оферу." : "Invalid offer ID." }, 400);
  }
  try {
    const deleted = await deleteHrJobOffer(id as string);
    return hrJson({ deleted });
  } catch (error) {
    return handleHrCopilotError(error, language);
  }
}
