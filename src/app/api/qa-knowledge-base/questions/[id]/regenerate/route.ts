import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";

import { createQaRouteErrorResponse } from "@/app/api/qa-knowledge-base/route-error";
import { processQaQuestion } from "@/server/services/qa-knowledge-base-service";

import { guardApiRoute } from "@/lib/security/api-guard";
import { isValidUuid } from "@/lib/utils";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const guardResponse = await guardApiRoute(_request, { bucket: "qa-knowledge-base/questions/[id]/regenerate", limit: 10, windowMs: 60000, requireAuthIfConfigured: true });
  if (guardResponse) return guardResponse;
  const { id } = await params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid question id." }, { status: 400 });
  }

  try {
    const result = await processQaQuestion(id, { regenerate: true });
    revalidatePath("/qa-knowledge-base");
    return NextResponse.json(result);
  } catch (error) {
    return createQaRouteErrorResponse(error, "Failed to regenerate answer.", 400);
  }
}
