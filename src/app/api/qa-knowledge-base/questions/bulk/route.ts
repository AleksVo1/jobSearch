import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";

import { createQaRouteErrorResponse } from "@/app/api/qa-knowledge-base/route-error";
import { qaBulkQuestionInputSchema } from "@/features/qa-knowledge-base/schemas";
import { bulkCreateQaQuestions } from "@/server/services/qa-knowledge-base-service";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = qaBulkQuestionInputSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }

    const summary = await bulkCreateQaQuestions(parsed.data);
    revalidatePath("/qa-knowledge-base");

    return NextResponse.json(summary);
  } catch (error) {
    return createQaRouteErrorResponse(error, "Failed to import questions.");
  }
}
