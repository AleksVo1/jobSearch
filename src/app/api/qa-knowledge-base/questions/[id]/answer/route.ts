import { NextResponse } from "next/server";

import { createQaRouteErrorResponse } from "@/app/api/qa-knowledge-base/route-error";
import { isValidUuid } from "@/lib/utils";
import { getQaQuestionById } from "@/server/services/qa-knowledge-base-service";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    if (!isValidUuid(id)) {
      return NextResponse.json({ error: "Invalid question id." }, { status: 400 });
    }
    const question = await getQaQuestionById(id);

    if (!question) {
      return NextResponse.json({ error: "Question not found." }, { status: 404 });
    }

    return NextResponse.json({ answer: question.answer });
  } catch (error) {
    return createQaRouteErrorResponse(error, "Failed to load answer.");
  }
}
