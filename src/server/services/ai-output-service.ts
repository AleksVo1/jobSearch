import { and, eq } from "drizzle-orm";

import { getDb } from "@/lib/db";
import { aiOutputs } from "@/lib/db/schema";

type AiOutputType = "vacancy_summary" | "resume_match" | "cover_letter" | "resume_ats_improvements";

function getErrorChain(error: unknown) {
  const chain: unknown[] = [];
  let current = error;

  while (current) {
    chain.push(current);

    if (
      typeof current === "object" &&
      current !== null &&
      "cause" in current
    ) {
      current = (current as { cause?: unknown }).cause;
      continue;
    }

    break;
  }

  return chain;
}

function isMissingAiOutputsTableError(error: unknown) {
  return getErrorChain(error).some((item) => {
    if (!(item instanceof Error)) {
      return false;
    }

    const errorWithCode = item as Error & { code?: unknown };

    return (
      item.message.includes('relation "ai_outputs" does not exist') ||
      item.message.includes("DATABASE_URL is not configured") ||
      errorWithCode.code === "42P01"
    );
  });
}

function isUnsupportedAiOutputTypeError(error: unknown) {
  return getErrorChain(error).some((item) => {
    if (!(item instanceof Error)) {
      return false;
    }

    const errorWithCode = item as Error & { code?: unknown };

    return (
      item.message.includes("invalid input value for enum") ||
      errorWithCode.code === "22P02"
    );
  });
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
    if (
      isMissingAiOutputsTableError(error) ||
      isUnsupportedAiOutputTypeError(error)
    ) {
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
    if (
      isMissingAiOutputsTableError(error) ||
      isUnsupportedAiOutputTypeError(error)
    ) {
      return null;
    }

    throw error;
  }
}
