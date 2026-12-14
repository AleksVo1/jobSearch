"use client";

import { useLanguage } from "@/components/providers/language-provider";
import * as React from "react";
import { startTransition } from "react";

import { Button } from "@/components/ui/button";
import type { AtsCheckResult } from "@/features/ats/types";
import type { ResumeBuilderAiSuggestions } from "@/features/resume-builder/ai";
import { resumeBuilderDataSchema } from "@/features/resume-builder/schemas";
import type { ResumeBuilderData } from "@/features/resume-builder/types";
import { getVacancyKeywordSkillGroup, hasResumeSkill } from "@/features/resume-builder/vacancy-keywords";
import { createSaveQueue } from "@/features/resume-builder/save-queue";
import { cn } from "@/lib/utils";
import { ResumeBuilderAtsPanel } from "@/components/resume-builder/resume-builder-ats-panel";
import { ResumeBuilderAiPanel } from "@/components/resume-builder/resume-builder-ai-panel";
import { ResumeBuilderEditorPanel } from "@/components/resume-builder/resume-builder-editor-panel";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { ResumeBuilderImportPanel } from "@/components/resume-builder/resume-builder-import-panel";
import { ResumeBuilderPreviewPanel } from "@/components/resume-builder/resume-builder-preview-panel";
import { ResumeBuilderTopBar } from "@/components/resume-builder/resume-builder-top-bar";

type WorkspaceTab = "edit" | "preview" | "ats" | "ai";

function mergeUniqueStrings(current: string[], incoming: string[]) {
  return Array.from(
    new Set(
      [...current, ...incoming]
        .map((item) => item.trim())
        .filter(Boolean)
    )
  );
}

const resumeSections = [
  ["personal-info", "Personal Information", "Особиста інформація"],
  ["summary", "Summary", "Профіль"],
  ["skills", "Skills", "Навички"],
  ["work-experience", "Work Experience", "Досвід роботи"],
  ["education", "Education", "Освіта"],
  ["languages", "Languages", "Мови"],
  ["certifications", "Certifications", "Сертифікати"],
  ["projects", "Projects", "Проєкти"],
] as const;

export function ResumeBuilderWorkspace({
  documentId,
  templateId,
  resume,
  title,
  vacancyKeywords,
  isComparisonSource,
}: {
  documentId: string;
  templateId: "ats-classic" | "modern-two-column";
  resume: ResumeBuilderData;
  title: string;
  vacancyKeywords: string[];
  isComparisonSource: boolean;
}) {
  const { language } = useLanguage();
  const uk = language === "uk";
  const [activeTab, setActiveTab] = React.useState<WorkspaceTab>("edit");
  const [isImportOpen, setIsImportOpen] = React.useState(false);
  const [selectedTemplateId, setSelectedTemplateId] =
    React.useState<"ats-classic" | "modern-two-column">(templateId);
  const [draft, setDraft] = React.useState(resume);
  const snapshot = JSON.stringify({ draft, selectedTemplateId });
  const latestSnapshot = React.useRef(snapshot);
  React.useEffect(() => { latestSnapshot.current = snapshot; }, [snapshot]);
  const [saveQueue] = React.useState(createSaveQueue);
  const pendingSaves = React.useRef(0);
  const [atsSnapshot, setAtsSnapshot] = React.useState<string | null>(null);
  const [saveLabel, setSaveLabel] = React.useState("Draft loaded");
  const [isSaving, setIsSaving] = React.useState(false);
  const [isExporting, setIsExporting] = React.useState(false);
  const [isChecking, setIsChecking] = React.useState(false);
  const [isGeneratingAi, setIsGeneratingAi] = React.useState(false);
  const [isActivatingForComparison, setIsActivatingForComparison] = React.useState(false);
  const [isActiveForComparison, setIsActiveForComparison] = React.useState(isComparisonSource);
  const [isDirty, setIsDirty] = React.useState(false);
  const [aiSuggestionRevision, setAiSuggestionRevision] = React.useState(0);
  const [atsCheck, setAtsCheck] = React.useState<AtsCheckResult | null>(null);
  const [layoutPageCount, setLayoutPageCount] = React.useState<number | null>(null);
  const [layoutWarning, setLayoutWarning] = React.useState<string | null>(null);
  const [atsTemplateWarning, setAtsTemplateWarning] = React.useState<string | null>(null);
  const [aiSuggestions, setAiSuggestions] =
    React.useState<ResumeBuilderAiSuggestions | null>(null);
  const [aiBaseline, setAiBaseline] = React.useState(resume);
  const [aiSnapshot, setAiSnapshot] = React.useState<string | null>(null);
  const [previewDraft, setPreviewDraft] = React.useState(resume);
  const [previewTemplateId, setPreviewTemplateId] =
    React.useState<"ats-classic" | "modern-two-column">(templateId);
  const [pendingVacancyKeywords, setPendingVacancyKeywords] = React.useState(vacancyKeywords);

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
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.personalInfo.email.trim())) {
      messages.push("Додайте коректну електронну адресу.");
    }
    if (!/^\+?[\d\s().-]+$/.test(value.personalInfo.phone.trim()) || value.personalInfo.phone.replace(/\D/g, "").length < 7 || value.personalInfo.phone.replace(/\D/g, "").length > 15) {
      messages.push("Перевірте номер телефону та код країни.");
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

  const openPreview = React.useCallback(() => {
    setPreviewDraft(draft);
    setPreviewTemplateId(selectedTemplateId);
    setActiveTab("preview");
  }, [draft, selectedTemplateId]);

  const saveDraft = React.useCallback(async () => {
    pendingSaves.current += 1;
    setIsSaving(true);
    setSaveLabel("Saving draft...");

    try {
      await saveQueue.run(async () => {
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
      });

      if (latestSnapshot.current === snapshot) {
        setIsDirty(false);
        setSaveLabel("Draft saved");
      }
      return true;
    } catch (error) {
      setSaveLabel(
        error instanceof Error ? error.message : "Draft save failed"
      );
      return false;
    } finally {
      pendingSaves.current -= 1;
      setIsSaving(pendingSaves.current > 0);
    }
  }, [documentId, draft, selectedTemplateId, title, saveQueue, snapshot]);

  const activateForComparison = React.useCallback(async () => {
    setIsActivatingForComparison(true);
    const saved = await saveDraft();

    if (!saved) {
      setIsActivatingForComparison(false);
      return;
    }

    try {
      const response = await fetch(`/api/resume-builder/${documentId}/set-active`, {
        method: "POST",
      });
      const payload = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) throw new Error(payload?.error ?? "Could not select this resume for comparisons.");

      setIsActiveForComparison(true);
      setSaveLabel("Selected for vacancy comparisons");
    } catch (error) {
      setSaveLabel(error instanceof Error ? error.message : "Could not select this resume for comparisons.");
    } finally {
      setIsActivatingForComparison(false);
    }
  }, [documentId, saveDraft]);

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
    if (activeTab !== "preview") return;
    const controller = new AbortController();
    const timeoutId = window.setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/resume-builder/${documentId}/layout-analysis`,
          {
            method: "POST",
            signal: controller.signal,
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

        if (controller.signal.aborted) return;
        setLayoutPageCount(payload.analysis.pageCount ?? null);
        setLayoutWarning(payload.analysis.warning ?? null);
        setAtsTemplateWarning(payload.analysis.atsWarning ?? null);
      } catch {
        if (controller.signal.aborted) return;
        setLayoutPageCount(null);
        setLayoutWarning(null);
        setAtsTemplateWarning(null);
      }
    }, 250);

    return () => { window.clearTimeout(timeoutId); controller.abort(); };
  }, [activeTab, documentId, previewDraft, previewTemplateId]);

  const handleDownloadPdf = React.useCallback(async () => {
    setIsExporting(true);
    const downloadWindow = window.open("", "_blank");
    if (downloadWindow) downloadWindow.opener = null;

    try {
      await saveQueue.run(async () => {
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

      if (downloadWindow) downloadWindow.location.href = payload.downloadUrl;
      else window.location.assign(payload.downloadUrl);
      });
    } catch (error) {
      downloadWindow?.close();
      setSaveLabel(
        error instanceof Error ? error.message : "PDF export failed"
      );
    } finally {
      setIsExporting(false);
    }
  }, [documentId, draft, selectedTemplateId, title, saveQueue]);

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
          templateId: selectedTemplateId,
        }),
      });

      const payload = (await response.json().catch(() => null)) as
        | { error?: string; atsCheck?: AtsCheckResult }
        | null;

      if (!response.ok || !payload?.atsCheck) {
        throw new Error(payload?.error ?? "ATS check failed.");
      }

      setAtsCheck(payload.atsCheck);
      setAtsSnapshot(snapshot);
    } catch (error) {
      setSaveLabel(error instanceof Error ? error.message : "ATS check failed");
    } finally {
      setIsChecking(false);
    }
  }, [documentId, draft, selectedTemplateId, snapshot]);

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
            templateId: selectedTemplateId,
          }),
        }
      );

      const payload = (await response.json().catch(() => null)) as
        | { error?: string; suggestions?: ResumeBuilderAiSuggestions }
        | null;

      if (!response.ok || !payload?.suggestions) {
        throw new Error(payload?.error ?? "AI suggestions failed.");
      }

      setAiBaseline(draft);
      setAiSnapshot(snapshot);
      setAiSuggestions(payload.suggestions);
      setAiSuggestionRevision((current) => current + 1);
    } catch (error) {
      setSaveLabel(
        error instanceof Error ? error.message : "AI suggestions failed"
      );
    } finally {
      setIsGeneratingAi(false);
    }
  }, [documentId, draft, selectedTemplateId, snapshot]);

  const applyAiSkills = React.useCallback((
    current: ResumeBuilderData,
    nextSkills?: ResumeBuilderAiSuggestions["skills"]
  ) => {
    const sourceSkills = nextSkills ?? aiSuggestions?.skills;

    if (!sourceSkills) {
      return current.skills;
    }

    return {
      testing: mergeUniqueStrings(current.skills.testing, sourceSkills.testing),
      tools: mergeUniqueStrings(current.skills.tools, sourceSkills.tools),
      web: mergeUniqueStrings(current.skills.web, sourceSkills.web),
      databases: mergeUniqueStrings(current.skills.databases, sourceSkills.databases),
      automation: mergeUniqueStrings(current.skills.automation, sourceSkills.automation),
      mobile: mergeUniqueStrings(current.skills.mobile, sourceSkills.mobile),
      processes: mergeUniqueStrings(current.skills.processes, sourceSkills.processes),
      other: mergeUniqueStrings(current.skills.other, sourceSkills.other),
    };
  }, [aiSuggestions]);

  const applyAiExperience = React.useCallback(
    (
      current: ResumeBuilderData,
      targetExperienceId?: string,
      nextExperience?: ResumeBuilderAiSuggestions["experience"]
    ) => {
      const sourceExperience = nextExperience ?? aiSuggestions?.experience;

      if (!sourceExperience) {
        return current.workExperience;
      }

      const suggestionMap = new Map(
        sourceExperience.map((item) => [item.experienceId, item.suggestedBullets])
      );

      return current.workExperience.map((item) => {
        if (targetExperienceId && item.id !== targetExperienceId) {
          return item;
        }

        const suggestedBullets = suggestionMap.get(item.id);

        return suggestedBullets && suggestedBullets.length > 0
          ? {
              ...item,
              bullets: suggestedBullets,
            }
          : item;
      });
    },
    [aiSuggestions]
  );

  return (
    <div className="flex w-full min-w-0 flex-col gap-6">
      <ResumeBuilderTopBar
        title={title}
        templateId={selectedTemplateId}
        isSaving={isSaving}
        isExporting={isExporting}
        isChecking={isChecking}
        isComparisonSource={isActiveForComparison}
        isActivatingForComparison={isActivatingForComparison}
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
        onPreview={openPreview}
        onDownload={() => void handleDownloadPdf()}
        onRunAtsCheck={() => void handleRunAtsCheck()}
        onActivateForComparison={() => void activateForComparison()}
        activeTab={activeTab}
        onTabChange={(tab) => {
          if (tab === "preview") openPreview();
          else setActiveTab(tab);
        }}
        onImport={() => setIsImportOpen(true)}
      />

      <Dialog open={isImportOpen} onOpenChange={setIsImportOpen}>
        <DialogContent className="max-w-2xl overflow-y-auto border-0 bg-transparent shadow-none" aria-label="Import PDF Resume">
          <div className="mb-2 flex justify-end"><DialogClose render={<Button size="sm" variant="secondary" type="button" />}>Close</DialogClose></div>
          <ResumeBuilderImportPanel
            documentId={documentId}
            onApplied={(data) => {
              setDraft(data);
              setIsDirty(true);
              setSaveLabel("Imported data applied");
              setIsImportOpen(false);
            }}
          />
        </DialogContent>
      </Dialog>

      <nav aria-label={uk ? "Розділи резюме" : "Resume sections"} data-native-i18n
        className="grid min-w-0 grid-cols-2 gap-1.5 sm:grid-cols-4 lg:hidden">
        {resumeSections.map(([id, en, ua]) => <a key={id} href={`#resume-section-${id}`}
          className="flex min-h-10 min-w-0 items-center justify-center rounded-lg border border-border bg-card px-2 py-1.5 text-center text-xs font-medium text-card-foreground [overflow-wrap:anywhere] hover:bg-muted">
          {uk ? ua : en}
        </a>)}
      </nav>

      <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
        <aside className="sticky top-36 hidden max-h-[calc(100vh-10rem)] overflow-y-auto self-start rounded-xl border border-border bg-card lg:block">
          <div className="border-b border-border px-4 py-3 text-sm font-semibold text-card-foreground" data-native-i18n>
            {uk ? "Розділи резюме" : "Section Navigator"}
          </div>
          <nav aria-label={uk ? "Розділи резюме" : "Resume sections"} data-native-i18n className="grid gap-1 p-2">
            {resumeSections.map(([id, en, ua]) => <a key={id} href={`#resume-section-${id}`}
              className="rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground">
              {uk ? ua : en}
            </a>)}
          </nav>
        </aside>
        <div className="min-w-0">
        <fieldset disabled={isExporting} className={cn("mx-auto w-full min-w-0 max-w-4xl", activeTab !== "edit" && "hidden")}>
          <ResumeBuilderEditorPanel
            documentId={documentId}
            resume={draft}
            validationMessages={validationMessages}
            vacancyKeywords={pendingVacancyKeywords}
            onAddVacancyKeyword={(keyword) => {
              const group = getVacancyKeywordSkillGroup(keyword);
              setDraft((current) => {
                if (hasResumeSkill(current.skills, keyword)) return current;

                return {
                  ...current,
                  skills: {
                    ...current.skills,
                    [group]: mergeUniqueStrings(current.skills[group], [keyword]),
                  },
                };
              });
              setPendingVacancyKeywords((current) => current.filter((item) => item !== keyword));
              setIsDirty(true);
              setSaveLabel(`Added verified skill to ${group}`);
            }}
            onChange={(next) => {
              setDraft(next);
              setIsDirty(true);
              setSaveLabel("Unsaved changes");
            }}
          />
        </fieldset>
        <section className={cn(activeTab !== "preview" && "hidden")}>
          <ResumeBuilderPreviewPanel
            resume={previewDraft}
            templateId={previewTemplateId}
            pageCount={layoutPageCount}
            warning={layoutWarning}
            atsWarning={atsTemplateWarning}
          />
        </section>
        <section className={cn("mx-auto w-full min-w-0 max-w-5xl", activeTab !== "ats" && "hidden")}>
          {atsCheck && atsSnapshot !== snapshot ? <p role="status" className="mb-3 text-sm text-warning-foreground">Текст або шаблон змінено. Запустіть ATS-перевірку повторно.</p> : null}
          <ResumeBuilderAtsPanel result={atsSnapshot === snapshot ? atsCheck : null} isChecking={isChecking} />
        </section>
        <section className={cn("mx-auto w-full min-w-0 max-w-5xl", activeTab !== "ai" && "hidden")}>
          <ResumeBuilderAiPanel
            key={`ai-suggestions-${aiSuggestionRevision}`}
            suggestions={aiSnapshot === snapshot ? aiSuggestions : null}
            baseline={aiBaseline}
            isGenerating={isGeneratingAi}
            canApplyExperience={
              draft.workExperience.length > 0 &&
              Boolean(aiSuggestions?.experience.some((item) => item.suggestedBullets.length > 0))
            }
            onGenerate={() => void handleGenerateAi()}
            onApplyAll={(nextSuggestions) => {
              if (!nextSuggestions) {
                return;
              }

              startTransition(() => {
                setDraft((current) => ({
                  ...current,
                  summary: nextSuggestions.summary,
                  skills: applyAiSkills(current, nextSuggestions.skills),
                  workExperience: applyAiExperience(
                    current,
                    undefined,
                    nextSuggestions.experience
                  ),
                }));
                setIsDirty(true);
                setSaveLabel("AI suggestions applied to resume");
              });
            }}
            onApplySummary={(summary) => {
              if (!summary.trim()) {
                return;
              }

              startTransition(() => {
                setDraft((current) => ({
                  ...current,
                  summary,
                }));
                setIsDirty(true);
                setSaveLabel("AI summary applied to resume");
              });
            }}
            onApplySkills={(skills) => {
              if (!skills) {
                return;
              }

              startTransition(() => {
                setDraft((current) => ({
                  ...current,
                  skills: applyAiSkills(current, skills),
                }));
                setIsDirty(true);
                setSaveLabel("AI skill suggestions applied to resume");
              });
            }}
            onApplyExperience={(experience) => {
              if (!experience || draft.workExperience.length === 0) {
                return;
              }

              startTransition(() => {
                setDraft((current) => ({
                  ...current,
                  workExperience: applyAiExperience(current, undefined, experience),
                }));
                setIsDirty(true);
                setSaveLabel("AI experience bullets applied to resume");
              });
            }}
            onApplyExperienceItem={(experienceId, bullets) => {
              if (!experienceId || bullets.length === 0) {
                return;
              }

              startTransition(() => {
                setDraft((current) => ({
                  ...current,
                  workExperience: current.workExperience.map((item) =>
                    item.id === experienceId
                      ? {
                          ...item,
                          bullets,
                        }
                      : item
                  ),
                }));
                setIsDirty(true);
                setSaveLabel("AI suggestions applied to one experience block");
              });
            }}
            onClear={() => {
              setAiSuggestions(null);
              setAiSuggestionRevision((current) => current + 1);
            }}
          />
        </section>
        </div>
      </div>
    </div>
  );
}
