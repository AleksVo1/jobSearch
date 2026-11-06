import crypto from "node:crypto";

import { and, eq, inArray } from "drizzle-orm";

import {
  type ResumeMatchResult,
  resumeMatchResultSchema,
} from "@/features/ai/resume-match";
import { getDb } from "@/lib/db";
import { aiOutputs, vacancies } from "@/lib/db/schema";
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
  const promptVersion = "resume_match_v3";

  return crypto
    .createHash("sha256")
    .update(
      JSON.stringify({
        type: "resume_match",
        promptVersion,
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

function isMissingAiOutputsTableError(error: unknown) {
  return error instanceof Error && error.message.includes('relation "ai_outputs" does not exist');
}

export async function getResumeMatchForVacancyUsingResume(
  vacancyId: string,
  resume: NonNullable<Awaited<ReturnType<typeof getActiveResume>>>
) {
  const vacancy = await getVacancyById(vacancyId);

  if (!vacancy) {
    throw new Error("Vacancy not found.");
  }

  const resumeText = await ensureResumeExtractedText(resume);
  const inputHash = buildResumeMatchInputHash({
    vacancy,
    resumeId: resume.id,
    resumeUpdatedAt: resume.updatedAt,
    resumeText,
  });

  const cached = await getAiOutputByHash("resume_match", inputHash);
  const cachedResult = parseStoredResumeMatch(cached?.output);

  if (cached && cachedResult) {
    return {
      cached: true,
      resumeId: resume.id,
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
    resumeId: resume.id,
    inputHash,
    model: generated.model,
    promptVersion: "resume_match_v3",
    rawText: generated.rawText,
    output: generated.result as unknown as Record<string, unknown>,
  });

  return {
    cached: false,
    resumeId: resume.id,
    result: generated.result satisfies ResumeMatchResult,
  };
}

export async function getResumeMatchForVacancy(vacancyId: string) {
  const activeResume = await getActiveResume();

  if (!activeResume) {
    throw new Error("Upload and activate a resume before comparing.");
  }

  return getResumeMatchForVacancyUsingResume(vacancyId, activeResume);
}

export async function getCachedResumeMatchForVacancy(vacancyId: string) {
  const vacancy = await getVacancyById(vacancyId);
  const activeResume = await getActiveResume();

  if (!vacancy || !activeResume) {
    return null;
  }

  const resumeText = (await ensureResumeExtractedText(activeResume)).trim();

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

export async function listCachedResumeMatchesForVacancies(
  vacancyList: Array<typeof vacancies.$inferSelect>
) {
  if (vacancyList.length === 0) {
    return new Map<string, ResumeMatchResult>();
  }

  const activeResume = await getActiveResume();
  if (!activeResume) {
    return new Map<string, ResumeMatchResult>();
  }

  const resumeText = (await ensureResumeExtractedText(activeResume)).trim();
  if (!resumeText) {
    return new Map<string, ResumeMatchResult>();
  }

  const db = getDb();
  const vacancyHashes = vacancyList.map((vacancy) => ({
    vacancyId: vacancy.id,
    inputHash: buildResumeMatchInputHash({
      vacancy,
      resumeId: activeResume.id,
      resumeUpdatedAt: activeResume.updatedAt,
      resumeText,
    }),
  }));

  try {
    const rows = await db
      .select({
        inputHash: aiOutputs.inputHash,
        output: aiOutputs.output,
      })
      .from(aiOutputs)
      .where(
        and(
          eq(aiOutputs.type, "resume_match"),
          inArray(
            aiOutputs.inputHash,
            vacancyHashes.map((item) => item.inputHash)
          )
        )
      );

    const results = new Map<string, ResumeMatchResult>();
    const rowMap = new Map(rows.map((row) => [row.inputHash, row.output]));

    for (const item of vacancyHashes) {
      const parsed = parseStoredResumeMatch(rowMap.get(item.inputHash));
      if (parsed) {
        results.set(item.vacancyId, parsed);
      }
    }

    return results;
  } catch (error) {
    if (isMissingAiOutputsTableError(error)) {
      return new Map<string, ResumeMatchResult>();
    }

    throw error;
  }
}
