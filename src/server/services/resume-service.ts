import { desc, eq } from "drizzle-orm";

import { getDb } from "@/lib/db";
import { resumes } from "@/lib/db/schema";
import { extractTextFromPdfBuffer } from "@/server/services/pdf-resume-extraction";

const DEFAULT_OWNER_KEY = "default";

function isMissingResumesTableError(error: unknown) {
  if (!(error instanceof Error)) {
    return false;
  }

  return (
    error.message.includes('relation "resumes" does not exist') ||
    error.message.includes("DATABASE_URL is not configured")
  );
}

export async function listResumes(ownerKey = DEFAULT_OWNER_KEY) {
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
  fileUrl: string;
  fileSizeBytes: number;
  extractedText: string;
  ownerKey?: string;
}) {
  const db = getDb();
  const ownerKey = input.ownerKey ?? DEFAULT_OWNER_KEY;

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
          fileType: "pdf",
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

export async function getActiveResume(ownerKey = DEFAULT_OWNER_KEY) {
  const items = await listResumes(ownerKey);
  return items.find((item) => item.isActive) ?? null;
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
  const extractedText = await extractTextFromPdfBuffer(Buffer.from(arrayBuffer));

  await updateResumeExtractedText(resume.id, extractedText);

  return extractedText;
}
