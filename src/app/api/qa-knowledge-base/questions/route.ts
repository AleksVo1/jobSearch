import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createQaRouteErrorResponse } from "@/app/api/qa-knowledge-base/route-error";
import { qaQuestionUpdateSchema } from "@/features/qa-knowledge-base/schemas";
import {
  deleteQaQuestion,
  listQaQuestions,
  updateQaQuestion,
} from "@/server/services/qa-knowledge-base-service";

const querySchema = z.object({
  search: z.string().optional(),
  status: z.string().optional(),
  category: z.string().optional(),
  level: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  offset: z.coerce.number().int().min(0).optional(),
});

function revalidateQaPaths() {
  revalidatePath("/qa-knowledge-base");
}

export async function GET(request: NextRequest) {
  try {
    const parsed = querySchema.safeParse(
      Object.fromEntries(request.nextUrl.searchParams.entries())
    );

    const result = await listQaQuestions({
      search: parsed.success ? parsed.data.search : undefined,
      status: parsed.success ? (parsed.data.status as never) : "all",
      category: parsed.success ? (parsed.data.category as never) : "all",
      level: parsed.success ? (parsed.data.level as never) : "all",
      limit: parsed.success ? parsed.data.limit : undefined,
      offset: parsed.success ? parsed.data.offset : undefined,
    });

    return NextResponse.json({ questions: result.questions, total: result.total, counts: result.counts, hasMore: (parsed.success ? parsed.data.offset ?? 0 : 0) + result.questions.length < result.total });
  } catch (error) {
    return createQaRouteErrorResponse(error, "Failed to load questions.");
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const id = request.nextUrl.searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "Question id is required." }, { status: 400 });
    }

    const parsed = qaQuestionUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }

    const updated = await updateQaQuestion(id, parsed.data);

    if (!updated) {
      return NextResponse.json({ error: "Question not found." }, { status: 404 });
    }

    revalidateQaPaths();
    return NextResponse.json({ success: true });
  } catch (error) {
    return createQaRouteErrorResponse(error, "Failed to update question.");
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const id = request.nextUrl.searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "Question id is required." }, { status: 400 });
    }

    await deleteQaQuestion(id);
    revalidateQaPaths();
    return NextResponse.json({ success: true });
  } catch (error) {
    return createQaRouteErrorResponse(error, "Failed to delete question.");
  }
}
