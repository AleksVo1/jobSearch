import { desc, eq } from "drizzle-orm";

import type { ResumeFileType } from "@/features/resume/types";
import { getDb } from "@/lib/db";
import { resumes } from "@/lib/db/schema";
import { resolveOwnerKey } from "@/server/services/owner-key-service";
import { extractTextFromResumeBuffer } from "@/server/services/resume-text-extractor-service";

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
  const db = getDb();
  const resolvedOwnerKey = await resolveOwnerKey(ownerKey);

  try {
    return await db
      .select()
      .from(resumes)
      .where(eq(resumes.ownerKey, resolvedOwnerKey))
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
  const resolvedOwnerKey = await resolveOwnerKey(input.ownerKey);

  try {
    return await db.transaction(async (tx) => {
      await tx
        .update(resumes)
        .set({
          isActive: false,
          updatedAt: new Date(),
        })
        .where(eq(resumes.ownerKey, resolvedOwnerKey));

      const [created] = await tx
        .insert(resumes)
        .values({
          ownerKey: resolvedOwnerKey,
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

export async function getActiveResume(ownerKey?: string) {
  const items = await listResumes(ownerKey);
  return items.find((item) => item.isActive) ?? null;
}

export async function getResumeById(id: string, ownerKey?: string) {
  const db = getDb();
  const resolvedOwnerKey = await resolveOwnerKey(ownerKey);

  try {
    const [resume] = await db
      .select()
      .from(resumes)
      .where(eq(resumes.id, id))
      .limit(1);

    if (!resume || resume.ownerKey !== resolvedOwnerKey) {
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
  extractedText: string
) {
  const db = getDb();

  try {
    const [updated] = await db
      .update(resumes)
      .set({
        extractedText,
        updatedAt: new Date(),
      })
      .where(eq(resumes.id, id))
      .returning();

    return updated ?? null;
  } catch (error) {
    if (isMissingResumesTableError(error)) {
      return null;
    }

    throw error;
  }
}

export async function ensureResumeExtractedText(
  resume: typeof resumes.$inferSelect
) {
  if (resume.extractedText?.trim()) {
    return resume.extractedText;
  }

  const response = await fetch(resume.fileUrl);

  if (!response.ok) {
    throw new Error("Failed to download the active resume PDF.");
  }

  const arrayBuffer = await response.arrayBuffer();
  const extractedText = await extractTextFromResumeBuffer(
    Buffer.from(arrayBuffer),
    resume.fileType
  );

  await updateResumeExtractedText(resume.id, extractedText);

  return extractedText;
}
