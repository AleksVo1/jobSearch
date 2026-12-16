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
  ensureResumeWithExtractedText,
  getActiveResume,
} from "@/server/services/resume-service";
import { getActiveResumeBuilderDocument } from "@/server/services/resume-builder-service";
import { flattenResumeBuilderText } from "@/server/services/resume-builder-ats-service";
import { getVacancyById } from "@/server/services/vacancy-query-service";

export type ResumeMatchSource = {
  kind: "uploaded" | "builder";
  id: string;
  title: string;
};

type ResolvedResumeMatchSource = ResumeMatchSource & {
  updatedAt: Date | string;
  text: string;
  storedResumeId: string | null;
};

function buildResumeMatchInputHash(input: {
  vacancy: Pick<typeof vacancies.$inferSelect, "id" | "updatedAt" | "title" | "companyName" | "description"> & { itDomain?: string | null; matchDescription?: string };
  source: ResolvedResumeMatchSource;
}) {
  const promptVersion = "resume_match_v5";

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
        itDomain: input.vacancy.itDomain,
        vacancyDescription: input.vacancy.matchDescription ?? input.vacancy.description,
        source: {
          kind: input.source.kind,
          id: input.source.id,
          title: input.source.title,
          updatedAt: new Date(input.source.updatedAt).toISOString(),
          text: input.source.text,
        },
      })
    )
    .digest("hex");
}

async function resolveActiveResumeMatchSource({ extract = true } = {}): Promise<ResolvedResumeMatchSource | null> {
  const builder = await getActiveResumeBuilderDocument();

  if (builder?.activeVersion) {
    const text = flattenResumeBuilderText(builder.activeVersion.data).trim();
    if (text) {
      return {
        kind: "builder",
        id: builder.document.id,
        title: builder.document.title,
        updatedAt: builder.activeVersion.updatedAt,
        text,
        storedResumeId: null,
      };
    }
  }

  const resume = await getActiveResume();
  if (!resume) return null;

  return resolveUploadedResumeMatchSource(resume, extract);
}

async function resolveUploadedResumeMatchSource(
  resume: NonNullable<Awaited<ReturnType<typeof getActiveResume>>>,
  extract = true
): Promise<ResolvedResumeMatchSource> {
  const document = extract ? await ensureResumeWithExtractedText(resume) : resume;
  return {
    kind: "uploaded",
    id: document.id,
    title: document.fileName,
    updatedAt: document.updatedAt,
    text: document.extractedText?.trim() ?? "",
    storedResumeId: document.id,
  };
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
  const source = await resolveUploadedResumeMatchSource(resume);

  return getResumeMatchForVacancyUsingSource(vacancyId, source);
}

async function getResumeMatchForVacancyUsingSource(
  vacancyId: string,
  source: ResolvedResumeMatchSource
) {
  const vacancy = await getVacancyById(vacancyId);

  if (!vacancy) {
    throw new Error("Vacancy not found.");
  }

  const inputHash = buildResumeMatchInputHash({
    vacancy,
    source,
  });

  const cached = await getAiOutputByHash("resume_match", inputHash);
  const cachedResult = parseStoredResumeMatch(cached?.output);

  if (cached && cachedResult) {
    return {
      cached: true,
      resumeId: source.storedResumeId,
      source: { kind: source.kind, id: source.id, title: source.title },
      result: cachedResult,
    };
  }

  const generated = await generateResumeMatch({
    resumeText: source.text,
    vacancyTitle: vacancy.title,
    companyName: vacancy.companyName,
    vacancyDescription: vacancy.description,
    itDomain: vacancy.itDomain,
  });

  await createAiOutput({
    type: "resume_match",
    vacancyId: vacancy.id,
    resumeId: source.storedResumeId,
    inputHash,
    model: generated.model,
    promptVersion: "resume_match_v5",
    rawText: generated.rawText,
    output: generated.result as unknown as Record<string, unknown>,
  });

  return {
    cached: false,
    resumeId: source.storedResumeId,
    source: { kind: source.kind, id: source.id, title: source.title },
    result: generated.result satisfies ResumeMatchResult,
  };
}

export async function getResumeMatchForVacancy(vacancyId: string) {
  const source = await resolveActiveResumeMatchSource();

  if (!source || !source.text) {
    throw new Error("Upload a resume or select a Resume Builder draft before comparing.");
  }

  return getResumeMatchForVacancyUsingSource(vacancyId, source);
}

export async function getCachedResumeMatchForVacancy(vacancy: typeof vacancies.$inferSelect) {
  const resolved = await resolveActiveResumeMatchSource({ extract: false });
  const source = resolved
    ? { kind: resolved.kind, id: resolved.id, title: resolved.title }
    : null;
  if (!resolved?.text) {
    return { source, result: null };
  }

  const inputHash = buildResumeMatchInputHash({ vacancy, source: resolved });
  const cached = await getAiOutputByHash("resume_match", inputHash);

  return { source, result: parseStoredResumeMatch(cached?.output) };
}

export async function listCachedResumeMatchesForVacancies(
  vacancyList: Array<Pick<typeof vacancies.$inferSelect, "id" | "updatedAt" | "title" | "companyName" | "description"> & { itDomain?: string | null; matchDescription?: string }>
) {
  if (vacancyList.length === 0) {
    return new Map<string, ResumeMatchResult>();
  }

  const source = await resolveActiveResumeMatchSource();
  if (!source?.text) {
    return new Map<string, ResumeMatchResult>();
  }

  const db = getDb();
  const vacancyHashes = vacancyList.map((vacancy) => ({
    vacancyId: vacancy.id,
    inputHash: buildResumeMatchInputHash({
      vacancy,
      source,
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
