import crypto from "node:crypto";

import {
  type ResumeMatchResult,
  resumeMatchResultSchema,
} from "@/features/ai/resume-match";
import { vacancies } from "@/lib/db/schema";
import {
  createAiOutput,
  getAiOutputByHash,
} from "@/server/services/ai-output-service";
import { generateResumeMatch } from "@/server/services/openai-service";
import {
  ensureResumeExtractedText,
  getActiveResume,
} from "@/server/services/resume-service";
import { getVacancyById } from "@/server/services/vacancy-query-service";

function buildResumeMatchInputHash(input: {
  vacancy: typeof vacancies.$inferSelect;
  resumeId: string;
  resumeUpdatedAt: Date;
  resumeText: string;
}) {
  return crypto
    .createHash("sha256")
    .update(
      JSON.stringify({
        type: "resume_match",
        vacancyId: input.vacancy.id,
        vacancyUpdatedAt: input.vacancy.updatedAt.toISOString(),
        vacancyTitle: input.vacancy.title,
        companyName: input.vacancy.companyName,
        vacancyDescription: input.vacancy.description,
        resumeId: input.resumeId,
        resumeUpdatedAt: input.resumeUpdatedAt.toISOString(),
        resumeText: input.resumeText,
      })
    )
    .digest("hex");
}

function parseStoredResumeMatch(value: unknown) {
  const parsed = resumeMatchResultSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export async function getResumeMatchForVacancy(vacancyId: string) {
  const vacancy = await getVacancyById(vacancyId);

  if (!vacancy) {
    throw new Error("Vacancy not found.");
  }

  const activeResume = await getActiveResume();

  if (!activeResume) {
    throw new Error("Upload and activate a resume before comparing.");
  }

  const resumeText = await ensureResumeExtractedText(activeResume);
  const inputHash = buildResumeMatchInputHash({
    vacancy,
    resumeId: activeResume.id,
    resumeUpdatedAt: activeResume.updatedAt,
    resumeText,
  });

  const cached = await getAiOutputByHash("resume_match", inputHash);
  const cachedResult = parseStoredResumeMatch(cached?.output);

  if (cached && cachedResult) {
    return {
      cached: true,
      resumeId: activeResume.id,
      result: cachedResult,
    };
  }

  const generated = await generateResumeMatch({
    resumeText,
    vacancyTitle: vacancy.title,
    companyName: vacancy.companyName,
    vacancyDescription: vacancy.description,
  });

  await createAiOutput({
    type: "resume_match",
    vacancyId: vacancy.id,
    resumeId: activeResume.id,
    inputHash,
    model: generated.model,
    rawText: generated.rawText,
    output: generated.result as unknown as Record<string, unknown>,
  });

  return {
    cached: false,
    resumeId: activeResume.id,
    result: generated.result satisfies ResumeMatchResult,
  };
}

export async function getCachedResumeMatchForVacancy(vacancyId: string) {
  const vacancy = await getVacancyById(vacancyId);
  const activeResume = await getActiveResume();

  if (!vacancy || !activeResume) {
    return null;
  }

  const resumeText = activeResume.extractedText?.trim();

  if (!resumeText) {
    return null;
  }

  const inputHash = buildResumeMatchInputHash({
    vacancy,
    resumeId: activeResume.id,
    resumeUpdatedAt: activeResume.updatedAt,
    resumeText,
  });

  const cached = await getAiOutputByHash("resume_match", inputHash);

  return parseStoredResumeMatch(cached?.output);
}
