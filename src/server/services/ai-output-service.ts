import { and, eq } from "drizzle-orm";

import { getDb } from "@/lib/db";
import { aiOutputs } from "@/lib/db/schema";

type AiOutputType = (typeof aiOutputs.$inferInsert)["type"];

function isMissingAiOutputsTableError(error: unknown) {
  if (!(error instanceof Error)) {
    return false;
  }

  return (
    error.message.includes('relation "ai_outputs" does not exist') ||
    error.message.includes("DATABASE_URL is not configured")
  );
}

export async function getAiOutputByHash(type: AiOutputType, inputHash: string) {
  const db = getDb();

  try {
    const [item] = await db
      .select()
      .from(aiOutputs)
      .where(and(eq(aiOutputs.type, type), eq(aiOutputs.inputHash, inputHash)))
      .limit(1);

    return item ?? null;
  } catch (error) {
    if (isMissingAiOutputsTableError(error)) {
      return null;
    }

    throw error;
  }
}

export async function createAiOutput(input: {
  type: AiOutputType;
  vacancyId?: string | null;
  resumeId?: string | null;
  inputHash: string;
  model: string;
  promptVersion?: string;
  rawText: string;
  output: Record<string, unknown>;
}) {
  const db = getDb();

  try {
    const [created] = await db
      .insert(aiOutputs)
      .values({
        type: input.type,
        status: "ready",
        vacancyId: input.vacancyId ?? null,
        resumeId: input.resumeId ?? null,
        inputHash: input.inputHash,
        model: input.model,
        promptVersion: input.promptVersion ?? "v1",
        rawText: input.rawText,
        output: input.output,
      })
      .onConflictDoNothing()
      .returning();

    if (created) {
      return created;
    }

    return getAiOutputByHash(input.type, input.inputHash);
  } catch (error) {
    if (isMissingAiOutputsTableError(error)) {
      return null;
    }

    throw error;
  }
}
