import { ResumeBuilderWorkspace } from "@/components/resume-builder/resume-builder-workspace";
import { normalizeVacancyKeywords } from "@/features/resume-builder/vacancy-keywords";
import { emptyResumeBuilderData } from "@/features/resume-builder/types";
import { notFound } from "next/navigation";
import { z } from "zod";
import { getResumeBuilderDocumentById, getOrCreateLatestResumeBuilderDraft } from "@/server/services/resume-builder-service";

export const dynamic = "force-dynamic";

export default async function ResumeBuilderPage({ searchParams }: { searchParams: Promise<{ documentId?: string; keyword?: string | string[] }> }) {
  const { documentId, keyword } = await searchParams;
  if (documentId !== undefined && !z.string().uuid().safeParse(documentId).success) notFound();
  const draft = documentId ? await getResumeBuilderDocumentById(documentId) : await getOrCreateLatestResumeBuilderDraft();
  if (documentId && !draft) notFound();

  if (!draft) {
    throw new Error("Resume builder draft is not available.");
  }

  return (
    <ResumeBuilderWorkspace
      key={draft.document.id}
      documentId={draft.document.id}
      templateId={draft.document.templateId as "ats-classic" | "modern-two-column"}
      title={draft.document.title}
      resume={draft.activeVersion?.data ?? emptyResumeBuilderData}
      vacancyKeywords={normalizeVacancyKeywords(keyword)}
      isComparisonSource={draft.document.status === "active"}
    />
  );
}
