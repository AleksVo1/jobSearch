import { z } from "zod";
import type { HrActiveSkill, HrSeniorityLevel } from "./hr-skills";

export const HR_RECRUITING_REQUEST_MAX_BYTES = 128 * 1024;
export const HR_RECRUITING_VERSION = "hr-recruiting-v4";
export const HR_PRIORITY_WEIGHTS = { must: 60, secondary: 30, nice: 10 } as const;
const jobSelection = {
  selectedVacancyId: z.string().uuid().optional(),
  externalVacancyText: z.string().trim().min(40).max(20_000).optional(),
  resumeId: z.string().uuid().optional(),
  resumeBuilderDocumentId: z.string().uuid().optional(),
  language: z.enum(["uk", "en"]).default("uk"),
};
const validSelection = (input: { selectedVacancyId?: string; externalVacancyText?: string; resumeId?: string; resumeBuilderDocumentId?: string }) => Boolean(input.selectedVacancyId) !== Boolean(input.externalVacancyText) && !(input.resumeId && input.resumeBuilderDocumentId);
export const hrXrayInputSchema = z.object(jobSelection).strict().refine(validSelection, "Оберіть одне резюме та одну вакансію або вставте її опис.");
export const hrPrescreenInputSchema = z.object({ ...jobSelection, question: z.string().trim().min(3).max(3000), caseIds: z.array(z.string().uuid()).max(3).default([]), draftLanguage: z.enum(["uk", "en"]).default("en") }).strict().refine(validSelection, "Оберіть одне резюме та одну вакансію або вставте її опис.").refine(input => new Set(input.caseIds).size === input.caseIds.length, "Кейс обрано двічі.");
export type HrXrayInput = z.infer<typeof hrXrayInputSchema>;
export type HrPrescreenInput = z.infer<typeof hrPrescreenInputSchema>;
export type HrSource = { id: string; text: string };

// Provider schema uses IDs, never model-copied quotes or calculated scores.
export const hrXrayModelSchema = z.object({
  summary: z.string(),
  knockoutFactors: z.array(z.object({ requirement: z.string(), sourceId: z.string(), note: z.string(), resumeSourceIds: z.array(z.string()) }).strict()),
  hiddenPains: z.array(z.object({ hypothesis: z.string(), sourceId: z.string(), verifyQuestion: z.string() }).strict()),
  criteria: z.array(z.object({ criterion: z.string(), priority: z.enum(["must", "secondary", "nice"]), sourceId: z.string(), resumeSourceIds: z.array(z.string()) }).strict()),
  positioning: z.array(z.object({ advice: z.string(), vacancySourceId: z.string(), resumeSourceIds: z.array(z.string()) }).strict()),
}).strict();
export const hrPrescreenModelSchema = z.object({
  status: z.enum(["ready", "needs_case"]),
  shortAnswer: z.string(),
  longAnswer: z.string(),
  evidenceSourceIds: z.array(z.string()),
}).strict();

const HR_MAX_MODEL_SOURCES = 80;
function hrSourceEnum(sources: HrSource[], emptyId: string) {
  const ids = sources.map(source => source.id);
  if (ids.length > HR_MAX_MODEL_SOURCES || ids.some(id => !id) || new Set(ids).size !== ids.length) throw new Error("HR_RECRUITING_INVALID_SOURCES");
  return z.enum((ids.length ? ids : [emptyId]) as [string, ...string[]]);
}

export function buildHrXrayModelSchema(vacancySources: HrSource[], resumeSources: HrSource[]) {
  if (!vacancySources.length) throw new Error("HR_RECRUITING_INVALID_SOURCES");
  const vacancyId = hrSourceEnum(vacancySources, "vacancy_unavailable");
  const resumeIds = z.array(hrSourceEnum(resumeSources, "resume_unavailable")).max(resumeSources.length ? 5 : 0);
  return hrXrayModelSchema.extend({
    knockoutFactors: z.array(hrXrayModelSchema.shape.knockoutFactors.element.extend({ sourceId: vacancyId, resumeSourceIds: resumeIds }).strict()).max(5),
    hiddenPains: z.array(hrXrayModelSchema.shape.hiddenPains.element.extend({ sourceId: vacancyId }).strict()).max(3),
    criteria: z.array(hrXrayModelSchema.shape.criteria.element.extend({ sourceId: vacancyId, resumeSourceIds: resumeIds }).strict()).max(8),
    positioning: z.array(hrXrayModelSchema.shape.positioning.element.extend({ vacancySourceId: vacancyId, resumeSourceIds: resumeIds }).strict()).max(resumeSources.length ? 3 : 0),
  }).strict();
}

export function buildHrPrescreenModelSchema(caseSources: HrSource[]) {
  return hrPrescreenModelSchema.extend({ evidenceSourceIds: z.array(hrSourceEnum(caseSources, "case_unavailable")).max(caseSources.length ? 9 : 0) }).strict();
}

const hrOptionalCue = /nice[ -]to[ -]have|preferred|optional|not required|would be a plus|не вимага|не є обов|буде (?:плюсом|перевагою)|бажано|необов['’]язков/iu;
const hrMandatoryCue = /\b(?:must|required|mandatory|minimum|at least)\b|обов['’]язков|необхідн|вимага|\d+\s*\+?\s*(?:years|рок[іиів])/iu;
function hrSectionHeadingCue(text: string): "required" | "nice" | "other" | null {
  const line = text.trim().replace(/^[^\p{L}\p{N}]+/u, "").replace(/[*_`]+(?=\s*(?::|$))/g, "").replace(/\s+#+\s*$/, "");
  if (/^(?:nice[ -]to[ -]have|preferred(?: skills| qualifications)?|optional(?: skills)?|буде плюсом|бажано|буде перевагою)(?:\s*:|\s*$)/iu.test(line)) return "nice";
  if (/^(?:requirements|required(?: skills| qualifications)?|qualifications|must[ -]have(?: skills)?|вимоги(?: до кандидата)?|необхідні навички|що (?:ми )?очікуємо)(?:\s*:|\s*$)/iu.test(line)) return "required";
  if (/^(?:responsibilities|duties|about(?: us| the role)?|benefits|обов['’]язки|задачі|пропонуємо|про нас)(?:\s*:|\s*$)/iu.test(line)) return "other";
  return null;
}

export function compactHrRecruitingSources(sources: HrSource[]) {
  if (sources.length <= HR_MAX_MODEL_SOURCES && sources.every(source => source.text.length <= 800)) return sources;
  const grouped: string[] = [];
  let pending = "";
  const flush = () => { if (pending) grouped.push(pending); pending = ""; };
  for (const source of sources) {
    let remaining = source.text.trim();
    while (remaining) {
      let end = Math.min(remaining.length, 800);
      if (end < remaining.length) { const space = remaining.lastIndexOf(" ", end); if (space > 0) end = space; }
      const part = remaining.slice(0, end);
      remaining = remaining.slice(end).trim();
      // Headings and explicit required/preferred bullets retain separate evidence IDs.
      if (hrSectionHeadingCue(part) || hrOptionalCue.test(part) || hrMandatoryCue.test(part)) { flush(); grouped.push(part); }
      else if (!pending || pending.length + 1 + part.length <= 800) pending = pending ? `${pending}\n${part}` : part;
      else { flush(); pending = part; }
    }
  }
  flush();
  if (grouped.length > HR_MAX_MODEL_SOURCES) throw new Error("HR_RECRUITING_TOO_MANY_SOURCES");
  const prefix = sources[0]?.id.match(/^([a-zA-Z][a-zA-Z0-9]*)_/)?.[1] ?? "source";
  return grouped.map((text, index) => ({ id: `${prefix}_${index + 1}`, text }));
}

export interface HrJobXray {
  id: string;
  inputHash: string;
  promptVersion: string;
  generatedAt: string;
  language: "uk" | "en";
  model: string;
  vacancy: { id: string | null; title: string };
  resume: { id: string; source: "uploaded" | "builder"; updatedAt: string | null } | null;
  verdict: "review_required" | "worth_reviewing";
  summary: string;
  knockoutFactors: { requirement: string; evidence: string; candidateStatus: "supported" | "unknown"; note: string }[];
  hiddenPains: { hypothesis: string; evidence: string; verifyQuestion: string }[];
  criteria: { criterion: string; priority: "must" | "secondary" | "nice"; weight: number; evidence: string; candidateEvidence: string | null; candidateStatus: "supported" | "not_demonstrated" | "unknown" }[];
  positioning: { advice: string; vacancyEvidence: string; resumeEvidence: string }[];
  activeSkills?: HrActiveSkill[];
  detectedSeniority?: HrSeniorityLevel;
  warnings: string[];
}
export interface HrPrescreenAnswer {
  status: "ready" | "needs_case";
  question: string;
  shortAnswer: string;
  longAnswer: string;
  selectedCaseIds: string[];
  evidence: { caseId: string; field: "situation" | "action" | "result"; quote: string }[];
  reason: string | null;
  generatedAt: string;
  model: string | null;
  draftLanguage: "uk" | "en";
  inputHash: string;
  activeSkills?: HrActiveSkill[];
}

export function distributeHrCriterionWeights(priorities: (keyof typeof HR_PRIORITY_WEIGHTS)[], weights: Record<keyof typeof HR_PRIORITY_WEIGHTS, number> = HR_PRIORITY_WEIGHTS) {
  const counts = { must: 0, secondary: 0, nice: 0 };
  priorities.forEach(priority => counts[priority]++);
  const total = Object.keys(counts).reduce((sum, key) => sum + (counts[key as keyof typeof counts] ? weights[key as keyof typeof weights] : 0), 0);
  const raw = priorities.map(priority => total > 0 ? weights[priority] / total / counts[priority] * 100 : 0);
  const result = raw.map(Math.floor);
  const missing = 100 - result.reduce((sum, value) => sum + value, 0);
  raw.map((value, index) => ({ index, fraction: value - result[index] })).sort((a, b) => b.fraction - a.fraction || a.index - b.index).slice(0, missing).forEach(({ index }) => result[index]++);
  return result;
}

export function resolveHrSource(id: string, sources: HrSource[]) {
  const source = sources.find(item => item.id === id);
  if (!source) throw new Error("HR_RECRUITING_INVALID_EVIDENCE");
  return source.text;
}

export function validateHrPrescreenProse(text: string, variant: "short" | "long") {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  if (!text.trim() || words > (variant === "short" ? 160 : 350)) throw new Error("HR_RECRUITING_INVALID_LENGTH");
  if (/\b(?:delve|vital|testament|thrilled|comprehensive|spearheaded|passionate)\b|ensure high quality|perfect fit|esteemed company|writing to express my interest|hit the ground running|захоплений можливістю|ідеальний кандидат/iu.test(text)) throw new Error("HR_RECRUITING_CLICHE");
  // Whitespace after sentence punctuation avoids splitting decimals and names such as Node.js.
  const sentences = text.split(/(?<=[.!?])\s+|\n+/u).map(sentence => sentence.trim()).filter(Boolean);
  if (sentences.some(sentence => (sentence.match(/[\p{L}\p{N}]+(?:[’'._+#/-][\p{L}\p{N}]+)*/gu) ?? []).length > 20)) throw new Error("HR_RECRUITING_LONG_SENTENCE");

}

export function hrRequirementPriority(sourceId: string, sources: HrSource[], proposed: "must" | "secondary" | "nice") {
  const index = sources.findIndex(source => source.id === sourceId);
  if (index < 0) throw new Error("HR_RECRUITING_INVALID_EVIDENCE");
  let section: "required" | "nice" | "other" | null = null;
  for (let cursor = 0; cursor <= index; cursor++) section = hrSectionHeadingCue(sources[cursor].text) ?? section;
  const text = sources[index].text;
  // A single source may contain both a mandatory requirement and a separate nice-to-have.
  // Without criterion-level source spans, keeping it secondary is safer than mislabeling either one.
  const hasOptionalCue = hrOptionalCue.test(text);
  const hasMandatoryCue = hrMandatoryCue.test(text);
  const explicitlyNotRequired = /\bnot required\b|не (?:є )?обов['’]язков|не вимага/iu.test(text);
  if (section === "nice" || explicitlyNotRequired || (hasOptionalCue && !hasMandatoryCue)) return "nice";
  return proposed === "must" && !hasOptionalCue && (section === "required" || hasMandatoryCue) ? "must" : "secondary";
}

export async function readBoundedHrRequestBody(request: Request, maxBytes: number) {
  const declaredLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) return null;
  const reader = request.body?.getReader();
  if (!reader) return "";
  const decoder = new TextDecoder();
  let size = 0;
  let body = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) { await reader.cancel(); return null; }
      body += decoder.decode(value, { stream: true });
    }
    return body + decoder.decode();
  } finally { reader.releaseLock(); }
}
