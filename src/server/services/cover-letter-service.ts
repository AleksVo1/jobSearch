import crypto from "node:crypto";

import { and, eq } from "drizzle-orm";

import { type CoverLetterResult, coverLetterResultSchema } from "@/features/ai/cover-letter";
import { validateCoverLetterPresentation } from "@/features/ai/cover-letter-grounding";
import { getDb } from "@/lib/db";
import { resolveOwnerKey } from "@/lib/auth/identity";
import { coverLetters, vacancies } from "@/lib/db/schema";
import {
  createAiOutput,
  getAiOutputByHash,
} from "@/server/services/ai-output-service";
import { generateCoverLetter } from "@/server/services/openai-service";
import {
  ensureResumeExtractedText,
  getActiveResume,
} from "@/server/services/resume-service";
import { getVacancyById } from "@/server/services/vacancy-query-service";

const COVER_LETTER_PROMPT_VERSION = "cover_letter_v10_prompt_contract";

function buildCoverLetterInputHash(input: {
  vacancy: typeof vacancies.$inferSelect;
  resumeId: string;
  resumeUpdatedAt: Date;
  resumeText: string;
  language: "en";
  promptVersion?: string;
}) {
  return crypto
    .createHash("sha256")
    .update(
      JSON.stringify({
        type: "cover_letter",
        promptVersion: input.promptVersion ?? COVER_LETTER_PROMPT_VERSION,
        vacancyId: input.vacancy.id,
        vacancyUpdatedAt: input.vacancy.updatedAt.toISOString(),
        vacancyTitle: input.vacancy.title,
        companyName: input.vacancy.companyName,
        vacancyDescription: input.vacancy.description,
        resumeId: input.resumeId,
        resumeUpdatedAt: input.resumeUpdatedAt.toISOString(),
        resumeText: input.resumeText,
        language: input.language,
      })
    )
    .digest("hex");
}

function isMissingCoverLettersTableError(error: unknown) {
  if (!(error instanceof Error)) {
    return false;
  }

  return (
    error.message.includes('relation "cover_letters" does not exist') ||
    error.message.includes("DATABASE_URL is not configured")
  );
}

function parseStoredCoverLetter(value: unknown) {
  const parsed = coverLetterResultSchema.safeParse(value);
  if (!parsed.success) return null;
  try {
    validateCoverLetterPresentation(parsed.data);
    return parsed.data;
  } catch {
    return null;
  }
}

async function getCoverLetterRecordByHash(inputHash: string, ownerKey?: string) {
  ownerKey = await resolveOwnerKey(ownerKey);
  const db = getDb();

  try {
    const [item] = await db
      .select()
      .from(coverLetters)
      .where(and(eq(coverLetters.ownerKey, ownerKey), eq(coverLetters.inputHash, inputHash)))
      .limit(1);

    return item ?? null;
  } catch (error) {
    if (isMissingCoverLettersTableError(error)) {
      return null;
    }

    throw error;
  }
}

async function saveGeneratedCoverLetter(input: {
  vacancyId: string;
  resumeId: string;
  aiOutputId?: string | null;
  inputHash: string;
  language: "en";
  content: string;
  ownerKey?: string;
}) {
  const db = getDb();
  const ownerKey = await resolveOwnerKey(input.ownerKey);

  try {
    const [created] = await db
      .insert(coverLetters)
      .values({
        ownerKey,
        vacancyId: input.vacancyId,
        resumeId: input.resumeId,
        aiOutputId: input.aiOutputId ?? null,
        inputHash: input.inputHash,
        language: input.language,
        status: "saved",
        content: input.content,
      })
      .onConflictDoNothing()
      .returning();

    if (created) {
      return created;
    }

    return getCoverLetterRecordByHash(input.inputHash, ownerKey);
  } catch (error) {
    if (isMissingCoverLettersTableError(error)) {
      return null;
    }

    throw error;
  }
}

export async function markCoverLetterCopied(id: string) {
  const db = getDb();

  try {
    const [updated] = await db
      .update(coverLetters)
      .set({
        status: "copied",
        copiedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(coverLetters.id, id))
      .returning();

    return updated ?? null;
  } catch (error) {
    if (isMissingCoverLettersTableError(error)) {
      return null;
    }

    throw error;
  }
}

export async function getCoverLetterForVacancy(
  vacancyId: string,
  options: { force?: boolean; variationHint?: string } = {}
) {
  const vacancy = await getVacancyById(vacancyId);

  if (!vacancy) {
    throw new Error("Vacancy not found.");
  }

  const activeResume = await getActiveResume();

  if (!activeResume) {
    throw new Error("Upload and activate a resume before generating a cover letter.");
  }

  const resumeText = await ensureResumeExtractedText(activeResume);
  if (vacancy.description.trim().length < 80) {
    throw new Error("The vacancy description is too short to write a specific reply. Add the full description first.");
  }
  const inputHash = buildCoverLetterInputHash({
    vacancy,
    resumeId: activeResume.id,
    resumeUpdatedAt: activeResume.updatedAt,
    resumeText,
    language: "en",
  });

  if (!options.force) {
    const cachedRecord = await getCoverLetterRecordByHash(inputHash);
    const cachedAiOutput = await getAiOutputByHash("cover_letter", inputHash);
    const cachedResult = parseStoredCoverLetter(cachedAiOutput?.output);

    if (cachedRecord && cachedResult) {
      return {
        cached: true,
        coverLetterId: cachedRecord.id,
        resumeId: activeResume.id,
        result: cachedResult,
      };
    }
  }

  const generated = await generateCoverLetter({
    resumeText,
    vacancyTitle: vacancy.title,
    companyName: vacancy.companyName,
    vacancyDescription: vacancy.description,
    variationHint: options.variationHint,
  });

  const aiOutput = options.force
    ? null
    : await createAiOutput({
        type: "cover_letter",
        vacancyId: vacancy.id,
        resumeId: activeResume.id,
        inputHash,
        promptVersion: COVER_LETTER_PROMPT_VERSION,
        model: generated.model,
        rawText: generated.rawText,
        output: generated.result as unknown as Record<string, unknown>,
      });

  const record = options.force
    ? null
    : await saveGeneratedCoverLetter({
        vacancyId: vacancy.id,
        resumeId: activeResume.id,
        aiOutputId: aiOutput?.id,
        inputHash,
        language: generated.result.language,
        content: generated.result.content,
      });

  return {
    cached: false,
    coverLetterId: record?.id ?? null,
    resumeId: activeResume.id,
    result: generated.result satisfies CoverLetterResult,
  };
}

export async function getCachedCoverLetterForVacancy(vacancyId: string) {
  const vacancy = await getVacancyById(vacancyId);
  const activeResume = await getActiveResume();

  if (!vacancy || !activeResume) {
    return null;
  }

  const resumeText = await ensureResumeExtractedText(activeResume);

  if (!resumeText) {
    return null;
  }

  const inputHash = buildCoverLetterInputHash({
    vacancy,
    resumeId: activeResume.id,
    resumeUpdatedAt: activeResume.updatedAt,
    resumeText,
    language: "en",
  });

  const [record, cachedAiOutput] = await Promise.all([
    getCoverLetterRecordByHash(inputHash),
    getAiOutputByHash("cover_letter", inputHash),
  ]);
  const result = parseStoredCoverLetter(cachedAiOutput?.output);

  if (!record || !result) {
    return null;
  }

  return {
    coverLetterId: record.id,
    result,
  };
}
