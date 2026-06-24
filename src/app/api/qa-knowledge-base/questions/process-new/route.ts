import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";

import { processNewQaQuestions } from "@/server/services/qa-knowledge-base-service";

export async function POST() {
  const result = await processNewQaQuestions();
  revalidatePath("/qa-knowledge-base");

  return NextResponse.json(result);
}
