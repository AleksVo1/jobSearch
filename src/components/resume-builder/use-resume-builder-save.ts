"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createSaveQueue } from "@/features/resume-builder/save-queue";
import { resumeBuilderDataSchema, resumeBuilderDocumentRecordSchema } from "@/features/resume-builder/schemas";
import type { ResumeBuilderData, ResumeBuilderTemplateId } from "@/features/resume-builder/types";

export type SaveState = "loaded" | "dirty" | "saving" | "saved" | "error";

export function useResumeBuilderSave(
  documentId: string, title: string, draft: ResumeBuilderData, templateId: ResumeBuilderTemplateId,
) {
  const snapshot = JSON.stringify({ draft, templateId });
  const latestSnapshot = useRef(snapshot);
  useLayoutEffect(() => { latestSnapshot.current = snapshot; }, [snapshot]);

  const [queue] = useState(createSaveQueue);
  const [saveState, setSaveState] = useState<SaveState>("loaded");
  const [isSaving, setIsSaving] = useState(false);
  const autoSave = useRef<number | undefined>(undefined);
  const pending = useRef<{ snapshot: string; result: Promise<boolean> } | null>(null);

  const saveDraft = useCallback(() => {
    window.clearTimeout(autoSave.current);
    // Manual save, autosave and pre-export save can coincide. Reuse the latest
    // queued write only: A → B → A must still end up with A on the server.
    if (pending.current?.snapshot === snapshot) return pending.current.result;
    setIsSaving(true);
    setSaveState("saving");
    const result = queue.run(async () => {
      try {
        const response = await fetch(`/api/resume-builder/${documentId}`, {
          method: "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ title, templateId, data: draft }),
        });
        if (!response.ok) return false;
        const receipt = resumeBuilderDocumentRecordSchema.parse((await response.json()).document);
        const version = receipt.activeVersion;
        // A 2xx response alone (or a receipt for an unrelated revision) is not
        // a confirmation. The server normalizes fields using the same schema.
        return receipt.document.id === documentId &&
          receipt.document.templateId === templateId &&
          version?.documentId === documentId &&
          version.id === receipt.document.activeVersionId &&
          JSON.stringify(version.data) === JSON.stringify(resumeBuilderDataSchema.parse(draft));
      } catch {
        return false;
      }
    }).then((confirmed) => {
      if (pending.current?.result !== result) return false;
      pending.current = null;
      setIsSaving(false);
      if (latestSnapshot.current !== snapshot) return false;
      setSaveState(confirmed ? "saved" : "error");
      return confirmed;
    });
    pending.current = { snapshot, result };
    return result;
  }, [documentId, draft, queue, snapshot, templateId, title]);

  useEffect(() => {
    if (saveState !== "dirty") return;
    autoSave.current = window.setTimeout(() => void saveDraft(), 1200);
    return () => window.clearTimeout(autoSave.current);
  }, [saveState, saveDraft]);

  return { snapshot, saveState, isSaving, saveDraft, markDirty: () => setSaveState("dirty") };
}
