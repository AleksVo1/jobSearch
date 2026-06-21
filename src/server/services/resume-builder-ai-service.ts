import crypto from "node:crypto";

import { resumeBuilderAiSuggestionsSchema } from "@/features/resume-builder/ai";
import type { AtsCheckResult } from "@/features/ats/types";
import type { ResumeBuilderData } from "@/features/resume-builder/types";
import { createAiOutput, getAiOutputByHash } from "@/server/services/ai-output-service";
import { runAtsCheckForResumeBuilder } from "@/server/services/resume-builder-ats-service";
import { generateResumeBuilderAiSuggestions } from "@/server/services/openai-service";

export async function getResumeBuilderAiSuggestions(input: {
  documentId: string;
  builderData: ResumeBuilderData;
  atsCheck?: AtsCheckResult | null;
}) {
  const promptVersion = "resume_builder_ai_suggestions_v3";
  const atsCheck =
    input.atsCheck ??
    runAtsCheckForResumeBuilder({
      documentId: input.documentId,
      data: input.builderData,
    });

  const inputHash = crypto
    .createHash("sha256")
    .update(
      JSON.stringify({
        type: "resume_ats_improvements",
        promptVersion,
        documentId: input.documentId,
        builderData: input.builderData,
        atsCheck,
      })
    )
    .digest("hex");

  const cached = await getAiOutputByHash("resume_ats_improvements", inputHash);
  const cachedResult = resumeBuilderAiSuggestionsSchema.safeParse(cached?.output);

  if (cachedResult.success) {
    return cachedResult.data;
  }

  const generated = await generateResumeBuilderAiSuggestions({
    builderData: input.builderData,
    atsCheck,
  });

  await createAiOutput({
    type: "resume_ats_improvements",
    inputHash,
    model: generated.model,
    promptVersion,
    rawText: generated.rawText,
    output: generated.result as unknown as Record<string, unknown>,
  });

  return generated.result;
}
