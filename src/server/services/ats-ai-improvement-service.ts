import crypto from "node:crypto";

import { atsAiImprovementResultSchema } from "@/features/ats/schemas";
import type { AtsAiImprovementResult, AtsCheckResult } from "@/features/ats/types";
import { createAiOutput, getAiOutputByHash } from "@/server/services/ai-output-service";
import { getCurrentAtsCheckForResume, runAtsCheckForResume } from "@/server/services/ats-check-service";
import { generateResumeAtsImprovements } from "@/server/services/openai-service";
import { ensureResumeExtractedText, getResumeById } from "@/server/services/resume-service";
import { resolveOwnerKey } from "@/lib/auth/identity";

function buildInputHash(input: {
  resumeId: string;
  resumeUpdatedAt: Date;
  resumeText: string;
  atsCheck: AtsCheckResult;
}) {
  return crypto
    .createHash("sha256")
    .update(
      JSON.stringify({
        type: "resume_ats_improvements",
        promptVersion: "resume_ats_improvements_v2",
        resumeId: input.resumeId,
        resumeUpdatedAt: input.resumeUpdatedAt.toISOString(),
        resumeText: input.resumeText,
        atsCheck: input.atsCheck,
      })
    )
    .digest("hex");
}

export async function getResumeAtsImprovements(
  resumeId: string,
  ownerKey?: string
) {
  ownerKey = await resolveOwnerKey(ownerKey);
  const resume = await getResumeById(resumeId, ownerKey);

  if (!resume) {
    throw new Error("Resume not found.");
  }

  const atsCheck =
    (await getCurrentAtsCheckForResume(resumeId, ownerKey)) ??
    (await runAtsCheckForResume(resumeId, ownerKey));

  if (!atsCheck) {
    throw new Error("ATS check is not available for this resume.");
  }

  const resumeText = await ensureResumeExtractedText(resume);
  const inputHash = buildInputHash({
    resumeId: resume.id,
    resumeUpdatedAt: resume.updatedAt,
    resumeText,
    atsCheck,
  });

  const cached = await getAiOutputByHash("resume_ats_improvements", inputHash);
  const cachedResult = atsAiImprovementResultSchema.safeParse(cached?.output);

  if (cachedResult.success) {
    return cachedResult.data satisfies AtsAiImprovementResult;
  }

  const generated = await generateResumeAtsImprovements({
    resumeText,
    atsCheck,
  });

  await createAiOutput({
    type: "resume_ats_improvements",
    resumeId: resume.id,
    inputHash,
    model: generated.model,
    promptVersion: "resume_ats_improvements_v2",
    rawText: generated.rawText,
    output: generated.result as unknown as Record<string, unknown>,
  });

  return generated.result;
}
