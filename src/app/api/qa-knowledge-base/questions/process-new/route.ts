import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";

import { createQaRouteErrorResponse } from "@/app/api/qa-knowledge-base/route-error";
import { processNewQaQuestions } from "@/server/services/qa-knowledge-base-service";

export async function POST() {
  try {
    const result = await processNewQaQuestions();
    revalidatePath("/qa-knowledge-base");

    return NextResponse.json(result);
  } catch (error) {
    return createQaRouteErrorResponse(error, "Failed to process new questions.");
  }
}

export const maxDuration = 300;
