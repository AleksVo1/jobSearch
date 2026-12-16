"use client";

import { useEffect } from "react";
import { WorkspaceErrorView } from "@/components/layout/workspace-error-view";

export default function ApplicationsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Applications route error:", error);
  }, [error]);

  return (
    <WorkspaceErrorView
      error={error}
      reset={reset}
      titleUk="Не вдалося завантажити розділ «Відгуки»"
      titleEn="Couldn’t load Applications"
      descriptionUk="Виникла тимчасова помилка під час завантаження таблиці або статистики відгуків. Спробуйте повторити запит або скинути активні фільтри."
      descriptionEn="A temporary error occurred while loading your applications table or funnel metrics. Try reloading or clearing active filters."
      extraHref="/applications"
      extraLabelUk="Скинути фільтри"
      extraLabelEn="Reset filters"
    />
  );
}
