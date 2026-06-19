import { ResumeBuilderWorkspace } from "@/components/resume-builder/resume-builder-workspace";
import { emptyResumeBuilderData } from "@/features/resume-builder/types";
import { getOrCreateLatestResumeBuilderDraft } from "@/server/services/resume-builder-service";

export const dynamic = "force-dynamic";

export default async function ResumeBuilderPage() {
  const draft = await getOrCreateLatestResumeBuilderDraft();

  if (!draft) {
    throw new Error("Resume builder draft is not available.");
  }

  return (
    <ResumeBuilderWorkspace
      documentId={draft.document.id}
      templateId={draft.document.templateId as "ats-classic" | "modern-two-column"}
      title={draft.document.title}
      resume={draft.activeVersion?.data ?? emptyResumeBuilderData}
    />
  );
}
