import { getActiveResume } from "@/server/services/resume-service";
import {
  getResumeBuilderDocumentById,
  listResumeBuilderDocuments,
} from "@/server/services/resume-builder-service";

const MAX_CONTEXT_LENGTH = 6_000;

function scrubContactDetails(value: string) {
  return value
    .replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g, "[email removed]")
    .replace(/https?:\/\/\S+/gi, "[link removed]")
    .replace(/(?:\+?\d[\d\s().-]{7,}\d)/g, "[phone removed]")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, MAX_CONTEXT_LENGTH);
}

function builderContext(record: Awaited<ReturnType<typeof getResumeBuilderDocumentById>>) {
  if (!record?.activeVersion) return "";
  const data = record.activeVersion.data;
  const skills = Object.values(data.skills).flat().slice(0, 24);
  const experience = data.workExperience.slice(0, 4).map((item) => ({
    position: item.position,
    bullets: item.bullets.slice(0, 4),
    technologies: item.technologies.slice(0, 12),
  }));
  const projects = data.projects.slice(0, 3).map((item) => ({
    name: item.name,
    role: item.role,
    description: item.description,
    technologies: item.technologies.slice(0, 12),
  }));

  return scrubContactDetails(JSON.stringify({
    targetRole: record.document.targetRole || data.personalInfo.jobTitle,
    summary: data.summary,
    skills,
    experience,
    projects,
  }));
}

export async function getSpeakingResumeContext(ownerKey: string) {
  const documents = await listResumeBuilderDocuments(ownerKey);
  const activeDocument = documents.find((document) => document.status === "active");
  if (activeDocument) {
    const record = await getResumeBuilderDocumentById(activeDocument.id, ownerKey);
    const context = builderContext(record);
    if (context) return context;
  }

  const resume = await getActiveResume(ownerKey);
  if (!resume) return null;
  const context = scrubContactDetails([
    resume.detectedSkills.length ? `Skills: ${resume.detectedSkills.join(", ")}` : "",
    resume.extractedText ?? "",
  ].filter(Boolean).join("\n\n"));
  return context || null;
}
