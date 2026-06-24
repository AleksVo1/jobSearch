import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";

import { processQaQuestion } from "@/server/services/qa-knowledge-base-service";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const result = await processQaQuestion(id);
    revalidatePath("/qa-knowledge-base");
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to process question." },
      { status: 400 }
    );
  }
}
