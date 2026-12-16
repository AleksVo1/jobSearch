"use client";

import { useEffect } from "react";
import { WorkspaceErrorView } from "@/components/layout/workspace-error-view";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Workspace route error:", error);
  }, [error]);

  return <WorkspaceErrorView error={error} reset={reset} />;
}
