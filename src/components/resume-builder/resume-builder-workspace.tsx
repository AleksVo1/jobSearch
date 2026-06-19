"use client";

import * as React from "react";
import { pdf } from "@react-pdf/renderer";

import { Button } from "@/components/ui/button";
import { resumeBuilderDataSchema } from "@/features/resume-builder/schemas";
import type { ResumeBuilderData } from "@/features/resume-builder/types";
import { cn } from "@/lib/utils";
import { ResumeBuilderEditorPanel } from "@/components/resume-builder/resume-builder-editor-panel";
import { ResumeBuilderPdfDocument } from "@/components/resume-builder/resume-builder-pdf-document";
import { ResumeBuilderPreviewPanel } from "@/components/resume-builder/resume-builder-preview-panel";
import { ResumeBuilderTopBar } from "@/components/resume-builder/resume-builder-top-bar";

const tabs = [
  { id: "edit", label: "Edit" },
  { id: "preview", label: "Preview" },
] as const;

type WorkspaceTab = (typeof tabs)[number]["id"];

export function ResumeBuilderWorkspace({
  documentId,
  resume,
  title,
}: {
  documentId: string;
  resume: ResumeBuilderData;
  title: string;
}) {
  const [activeTab, setActiveTab] = React.useState<WorkspaceTab>("edit");
  const [draft, setDraft] = React.useState(resume);
  const [saveLabel, setSaveLabel] = React.useState("Draft loaded");
  const [isSaving, setIsSaving] = React.useState(false);
  const [isExporting, setIsExporting] = React.useState(false);
  const [isDirty, setIsDirty] = React.useState(false);

  const validateDraft = React.useCallback((value: ResumeBuilderData) => {
    const messages: string[] = [];
    const result = resumeBuilderDataSchema.safeParse(value);

    if (!result.success) {
      messages.push("Some fields have invalid structure and need review.");
    }

    if (!value.personalInfo.firstName.trim() || !value.personalInfo.lastName.trim()) {
      messages.push("Add first name and last name.");
    }

    if (!value.personalInfo.jobTitle.trim()) {
      messages.push("Add the main QA title.");
    }

    if (!value.personalInfo.location.trim()) {
      messages.push("Add location.");
    }

    if (!value.summary.trim()) {
      messages.push("Add a short QA-focused professional summary.");
    }

    if (value.workExperience.length === 0) {
      messages.push("Add at least one work experience block.");
    }

    if (value.education.length === 0) {
      messages.push("Add education.");
    }

    return messages;
  }, []);
  const validationMessages = React.useMemo(
    () => validateDraft(draft),
    [draft, validateDraft]
  );

  const saveDraft = React.useCallback(async () => {
    setIsSaving(true);
    setSaveLabel("Saving draft...");

    try {
      const response = await fetch(`/api/resume-builder/${documentId}`, {
        method: "PUT",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({
          title,
          data: draft,
        }),
      });

      const payload = (await response.json().catch(() => null)) as
        | { error?: string; document?: { updatedAt?: string } }
        | null;

      if (!response.ok) {
        throw new Error(payload?.error ?? "Failed to save resume builder draft.");
      }

      setIsDirty(false);
      setSaveLabel("Draft saved");
    } catch (error) {
      setSaveLabel(
        error instanceof Error ? error.message : "Draft save failed"
      );
    } finally {
      setIsSaving(false);
    }
  }, [documentId, draft, title]);

  React.useEffect(() => {
    if (!isDirty) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      void saveDraft();
    }, 1200);

    return () => window.clearTimeout(timeoutId);
  }, [isDirty, saveDraft]);

  const handleDownloadPdf = React.useCallback(async () => {
    setIsExporting(true);

    try {
      const blob = await pdf(
        <ResumeBuilderPdfDocument resume={draft} />
      ).toBlob();
      const blobUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = blobUrl;
      anchor.download = `${title.trim() || "ats-resume"}.pdf`;
      anchor.click();
      URL.revokeObjectURL(blobUrl);
    } catch (error) {
      setSaveLabel(
        error instanceof Error ? error.message : "PDF export failed"
      );
    } finally {
      setIsExporting(false);
    }
  }, [draft, title]);

  return (
    <div className="flex flex-col gap-6">
      <ResumeBuilderTopBar
        title={title}
        isSaving={isSaving}
        isExporting={isExporting}
        saveLabel={saveLabel}
        onSave={() => void saveDraft()}
        onDownload={() => void handleDownloadPdf()}
      />

      <div className="flex gap-2 md:hidden">
        {tabs.map((tab) => (
          <Button
            key={tab.id}
            type="button"
            variant={activeTab === tab.id ? "default" : "outline"}
            className="flex-1"
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </Button>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.08fr)_minmax(360px,0.92fr)]">
        <section className={cn(activeTab !== "edit" && "hidden md:block")}>
          <ResumeBuilderEditorPanel
            resume={draft}
            validationMessages={validationMessages}
            onChange={(next) => {
              setDraft(next);
              setIsDirty(true);
              setSaveLabel("Unsaved changes");
            }}
          />
        </section>
        <section className={cn(activeTab !== "preview" && "hidden md:block")}>
          <ResumeBuilderPreviewPanel resume={draft} />
        </section>
      </div>
    </div>
  );
}
