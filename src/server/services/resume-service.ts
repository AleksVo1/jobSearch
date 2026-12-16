import { and, desc, eq } from "drizzle-orm";
import { cache } from "react";

import type { ResumeFileType } from "@/features/resume/types";
import { getDb } from "@/lib/db";
import { resumes } from "@/lib/db/schema";
import { extractTextFromResumeBuffer } from "@/server/services/resume-text-extractor-service";
import { resolveOwnerKey } from "@/lib/auth/identity";

function isMissingResumesTableError(error: unknown) {
  if (!(error instanceof Error)) {
    return false;
  }

  return (
    error.message.includes('relation "resumes" does not exist') ||
    error.message.includes("DATABASE_URL is not configured")
  );
}

export async function listResumes(ownerKey?: string) {
  ownerKey = await resolveOwnerKey(ownerKey);
  const db = getDb();

  try {
    return await db
      .select()
      .from(resumes)
      .where(eq(resumes.ownerKey, ownerKey))
      .orderBy(desc(resumes.createdAt))
      .limit(20);
  } catch (error) {
    if (isMissingResumesTableError(error)) {
      return [];
    }

    throw error;
  }
}

export async function saveUploadedResume(input: {
  fileName: string;
  fileType: ResumeFileType;
  fileUrl: string;
  fileSizeBytes: number;
  extractedText: string;
  ownerKey?: string;
}) {
  const db = getDb();
  const ownerKey = await resolveOwnerKey(input.ownerKey);

  try {
    return await db.transaction(async (tx) => {
      await tx
        .update(resumes)
        .set({
          isActive: false,
          updatedAt: new Date(),
        })
        .where(eq(resumes.ownerKey, ownerKey));

      const [created] = await tx
        .insert(resumes)
        .values({
          ownerKey,
          fileName: input.fileName,
          fileType: input.fileType,
          fileUrl: input.fileUrl,
          fileSizeBytes: input.fileSizeBytes,
          extractedText: input.extractedText,
          detectedSkills: [],
          isActive: true,
        })
        .returning();

      return created;
    });
  } catch (error) {
    if (isMissingResumesTableError(error)) {
      return null;
    }

    throw error;
  }
}

export const getActiveResume = cache(async (requestedOwnerKey?: string) => {
  const ownerKey = await resolveOwnerKey(requestedOwnerKey);
  const db = getDb();
  try {
    const [resume] = await db.select().from(resumes).where(and(eq(resumes.ownerKey, ownerKey), eq(resumes.isActive, true))).limit(1);
    return resume ?? null;
  } catch (error) {
    if (isMissingResumesTableError(error)) return null;
    throw error;
  }
});

export const hasActiveResume = cache(async (requestedOwnerKey?: string) => {
  const ownerKey = await resolveOwnerKey(requestedOwnerKey);
  try {
    const [resume] = await getDb().select({ id: resumes.id }).from(resumes).where(and(eq(resumes.ownerKey, ownerKey), eq(resumes.isActive, true))).limit(1);
    return Boolean(resume);
  } catch (error) {
    if (isMissingResumesTableError(error)) return false;
    throw error;
  }
});

export async function getResumeById(id: string, ownerKey?: string) {
  ownerKey = await resolveOwnerKey(ownerKey);
  const db = getDb();

  try {
    const [resume] = await db
      .select()
      .from(resumes)
      .where(eq(resumes.id, id))
      .limit(1);

    if (!resume || resume.ownerKey !== ownerKey) {
      return null;
    }

    return resume;
  } catch (error) {
    if (isMissingResumesTableError(error)) {
      return null;
    }

    throw error;
  }
}

export async function updateResumeExtractedText(
  id: string,
  extractedText: string,
  ownerKey?: string
) {
  ownerKey = await resolveOwnerKey(ownerKey);
  const db = getDb();

  try {
    const [updated] = await db
      .update(resumes)
      .set({
        extractedText,
        updatedAt: new Date(),
      })
      .where(and(eq(resumes.id, id), eq(resumes.ownerKey, ownerKey)))
      .returning();

    return updated ?? null;
  } catch (error) {
    if (isMissingResumesTableError(error)) {
      return null;
    }

    throw error;
  }
}

export async function ensureResumeWithExtractedText(
  resume: typeof resumes.$inferSelect,
  { requirePersisted = false } = {}
) {
  if (resume.extractedText?.trim()) {
    return { ...resume, extractedText: resume.extractedText };
  }

  const response = await fetch(resume.fileUrl, {
    signal: AbortSignal.timeout(15_000),
  });

  if (!response.ok) {
    throw new Error("Failed to download the active resume PDF.");
  }

  const arrayBuffer = await response.arrayBuffer();
  const extractedText = await extractTextFromResumeBuffer(
    Buffer.from(arrayBuffer),
    resume.fileType
  );

  const updated = await updateResumeExtractedText(resume.id, extractedText, resume.ownerKey);
  if (!updated && requirePersisted) {
    throw new Error("Could not save the extracted resume text.");
  }
  return { ...(updated ?? resume), extractedText };
}

export async function ensureResumeExtractedText(resume: typeof resumes.$inferSelect) {
  return (await ensureResumeWithExtractedText(resume)).extractedText;
}
