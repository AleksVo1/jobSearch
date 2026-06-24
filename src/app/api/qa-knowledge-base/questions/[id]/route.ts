import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";

import { createQaRouteErrorResponse } from "@/app/api/qa-knowledge-base/route-error";
import { qaQuestionUpdateSchema } from "@/features/qa-knowledge-base/schemas";
import {
  deleteQaQuestion,
  getQaQuestionById,
  updateQaQuestion,
} from "@/server/services/qa-knowledge-base-service";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const question = await getQaQuestionById(id);

    if (!question) {
      return NextResponse.json({ error: "Question not found." }, { status: 404 });
    }

    return NextResponse.json({ question });
  } catch (error) {
    return createQaRouteErrorResponse(error, "Failed to load question.");
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json().catch(() => null);
    const parsed = qaQuestionUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }

    const updated = await updateQaQuestion(id, parsed.data);

    if (!updated) {
      return NextResponse.json({ error: "Question not found." }, { status: 404 });
    }

    revalidatePath("/qa-knowledge-base");
    return NextResponse.json({ success: true });
  } catch (error) {
    return createQaRouteErrorResponse(error, "Failed to update question.");
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await deleteQaQuestion(id);
    revalidatePath("/qa-knowledge-base");
    return NextResponse.json({ success: true });
  } catch (error) {
    return createQaRouteErrorResponse(error, "Failed to delete question.");
  }
}
