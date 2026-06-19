import { ResumeBuilderWorkspace } from "@/components/resume-builder/resume-builder-workspace";
import { emptyResumeBuilderData } from "@/features/resume-builder/types";

export const dynamic = "force-dynamic";

export default function ResumeBuilderPage() {
  return <ResumeBuilderWorkspace resume={emptyResumeBuilderData} />;
}
