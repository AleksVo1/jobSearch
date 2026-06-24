import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";

import { createQaRouteErrorResponse } from "@/app/api/qa-knowledge-base/route-error";
import { processQaQuestion } from "@/server/services/qa-knowledge-base-service";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const result = await processQaQuestion(id, { regenerate: true });
    revalidatePath("/qa-knowledge-base");
    return NextResponse.json(result);
  } catch (error) {
    return createQaRouteErrorResponse(error, "Failed to regenerate answer.", 400);
  }
}
