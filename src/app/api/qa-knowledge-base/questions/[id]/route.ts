import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";

import { createQaRouteErrorResponse } from "@/app/api/qa-knowledge-base/route-error";
import { qaQuestionUpdateSchema } from "@/features/qa-knowledge-base/schemas";
import { guardApiRoute } from "@/lib/security/api-guard";
import { isValidUuid } from "@/lib/utils";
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
    if (!isValidUuid(id)) {
      return NextResponse.json({ error: "Invalid question id." }, { status: 400 });
    }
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
  const guardResponse = await guardApiRoute(request, {
    bucket: "qa-knowledge-base/questions:write",
    limit: 60,
    windowMs: 60_000,
    requireAuthIfConfigured: true,
  });
  if (guardResponse) return guardResponse;

  try {
    const { id } = await params;
    if (!isValidUuid(id)) {
      return NextResponse.json({ error: "Invalid question id." }, { status: 400 });
    }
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
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const guardResponse = await guardApiRoute(request, {
    bucket: "qa-knowledge-base/questions:write",
    limit: 60,
    windowMs: 60_000,
    requireAuthIfConfigured: true,
  });
  if (guardResponse) return guardResponse;

  try {
    const { id } = await params;
    if (!isValidUuid(id)) {
      return NextResponse.json({ error: "Invalid question id." }, { status: 400 });
    }
    await deleteQaQuestion(id);
    revalidatePath("/qa-knowledge-base");
    return NextResponse.json({ success: true });
  } catch (error) {
    return createQaRouteErrorResponse(error, "Failed to delete question.");
  }
}
