export const resumeFileTypes = ["pdf"] as const;

export type ResumeFileType = (typeof resumeFileTypes)[number];

export interface ResumeUploadResult {
  success: boolean;
  message: string;
}
