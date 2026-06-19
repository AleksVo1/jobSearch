"use client";

import * as React from "react";
import { startTransition } from "react";

import { Button } from "@/components/ui/button";
import type { AtsCheckResult } from "@/features/ats/types";
import type { ResumeBuilderAiSuggestions } from "@/features/resume-builder/ai";
import { resumeBuilderDataSchema } from "@/features/resume-builder/schemas";
import type { ResumeBuilderData } from "@/features/resume-builder/types";
import { cn } from "@/lib/utils";
import { ResumeBuilderAtsPanel } from "@/components/resume-builder/resume-builder-ats-panel";
import { ResumeBuilderAiPanel } from "@/components/resume-builder/resume-builder-ai-panel";
import { ResumeBuilderEditorPanel } from "@/components/resume-builder/resume-builder-editor-panel";
import { ResumeBuilderImportPanel } from "@/components/resume-builder/resume-builder-import-panel";
import { ResumeBuilderPreviewPanel } from "@/components/resume-builder/resume-builder-preview-panel";
import { ResumeBuilderTopBar } from "@/components/resume-builder/resume-builder-top-bar";

const tabs = [
  { id: "edit", label: "Edit" },
  { id: "preview", label: "Preview" },
  { id: "ats", label: "ATS" },
  { id: "ai", label: "AI" },
] as const;

type WorkspaceTab = (typeof tabs)[number]["id"];

export function ResumeBuilderWorkspace({
  documentId,
  templateId,
  resume,
  title,
}: {
  documentId: string;
  templateId: "ats-classic" | "modern-two-column";
  resume: ResumeBuilderData;
  title: string;
}) {
  const [activeTab, setActiveTab] = React.useState<WorkspaceTab>("edit");
  const [selectedTemplateId, setSelectedTemplateId] =
    React.useState<"ats-classic" | "modern-two-column">(templateId);
  const [draft, setDraft] = React.useState(resume);
  const [saveLabel, setSaveLabel] = React.useState("Draft loaded");
  const [isSaving, setIsSaving] = React.useState(false);
  const [isExporting, setIsExporting] = React.useState(false);
  const [isChecking, setIsChecking] = React.useState(false);
  const [isGeneratingAi, setIsGeneratingAi] = React.useState(false);
  const [isDirty, setIsDirty] = React.useState(false);
  const [atsCheck, setAtsCheck] = React.useState<AtsCheckResult | null>(null);
  const [layoutPageCount, setLayoutPageCount] = React.useState<number | null>(null);
  const [layoutWarning, setLayoutWarning] = React.useState<string | null>(null);
  const [atsTemplateWarning, setAtsTemplateWarning] = React.useState<string | null>(null);
  const [aiSuggestions, setAiSuggestions] =
    React.useState<ResumeBuilderAiSuggestions | null>(null);
  const [previewDraft, setPreviewDraft] = React.useState(resume);
  const [previewTemplateId, setPreviewTemplateId] =
    React.useState<"ats-classic" | "modern-two-column">(templateId);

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
          templateId: selectedTemplateId,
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
  }, [documentId, draft, selectedTemplateId, title]);

  React.useEffect(() => {
    if (!isDirty) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      void saveDraft();
    }, 1200);

    return () => window.clearTimeout(timeoutId);
  }, [isDirty, saveDraft]);

  React.useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      startTransition(() => {
        setPreviewDraft(draft);
        setPreviewTemplateId(selectedTemplateId);
      });
    }, 850);

    return () => window.clearTimeout(timeoutId);
  }, [draft, selectedTemplateId]);

  React.useEffect(() => {
    const timeoutId = window.setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/resume-builder/${documentId}/layout-analysis`,
          {
            method: "POST",
            headers: {
              "content-type": "application/json",
            },
            body: JSON.stringify({
              data: previewDraft,
              templateId: previewTemplateId,
            }),
          }
        );

        const payload = (await response.json().catch(() => null)) as
          | {
              error?: string;
              analysis?: {
                pageCount?: number;
                warning?: string | null;
                atsWarning?: string | null;
              };
            }
          | null;

        if (!response.ok || !payload?.analysis) {
          throw new Error(payload?.error ?? "Layout analysis failed.");
        }

        setLayoutPageCount(payload.analysis.pageCount ?? null);
        setLayoutWarning(payload.analysis.warning ?? null);
        setAtsTemplateWarning(payload.analysis.atsWarning ?? null);
      } catch {
        setLayoutPageCount(null);
        setLayoutWarning(null);
        setAtsTemplateWarning(null);
      }
    }, 700);

    return () => window.clearTimeout(timeoutId);
  }, [documentId, previewDraft, previewTemplateId]);

  const handleDownloadPdf = React.useCallback(async () => {
    setIsExporting(true);

    try {
      const saveResponse = await fetch(`/api/resume-builder/${documentId}`, {
        method: "PUT",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({
          title,
          templateId: selectedTemplateId,
          data: draft,
        }),
      });

      if (!saveResponse.ok) {
        throw new Error("Could not save the latest draft before export.");
      }

      const exportResponse = await fetch(
        `/api/resume-builder/${documentId}/export-pdf`,
        {
          method: "POST",
        }
      );

      const payload = (await exportResponse.json().catch(() => null)) as
        | { error?: string; downloadUrl?: string }
        | null;

      if (!exportResponse.ok || !payload?.downloadUrl) {
        throw new Error(payload?.error ?? "PDF export failed");
      }

      window.open(payload.downloadUrl, "_blank", "noopener,noreferrer");
    } catch (error) {
      setSaveLabel(
        error instanceof Error ? error.message : "PDF export failed"
      );
    } finally {
      setIsExporting(false);
    }
  }, [documentId, draft, selectedTemplateId, title]);

  const handleRunAtsCheck = React.useCallback(async () => {
    setIsChecking(true);

    try {
      const response = await fetch(`/api/resume-builder/${documentId}/ats-check`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({
          data: draft,
        }),
      });

      const payload = (await response.json().catch(() => null)) as
        | { error?: string; atsCheck?: AtsCheckResult }
        | null;

      if (!response.ok || !payload?.atsCheck) {
        throw new Error(payload?.error ?? "ATS check failed.");
      }

      setAtsCheck(payload.atsCheck);
    } catch (error) {
      setSaveLabel(error instanceof Error ? error.message : "ATS check failed");
    } finally {
      setIsChecking(false);
    }
  }, [documentId, draft]);

  const handleGenerateAi = React.useCallback(async () => {
    setIsGeneratingAi(true);

    try {
      const response = await fetch(
        `/api/resume-builder/${documentId}/ai/suggestions`,
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify({
            data: draft,
          }),
        }
      );

      const payload = (await response.json().catch(() => null)) as
        | { error?: string; suggestions?: ResumeBuilderAiSuggestions }
        | null;

      if (!response.ok || !payload?.suggestions) {
        throw new Error(payload?.error ?? "AI suggestions failed.");
      }

      setAiSuggestions(payload.suggestions);
    } catch (error) {
      setSaveLabel(
        error instanceof Error ? error.message : "AI suggestions failed"
      );
    } finally {
      setIsGeneratingAi(false);
    }
  }, [documentId, draft]);

  const atsStatusLabel = atsCheck
    ? atsCheck.status.replace("_", " ")
    : "Not checked";

  return (
    <div className="flex flex-col gap-6">
      <ResumeBuilderTopBar
        title={title}
        templateId={selectedTemplateId}
        isSaving={isSaving}
        isExporting={isExporting}
        isChecking={isChecking}
        atsScore={atsCheck?.score ?? null}
        atsStatusLabel={atsStatusLabel}
        saveLabel={saveLabel}
        density={draft.layout.density}
        onTemplateChange={(nextTemplateId) => {
          setSelectedTemplateId(nextTemplateId);
          setIsDirty(true);
          setSaveLabel(
            nextTemplateId === "modern-two-column"
              ? "Modern Two Column selected"
              : "ATS Classic selected"
          );
        }}
        onDensityChange={(density) => {
          setDraft((current) => ({
            ...current,
            layout: {
              ...current.layout,
              density,
            },
          }));
          setIsDirty(true);
          setSaveLabel(
            density === "compact" ? "Compact mode enabled" : "Comfortable mode enabled"
          );
        }}
        onSave={() => void saveDraft()}
        onPreview={() => setActiveTab("preview")}
        onDownload={() => void handleDownloadPdf()}
        onRunAtsCheck={() => void handleRunAtsCheck()}
      />

      <ResumeBuilderImportPanel
        documentId={documentId}
        onApplied={(data) => {
          setDraft(data);
          setIsDirty(true);
          setSaveLabel("Imported data applied");
        }}
      />

      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <Button
            key={tab.id}
            type="button"
            variant={activeTab === tab.id ? "default" : "outline"}
            className={cn(
              "min-w-24",
              activeTab === tab.id && "ring-2 ring-slate-900/20"
            )}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </Button>
        ))}
      </div>

      <div className="flex flex-col gap-6">
        <section className={cn(activeTab !== "edit" && "hidden")}>
          <ResumeBuilderEditorPanel
            documentId={documentId}
            resume={draft}
            validationMessages={validationMessages}
            onChange={(next) => {
              setDraft(next);
              setIsDirty(true);
              setSaveLabel("Unsaved changes");
            }}
          />
        </section>
        <section className={cn(activeTab !== "preview" && "hidden")}>
          <ResumeBuilderPreviewPanel
            resume={previewDraft}
            templateId={previewTemplateId}
            pageCount={layoutPageCount}
            warning={layoutWarning}
            atsWarning={atsTemplateWarning}
          />
        </section>
        <section className={cn(activeTab !== "ats" && "hidden")}>
          <ResumeBuilderAtsPanel result={atsCheck} isChecking={isChecking} />
        </section>
        <section className={cn(activeTab !== "ai" && "hidden")}>
          <ResumeBuilderAiPanel
            suggestions={aiSuggestions}
            isGenerating={isGeneratingAi}
            canApplyExperience={draft.workExperience.length > 0}
            onGenerate={() => void handleGenerateAi()}
            onApplyAll={() => {
              if (!aiSuggestions) {
                return;
              }

              startTransition(() => {
                setDraft((current) => ({
                  ...current,
                  summary: aiSuggestions.summary,
                  skills: {
                    ...current.skills,
                    other: Array.from(
                      new Set([...current.skills.other, ...aiSuggestions.skills])
                    ),
                  },
                  workExperience: current.workExperience.map((item, index) =>
                    index === 0
                      ? {
                          ...item,
                          bullets: aiSuggestions.experienceBullets,
                        }
                      : item
                  ),
                }));
                setActiveTab("edit");
                setIsDirty(true);
                setSaveLabel("AI suggestions applied to resume");
              });
            }}
            onApplySummary={() => {
              if (!aiSuggestions) {
                return;
              }

              startTransition(() => {
                setDraft((current) => ({
                  ...current,
                  summary: aiSuggestions.summary,
                }));
                setActiveTab("edit");
                setIsDirty(true);
                setSaveLabel("AI summary applied to resume");
              });
            }}
            onApplySkills={() => {
              if (!aiSuggestions) {
                return;
              }

              startTransition(() => {
                setDraft((current) => ({
                  ...current,
                  skills: {
                    ...current.skills,
                    other: Array.from(
                      new Set([...current.skills.other, ...aiSuggestions.skills])
                    ),
                  },
                }));
                setActiveTab("edit");
                setIsDirty(true);
                setSaveLabel("AI skill suggestions applied to resume");
              });
            }}
            onApplyExperience={() => {
              if (!aiSuggestions || draft.workExperience.length === 0) {
                return;
              }

              startTransition(() => {
                setDraft((current) => ({
                  ...current,
                  workExperience: current.workExperience.map((item, index) =>
                    index === 0
                      ? {
                          ...item,
                          bullets: aiSuggestions.experienceBullets,
                        }
                      : item
                  ),
                }));
                setActiveTab("edit");
                setIsDirty(true);
                setSaveLabel("AI experience bullets applied to resume");
              });
            }}
            onClear={() => setAiSuggestions(null)}
          />
        </section>
      </div>
    </div>
  );
}
