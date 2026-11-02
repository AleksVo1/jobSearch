import { hrTailorApplySchema } from "@/features/hr-agent/tailoring";
import { handleHrTailorRequest } from "@/server/services/hr-agent-tailor-http";
import { applyStoredHrTailorPreview } from "@/server/services/hr-agent-tailor-repository";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
export async function POST(request: Request) {
  return handleHrTailorRequest(request, hrTailorApplySchema, async input => { const saved = await applyStoredHrTailorPreview(input.previewId, input.itemIds); return { saved: { ...saved, href: `/resume-builder?documentId=${saved.documentId}` } }; });
}
