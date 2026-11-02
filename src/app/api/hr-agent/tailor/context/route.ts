import { hrTailorContextInputSchema } from "@/features/hr-agent/tailoring";
import { handleHrTailorRequest } from "@/server/services/hr-agent-tailor-http";
import { loadHrTailorContext } from "@/server/services/hr-agent-tailor-service";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
export async function POST(request: Request) {
  return handleHrTailorRequest(request, hrTailorContextInputSchema, async input => ({ context: (await loadHrTailorContext(input)).dto }));
}
