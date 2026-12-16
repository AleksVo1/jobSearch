"use client";

import WorkspaceLoading from "@/components/layout/workspace-loading";
import { useLanguage } from "@/components/providers/language-provider";
import { atsUi } from "@/features/ats/ui-copy";

export default function ResumeLoading() {
  const { language } = useLanguage();
  return <WorkspaceLoading label={atsUi(language)("loading")} />;
}
