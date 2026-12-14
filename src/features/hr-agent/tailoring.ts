import { z } from "zod";
import type { ResumeBuilderData } from "../resume-builder/types";
import type { HrActiveSkill } from "./hr-skills";

// Old previews must be regenerated under the current evidence checks.
export const HR_TAILOR_VERSION = "hr-tailor-v5";
const selection = {
  selectedVacancyId: z.string().uuid().optional(), externalVacancyText: z.string().trim().min(40).max(20_000).optional(),
  resumeId: z.string().uuid().optional(), resumeBuilderDocumentId: z.string().uuid().optional(), language: z.enum(["uk", "en"]).default("uk"),
};
const validSelection = (value: { selectedVacancyId?: string; externalVacancyText?: string; resumeId?: string; resumeBuilderDocumentId?: string }) => Boolean(value.selectedVacancyId) !== Boolean(value.externalVacancyText) && !(value.resumeId && value.resumeBuilderDocumentId);
export const hrTailorContextInputSchema = z.object(selection).strict().refine(validSelection);
export const hrTailorInputSchema = z.object({ ...selection, sourceHash: z.string().regex(/^[a-f0-9]{64}$/), draftLanguage: z.enum(["uk", "en"]), experienceId: z.string().min(1).max(100), bulletIndices: z.array(z.number().int().min(0).max(500)).min(1).max(3), includeSummary: z.boolean(), caseLinks: z.array(z.object({ bulletIndex: z.number().int().min(0).max(500), caseId: z.string().uuid(), confirmed: z.literal(true) }).strict()).max(3).default([]) }).strict().refine(validSelection).refine(value => new Set(value.bulletIndices).size === value.bulletIndices.length && new Set(value.caseLinks.map(item => item.bulletIndex)).size === value.caseLinks.length && value.caseLinks.every(item => value.bulletIndices.includes(item.bulletIndex)));
export const hrTailorApplySchema = z.object({ previewId: z.string().uuid(), itemIds: z.array(z.string().regex(/^(?:summary|bullet_\d+)$/)).min(1).max(4), language: z.enum(["uk", "en"]).default("uk") }).strict().refine(value => new Set(value.itemIds).size === value.itemIds.length);
export type HrTailorContextInput = z.infer<typeof hrTailorContextInputSchema>;
export type HrTailorInput = z.infer<typeof hrTailorInputSchema>;
export interface HrTailorContext {
  sourceHash: string; resume: { id: string; source: "builder" | "uploaded"; title: string }; summary: string;
  vacancy: { id: string | null; title: string; company: string | null };
  jobs: { id: string; position: string; company: string; startDate: string; endDate: string; isCurrent: boolean; bullets: string[] }[];
  canSave: boolean;
}
export interface HrTailorItem {
  id: string; kind: "summary" | "bullet"; experienceId: string | null; bulletIndex: number | null;
  before: string; after: string; evidence: { id: string; quote: string; caseId: string | null }[];
}
export interface HrTailorPreview {
  id: string; version: string; inputHash: string; sourceHash: string; generatedAt: string; expiresAt: string;
  model: string; draftLanguage: "uk" | "en"; source: HrTailorContext; items: HrTailorItem[]; activeSkills?: HrActiveSkill[];
}
export interface StoredHrTailorPreview {
  preview: HrTailorPreview;
  base: { documentId: string; versionId: string; dataHash: string; templateId: "ats-classic" | "modern-two-column"; title: string; targetRole: string | null } | null;
  caseSnapshots: { id: string; updatedAt: string }[];
}
export function applyHrTailorItems(data: ResumeBuilderData, items: HrTailorItem[], selectedIds: string[]) {
  if (!selectedIds.length || new Set(selectedIds).size !== selectedIds.length || selectedIds.some(id => !items.some(item => item.id === id))) throw new Error("HR_TAILOR_INVALID_ITEMS");
  const copy = structuredClone(data);
  for (const id of selectedIds) {
    const item = items.find(item => item.id === id)!;
    if (item.kind === "summary") { if (copy.summary !== item.before) throw new Error("HR_TAILOR_STALE"); copy.summary = item.after; }
    else {
      const job = copy.workExperience.find(job => job.id === item.experienceId);
      if (!job || item.bulletIndex === null || job.bullets[item.bulletIndex] !== item.before) throw new Error("HR_TAILOR_STALE");
      job.bullets[item.bulletIndex] = item.after;
    }
  }
  return copy;
}
export function buildHrTailorModelSchema(items: { id: string; sourceIds: string[] }[]) {
  if (!items.length || items.length > 4) throw new Error("HR_TAILOR_INVALID_ITEMS");
  // Per-item evidence enums prevent a case mapped to one role/bullet from leaking into another.
  const variants = items.map(item => z.object({ id: z.literal(item.id), text: z.string().min(1).max(item.id === "summary" ? 1800 : 500), sourceIds: z.array(z.enum(item.sourceIds as [string, ...string[]])).min(1).max(8) }).strict());
  return z.object({ items: z.array(z.union(variants as [typeof variants[number], typeof variants[number], ...typeof variants[number][]])).min(items.length).max(items.length) }).strict();
}
