import { createHash } from "node:crypto";
import { buildHrResumeAudit, builderAuditText, HR_RESUME_AUDIT_VERSION } from "@/features/hr-agent/resume-audit";
import type { HrXrayInput } from "@/features/hr-agent/recruiting";
import { getHrAgentSources } from "@/server/services/hr-agent-service";
import { getVacancyById } from "@/server/services/vacancy-query-service";
import { listHrUserCases } from "@/server/services/hr-agent-case-service";

export class HrResumeAuditError extends Error {
  constructor(readonly code: "not_found" | "empty_resume" | "source_error" | "too_large") { super(code); }
}
export async function auditHrResume(input: HrXrayInput) {
  let sources;
  try { sources = await getHrAgentSources(input.language, input.resumeBuilderDocumentId, input.resumeId); }
  catch (error) { throw new HrResumeAuditError(error instanceof Error && error.message === "HR_RESUME_NOT_FOUND" ? "not_found" : "source_error"); }
  const { context, builderData } = sources;
  const resume = context.resume;
  if (!resume) throw new HrResumeAuditError("empty_resume");
  if (resume.source === "builder" && !builderData) throw new HrResumeAuditError("source_error");
  let selected;
  try { selected = input.selectedVacancyId ? context.vacancies.find(item => item.id === input.selectedVacancyId) ?? await getVacancyById(input.selectedVacancyId) : null; }
  catch { throw new HrResumeAuditError("source_error"); }
  if (input.selectedVacancyId && !selected) throw new HrResumeAuditError("not_found");
  const description = input.externalVacancyText ?? selected?.description ?? "";
  if (!description.trim()) throw new HrResumeAuditError("source_error");
  const text = resume.source === "builder" && builderData ? builderAuditText(builderData) : resume.text;
  if (text.trim().length < 20) throw new HrResumeAuditError("empty_resume");
  if (text.length > 200_000) throw new HrResumeAuditError("too_large");
  let cases: Awaited<ReturnType<typeof listHrUserCases>> = [];
  let casesUnavailable = false;
  try { cases = await listHrUserCases(); } catch { casesUnavailable = true; }
  const vacancy = { id: selected?.id ?? null, title: selected?.title ?? description.split(/\r?\n/).find(line => line.trim())?.trim().slice(0, 160) ?? "" };
  const inputHash = createHash("sha256").update(JSON.stringify({ version: HR_RESUME_AUDIT_VERSION, language: input.language, vacancy, description, resume: { id: resume.id, updatedAt: resume.updatedAt, text }, cases: cases.map(item => [item.id, item.updatedAt, item.action, item.result]) })).digest("hex");
  const audit = buildHrResumeAudit({ text, builderData: resume.source === "builder" ? builderData : null, language: input.language, resume: { id: resume.id, title: resume.title, source: resume.source, updatedAt: resume.updatedAt }, vacancy, description, cases, inputHash });
  if (casesUnavailable) audit.warnings.push("case_bank_unavailable");
  if (cases.length >= 200) audit.warnings.push("case_bank_limit");
  return audit;
}
