import { guardApiRoute } from "@/lib/security/api-guard";
import { hrTailorInputSchema } from "@/features/hr-agent/tailoring";
import { handleHrTailorRequest } from "@/server/services/hr-agent-tailor-http";
import { generateHrTailorPreview } from "@/server/services/hr-agent-tailor-service";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
export async function POST(request: Request) {
  const guardResponse = await guardApiRoute(request, { bucket: "ai:hr-tailor", limit: 15, windowMs: 60000, requireAuthIfConfigured: true });
  if (guardResponse) return guardResponse;

  return handleHrTailorRequest(request, hrTailorInputSchema, async input => ({ preview: await generateHrTailorPreview(input) }));
}
