import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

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
});

function revalidateQaPaths() {
  revalidatePath("/qa-knowledge-base");
}

export async function GET(request: NextRequest) {
  const parsed = querySchema.safeParse(
    Object.fromEntries(request.nextUrl.searchParams.entries())
  );

  const questions = await listQaQuestions({
    search: parsed.success ? parsed.data.search : undefined,
    status: parsed.success ? (parsed.data.status as never) : "all",
    category: parsed.success ? (parsed.data.category as never) : "all",
    level: parsed.success ? (parsed.data.level as never) : "all",
  });

  return NextResponse.json({ questions });
}

export async function PUT(request: NextRequest) {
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
}

export async function DELETE(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("id");

  if (!id) {
    return NextResponse.json({ error: "Question id is required." }, { status: 400 });
  }

  await deleteQaQuestion(id);
  revalidateQaPaths();
  return NextResponse.json({ success: true });
}
