import { guardApiRoute } from "@/lib/security/api-guard";
import { NextRequest, NextResponse } from "next/server";

import { createQaRouteErrorResponse } from "@/app/api/qa-knowledge-base/route-error";
import { generateQaInterviewDistractors } from "@/server/services/openai-service";
import { getQaQuestionById } from "@/server/services/qa-knowledge-base-service";

export const maxDuration = 60;

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const guardResponse = await guardApiRoute(request, { bucket: "ai:qa-quiz-options", limit: 30, windowMs: 60000, requireAuthIfConfigured: false });
  if (guardResponse) return guardResponse;

  try {
    const { id } = await params;
    const question = await getQaQuestionById(id);
    if (!question?.answer) return NextResponse.json({ error: "Question with an answer was not found." }, { status: 404 });
    const generated = await generateQaInterviewDistractors({
      question: question.question,
      correctAnswer: question.answer.shortAnswer,
      commonMistakes: question.answer.commonMistakes,
      language: question.language,
      level: question.level,
    });
    return NextResponse.json({ distractors: generated.result.distractors });
  } catch (error) {
    return createQaRouteErrorResponse(error, "Failed to generate answer options.");
  }
}
