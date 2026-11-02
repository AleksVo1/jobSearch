import { z } from "zod";
import type { ResumeBuilderData } from "../resume-builder/types";

export const HR_SUBMISSION_VERSION = "hr-submission-v1";
export const HR_SUBMISSION_MAX_BYTES = 384 * 1024;
const fields = {
  selectedVacancyId: z.string().uuid().optional(),
  externalVacancy: z.object({ title: z.string().trim().min(2).max(200), companyName: z.string().trim().min(1).max(200), description: z.string().trim().min(40).max(20_000), url: z.string().url().max(1000).refine(value => /^https?:\/\//i.test(value)).optional() }).strict().optional(),
  resumeId: z.string().uuid().optional(), resumeBuilderDocumentId: z.string().uuid().optional(), resumeBuilderVersionId: z.string().uuid().optional(),
  language: z.enum(["uk", "en"]).default("uk"),
};
const valid = (value: { selectedVacancyId?: string; externalVacancy?: unknown; resumeId?: string; resumeBuilderDocumentId?: string; resumeBuilderVersionId?: string }) => Boolean(value.selectedVacancyId) !== Boolean(value.externalVacancy) && Boolean(value.resumeId) !== Boolean(value.resumeBuilderDocumentId) && (!value.resumeBuilderVersionId || !!value.resumeBuilderDocumentId);
export const submissionContextSchema = z.object(fields).strict().refine(valid);
export const submissionAnswerSchema = z.object({ question: z.string().min(3).max(3000).refine(value => value.trim().length >= 3), answer: z.string().min(1).max(6000).refine(value => value.trim().length > 0) }).strict();
export const captureSubmissionSchema = z.object({ ...fields, reviewHash: z.string().regex(/^[a-f0-9]{64}$/), requestId: z.string().uuid(), sentAt: z.string().datetime(), confirmed: z.literal(true), answers: z.array(submissionAnswerSchema).max(5) }).strict().refine(valid).refine(value => Date.parse(value.sentAt) <= Date.now() + 60_000, "Future submission");
export type SubmissionContextInput = z.infer<typeof submissionContextSchema>;
export type CaptureSubmissionInput = z.infer<typeof captureSubmissionSchema>;
export interface SubmissionResume {
  kind: "uploaded" | "builder"; id: string; title: string; versionId: string | null; hash: string; text: string;
  data: ResumeBuilderData | null; fileUrl: string | null; templateId: string | null;
}
export interface SubmissionVacancy { id: string | null; title: string; companyName: string; description: string; url: string | null; manual: boolean }
export interface HrSubmissionContext { reviewHash: string; resume: Omit<SubmissionResume, "data">; vacancy: SubmissionVacancy }
export interface HrSubmissionSnapshot {
  id: string; applicationId: string; version: string; sentAt: string; createdAt: string;
  vacancy: SubmissionVacancy; resume: SubmissionResume; answers: z.infer<typeof submissionAnswerSchema>[];
}
export type HrSubmissionView = Omit<HrSubmissionSnapshot, "resume"> & { resume: Omit<SubmissionResume, "data"> };
export function viewHrSubmission(snapshot: HrSubmissionSnapshot): HrSubmissionView {
  const { data: _data, ...resume } = snapshot.resume;
  void _data;
  return { ...snapshot, resume };
}
