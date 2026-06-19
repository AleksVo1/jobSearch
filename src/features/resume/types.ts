export const resumeFileTypes = ["pdf", "docx", "txt"] as const;

export type ResumeFileType = (typeof resumeFileTypes)[number];

export interface ResumeUploadResult {
  success: boolean;
  message: string;
}

export function getResumeFileTypeFromName(fileName: string): ResumeFileType | null {
  const normalized = fileName.trim().toLowerCase();

  if (normalized.endsWith(".pdf")) {
    return "pdf";
  }

  if (normalized.endsWith(".docx")) {
    return "docx";
  }

  if (normalized.endsWith(".txt")) {
    return "txt";
  }

  return null;
}
