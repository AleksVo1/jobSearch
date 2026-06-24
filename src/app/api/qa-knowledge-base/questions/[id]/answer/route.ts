import { NextResponse } from "next/server";

import { getQaQuestionById } from "@/server/services/qa-knowledge-base-service";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const question = await getQaQuestionById(id);

  if (!question) {
    return NextResponse.json({ error: "Question not found." }, { status: 404 });
  }

  return NextResponse.json({ answer: question.answer });
}
