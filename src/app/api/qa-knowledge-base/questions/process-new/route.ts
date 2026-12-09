import { guardApiRoute } from "@/lib/security/api-guard";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";

import { createQaRouteErrorResponse } from "@/app/api/qa-knowledge-base/route-error";
import { processNewQaQuestions } from "@/server/services/qa-knowledge-base-service";

export async function POST(request: Request) {
  const guardResponse = await guardApiRoute(request, { bucket: "ai:qa-process-new", limit: 5, windowMs: 60000, requireAuthIfConfigured: true });
  if (guardResponse) return guardResponse;

  try {
    const result = await processNewQaQuestions();
    revalidatePath("/qa-knowledge-base");

    return NextResponse.json(result);
  } catch (error) {
    return createQaRouteErrorResponse(error, "Failed to process new questions.");
  }
}

export const maxDuration = 300;
