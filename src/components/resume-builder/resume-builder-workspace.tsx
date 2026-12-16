"use client";

import { useLanguage } from "@/components/providers/language-provider";
import * as React from "react";
import { startTransition } from "react";

import { ChevronDownIcon, ListIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { atsCheckResultSchema } from "@/features/ats/schemas";
import type { AtsCheckResult } from "@/features/ats/types";
import type { ResumeBuilderAiSuggestions } from "@/features/resume-builder/ai";
import { resumeBuilderDataSchema, resumeBuilderDocumentRecordSchema } from "@/features/resume-builder/schemas";
import type { ResumeBuilderData } from "@/features/resume-builder/types";
import { getVacancyKeywordSkillGroup, hasResumeSkill } from "@/features/resume-builder/vacancy-keywords";
import { useResumeBuilderSave } from "./use-resume-builder-save";
import { cn } from "@/lib/utils";
import { ResumeBuilderAtsPanel } from "@/components/resume-builder/resume-builder-ats-panel";
import { ResumeBuilderAiPanel } from "@/components/resume-builder/resume-builder-ai-panel";
import { ResumeBuilderEditorPanel } from "@/components/resume-builder/resume-builder-editor-panel";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { ResumeBuilderImportPanel } from "@/components/resume-builder/resume-builder-import-panel";
import { ResumeBuilderPreviewPanel } from "@/components/resume-builder/resume-builder-preview-panel";
import { BuilderActions, MobileAppearance, ResumeBuilderTopBar, type BuilderNotice, type WorkspaceTab } from "./resume-builder-top-bar";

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
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [showImport, setShowImport] = React.useState(false);
  const [isApplying, setIsApplying] = React.useState(false);
  const focusAfterDialog = React.useRef("resume-actions");
  const [notice, setNotice] = React.useState<BuilderNotice | null>(null);
  const [atsFailed, setAtsFailed] = React.useState(false);
  const [selectedTemplateId, setSelectedTemplateId] =
    React.useState<"ats-classic" | "modern-two-column">(templateId);
  const [draft, setDraft] = React.useState(resume);
  const { snapshot, saveState, isSaving, saveDraft, markDirty } =
    useResumeBuilderSave(documentId, title, draft, selectedTemplateId);
  const [atsSnapshot, setAtsSnapshot] = React.useState<string | null>(null);
  const [photoPending, setPhotoPending] = React.useState(false);
  const [isExporting, setIsExporting] = React.useState(false);
  const [isChecking, setIsChecking] = React.useState(false);
  const [isGeneratingAi, setIsGeneratingAi] = React.useState(false);
  const [isActivatingForComparison, setIsActivatingForComparison] = React.useState(false);
  const [isActiveForComparison, setIsActiveForComparison] = React.useState(isComparisonSource);
  const [aiSuggestionRevision, setAiSuggestionRevision] = React.useState(0);
  const [atsCheck, setAtsCheck] = React.useState<AtsCheckResult | null>(null);
  const [analysis, setAnalysis] = React.useState<{
    draft: ResumeBuilderData;
    templateId: typeof templateId;
    pageCount: number | null;
    warning: string | null;
    atsWarning: string | null;
  } | null>(null);
  const layout = analysis?.draft === draft && analysis.templateId === selectedTemplateId ? analysis : null;
  const [aiSuggestions, setAiSuggestions] =
    React.useState<ResumeBuilderAiSuggestions | null>(null);
  const [aiBaseline, setAiBaseline] = React.useState(resume);
  const [aiSnapshot, setAiSnapshot] = React.useState<string | null>(null);
  const [pendingVacancyKeywords, setPendingVacancyKeywords] = React.useState(vacancyKeywords);

  const validateDraft = React.useCallback((value: ResumeBuilderData) => {
    const messages: string[] = [];
    const result = resumeBuilderDataSchema.safeParse(value);

    if (!result.success) {
      messages.push(uk ? "Перевірте формат заповнених полів." : "Check the format of your entries.");
    }

    if (!value.personalInfo.firstName.trim() || !value.personalInfo.lastName.trim()) {
      messages.push(uk ? "Додайте ім’я та прізвище." : "Add your first and last name.");
    }

    if (!value.personalInfo.jobTitle.trim()) {
      messages.push(uk ? "Укажіть бажану посаду." : "Add your target role.");
    }

    if (!value.personalInfo.location.trim()) {
      messages.push(uk ? "Укажіть місце перебування." : "Add your location.");
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.personalInfo.email.trim())) {
      messages.push(uk ? "Укажіть дійсну електронну адресу." : "Enter a valid email address.");
    }
    if (!/^\+?[\d\s().-]+$/.test(value.personalInfo.phone.trim()) || value.personalInfo.phone.replace(/\D/g, "").length < 7 || value.personalInfo.phone.replace(/\D/g, "").length > 15) {
      messages.push(uk ? "Перевірте номер телефону та код країни." : "Check your phone number and country code.");
    }

    if (!value.summary.trim()) {
      messages.push(uk ? "Коротко опишіть свій професійний досвід." : "Add a short professional summary.");
    }

    if (value.workExperience.length === 0) {
      messages.push(uk ? "Додайте хоча б одне місце роботи." : "Add at least one work experience entry.");
    }

    if (value.education.length === 0) {
      messages.push(uk ? "Додайте інформацію про освіту." : "Add your education.");
    }

    return messages;
  }, [uk]);
  const validationMessages = React.useMemo(
    () => validateDraft(draft),
    [draft, validateDraft]
  );

  const activateForComparison = React.useCallback(async () => {
    if (photoPending || isSaving || isExporting || isActivatingForComparison || isActiveForComparison) return;
    setIsActivatingForComparison(true);
    setNotice(null);
    try {
      // Picking a comparison source is not itself a save confirmation.
      if ((saveState === "dirty" || saveState === "error") && !(await saveDraft())) return;
      const response = await fetch(`/api/resume-builder/${documentId}/set-active`, { method: "POST" });
      if (!response.ok) throw new Error();
      const receipt = resumeBuilderDocumentRecordSchema.parse((await response.json()).document);
      if (receipt.document.id !== documentId || receipt.document.status !== "active") throw new Error();
      setIsActiveForComparison(true);
      setNotice("compared");
    } catch {
      setNotice("comparisonError");
    } finally {
      setIsActivatingForComparison(false);
    }
  }, [documentId, isActivatingForComparison, isActiveForComparison, isExporting, isSaving, photoPending, saveDraft, saveState]);

  // The preview only mounts while selected. Switch its source immediately so
  // an old PDF or warning cannot be mistaken for the newly selected template.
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
              data: draft,
              templateId: selectedTemplateId,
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
        setAnalysis({
          draft,
          templateId: selectedTemplateId,
          pageCount: payload.analysis.pageCount ?? null,
          warning: payload.analysis.warning ?? null,
          atsWarning: payload.analysis.atsWarning ?? null,
        });
      } catch {
        if (!controller.signal.aborted) setAnalysis(null);
      }
    }, 250);

    return () => { window.clearTimeout(timeoutId); controller.abort(); };
  }, [activeTab, documentId, draft, selectedTemplateId]);

  const handleDownloadPdf = React.useCallback(async () => {
    if (photoPending || isExporting || isSaving || isActivatingForComparison) return;
    setIsExporting(true);
    setNotice(null);
    let downloadWindow: Window | null = null;
    try {
      downloadWindow = window.open("", "_blank");
      if (downloadWindow) downloadWindow.opener = null;
      if (!(await saveDraft())) {
        downloadWindow?.close();
        return;
      }
      const response = await fetch(`/api/resume-builder/${documentId}/export-pdf`, { method: "POST" });
      if (!response.ok) throw new Error();
      const { downloadUrl } = await response.json();
      if (typeof downloadUrl !== "string" || !downloadUrl.trim()) throw new Error();
      const url = new URL(downloadUrl, window.location.origin);
      if (url.origin !== window.location.origin && url.protocol !== "https:") throw new Error();
      if (downloadWindow && !downloadWindow.closed) downloadWindow.location.href = url.href;
      else window.location.assign(url.href);
    } catch {
      downloadWindow?.close();
      setNotice("exportError");
    } finally {
      setIsExporting(false);
    }
  }, [documentId, isActivatingForComparison, isExporting, isSaving, photoPending, saveDraft]);

  const handleRunAtsCheck = React.useCallback(async () => {
    if (isChecking || isExporting) return;
    setActiveTab("ats");
    setIsChecking(true);
    setAtsCheck(null);
    setAtsFailed(false);
    try {
      const response = await fetch(`/api/resume-builder/${documentId}/ats-check`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ data: draft, templateId: selectedTemplateId }),
      });
      if (!response.ok) throw new Error();
      const result = atsCheckResultSchema.parse((await response.json()).atsCheck);
      if (result.resumeId !== documentId) throw new Error();
      setAtsCheck(result);
      setAtsSnapshot(snapshot);
    } catch {
      setAtsFailed(true);
    } finally {
      setIsChecking(false);
    }
  }, [documentId, draft, isChecking, isExporting, selectedTemplateId, snapshot]);

  const handleGenerateAi = React.useCallback(async () => {
    setIsGeneratingAi(true);
    setNotice(null);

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
    } catch {
      setNotice("aiError");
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

  const appearance = {
    templateId: selectedTemplateId,
    density: draft.layout.density,
    isExporting,
    onTemplateChange: (next: typeof selectedTemplateId) => {
      if (next === selectedTemplateId) return;
      setSelectedTemplateId(next);
      markDirty();
    },
    onDensityChange: (density: ResumeBuilderData["layout"]["density"]) => {
      if (density === draft.layout.density) return;
      setDraft(current => ({ ...current, layout: { ...current.layout, density } }));
      markDirty();
    },
  };

  const actions = {
    photoPending,
    isSaving,
    isChecking,
    isComparisonSource: isActiveForComparison,
    isActivatingForComparison,
    onSave: () => {
      setDialogOpen(false);
      void saveDraft();
    },
    onImport: () => {
      if (!dialogOpen) focusAfterDialog.current = "resume-import";
      setShowImport(true);
      setDialogOpen(true);
    },
    onRunAtsCheck: () => {
      focusAfterDialog.current = "resume-tab-ats";
      setDialogOpen(false);
      void handleRunAtsCheck();
    },
    onPreview: () => {
      focusAfterDialog.current = "resume-tab-preview";
      setDialogOpen(false);
      setActiveTab("preview");
    },
    onActivateForComparison: () => {
      setDialogOpen(false);
      void activateForComparison();
    },
  };

  const panelProps = (tab: WorkspaceTab) => ({
    role: "tabpanel",
    id: `resume-panel-${tab}`,
    "aria-labelledby": `resume-tab-${tab}`,
    hidden: activeTab !== tab,
    tabIndex: 0,
    className: "min-w-0 scroll-mt-16 sm:scroll-mt-64",
  });

  // Wrapping controls and save/validation notices change the sticky bar's height.
  // Update just the navigator's CSS offset, without rerendering the draft.
  const toolbarRef = React.useRef<HTMLDivElement>(null);
  const navigatorRef = React.useRef<HTMLElement>(null);
  React.useEffect(() => {
    const toolbar = toolbarRef.current;
    const navigation = navigatorRef.current;
    if (!toolbar || !navigation || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      navigation.style.setProperty("--builder-bar-height", `${toolbar.offsetHeight}px`);
    });
    observer.observe(toolbar, { box: "border-box" });
    return () => observer.disconnect();
  }, []);

  const sectionsLabel = uk ? "Розділи резюме" : "Resume sections";
  const jumpToSection = (event: React.MouseEvent<HTMLAnchorElement>) => {
    const section = document.getElementById(event.currentTarget.hash.slice(1));
    if (!section) return;
    event.preventDefault();
    const menu = event.currentTarget.closest("details");
    if (menu) menu.open = false;
    section.focus({ preventScroll: true });
    section.scrollIntoView({ block: "start" });
  };
  const sectionLinks = resumeSections.map(([id, en, ua]) => (
    <a key={id} href={`#resume-section-${id}`} onClick={jumpToSection}
      className="flex min-h-11 min-w-0 items-center rounded-lg border border-border bg-card px-2 py-1.5 text-xs font-medium text-card-foreground wrap-anywhere hover:bg-muted sm:justify-center lg:min-h-9 lg:justify-start lg:border-0 lg:px-3 lg:text-sm lg:font-normal lg:text-muted-foreground lg:hover:text-foreground">
      {uk ? ua : en}
    </a>
  ));

  return (
    <div className="flex min-w-0 flex-col max-sm:-mx-1.5 sm:gap-6">
      <ResumeBuilderTopBar
        toolbarRef={toolbarRef}
        {...appearance}
        {...actions}
        title={title}
        saveState={saveState}
        notice={notice}
        onDownload={() => void handleDownloadPdf()}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        actionsOpen={dialogOpen}
        onActions={() => {
          focusAfterDialog.current = "resume-actions";
          setShowImport(false);
          setDialogOpen(true);
        }}
      />

      <Dialog open={dialogOpen} onOpenChange={open => { if (!isApplying) setDialogOpen(open); }}>
        <DialogContent
          data-native-i18n
          className={cn("gap-2 overflow-y-auto border-border bg-card px-3 pb-3 text-card-foreground max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:mx-auto max-sm:max-h-[min(77svh,640px)] max-sm:max-w-[505px] max-sm:rounded-b-none max-sm:pb-[max(12px,env(safe-area-inset-bottom))]",
            showImport && "sm:max-w-2xl")}
          initialFocus={() => document.getElementById(showImport ? "resume-choose-pdf" : "resume-dialog-close")}
          finalFocus={() => document.getElementById(focusAfterDialog.current)}
        >
          <div className="sticky top-0 z-10 flex min-h-[59px] items-center justify-between gap-2 border-b bg-card">
            <DialogTitle className="text-[17px] text-foreground">
              {showImport ? (uk ? "Імпортувати PDF" : "Import PDF") : (uk ? "Дії" : "Actions")}
            </DialogTitle>
            <DialogClose id="resume-dialog-close" aria-label={uk ? "Закрити" : "Close"} disabled={isApplying}
              render={<Button size="icon" variant="ghost" type="button" />}>
              <XIcon />
            </DialogClose>
          </div>
          {showImport ? (
            <ResumeBuilderImportPanel
              documentId={documentId}
              onApplyingChange={setIsApplying}
              disabled={isSaving || isExporting || photoPending}
              onApplied={data => {
                setDraft(data);
                markDirty();
                setDialogOpen(false);
                setActiveTab("edit");
              }}
            />
          ) : (
            <BuilderActions {...actions} isExporting={isExporting} mobile />
          )}
        </DialogContent>
      </Dialog>

      <section {...panelProps("edit")}>
        {activeTab === "edit" && <MobileAppearance {...appearance} />}
        <details data-native-i18n className="group mb-2.5 rounded-[18px] border bg-card px-3 py-0.5 shadow-sm sm:hidden">
          <summary className="flex min-h-11 items-center justify-between gap-2 text-sm font-semibold [&::-webkit-details-marker]:hidden">
            <span className="flex items-center gap-1.5"><ListIcon className="size-4 text-primary" />{sectionsLabel}</span>
            <ChevronDownIcon className="size-4 text-muted-foreground transition-transform group-open:rotate-180" />
          </summary>
          <nav aria-label={sectionsLabel} className="grid min-w-0 grid-cols-2 gap-1.5 pb-2">{sectionLinks}</nav>
        </details>
        <nav data-native-i18n aria-label={sectionsLabel} className="mb-6 hidden min-w-0 gap-1.5 sm:grid sm:grid-cols-4 lg:hidden">
          {sectionLinks}
        </nav>
        <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
          <aside ref={navigatorRef} data-native-i18n
            className="sticky top-[var(--nav-top)] hidden max-h-[calc(100vh-var(--nav-top)-1rem)] overflow-y-auto self-start rounded-xl border border-border bg-card [--nav-top:4.5rem] lg:block [@media(min-height:640px)]:[--nav-top:calc(var(--builder-bar-height,11rem)+1rem)]">
            <div className="border-b border-border px-4 py-3 text-sm font-semibold text-card-foreground">
              {uk ? sectionsLabel : "Section Navigator"}
            </div>
            <nav aria-label={sectionsLabel} className="grid gap-1 p-2">{sectionLinks}</nav>
          </aside>
          <fieldset disabled={isExporting} className="mx-auto w-full min-w-0 max-w-4xl">
            <ResumeBuilderEditorPanel
              documentId={documentId}
              resume={draft}
              onPhotoPendingChange={setPhotoPending}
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
                markDirty();
              }}
              onChange={(next) => {
                setDraft(next);
                markDirty();
              }}
            />
          </fieldset>
        </div>
      </section>

      <section {...panelProps("preview")}>
        {activeTab === "preview" && <MobileAppearance {...appearance} />}
        <div className="mx-auto max-w-5xl">
          {activeTab === "preview" && <ResumeBuilderPreviewPanel
            resume={draft}
            templateId={selectedTemplateId}
            pageCount={layout?.pageCount ?? null}
            warning={layout?.warning ?? null}
            atsWarning={layout?.atsWarning ?? null}
          />}
        </div>
      </section>

      <section {...panelProps("ats")} aria-busy={isChecking}>
        {activeTab === "ats" && <MobileAppearance {...appearance} />}
        <div className="mx-auto w-full min-w-0 max-w-5xl">
          <div data-native-i18n className="mb-3 space-y-2">
            <Button type="button" disabled={isChecking || isExporting} onClick={() => void handleRunAtsCheck()}>
              {isChecking ? (uk ? "Перевірка…" : "Checking…") : (uk ? "Перевірити ATS" : "Run ATS check")}
            </Button>
            {atsFailed ? (
              <p role="alert" className="text-sm text-foreground">
                {uk ? "Не вдалося перевірити резюме. Спробуйте ще раз." : "Couldn’t check the resume. Try again."}
              </p>
            ) : atsCheck && atsSnapshot !== snapshot ? (
              <p role="status" className="text-sm text-warning-foreground">
                {uk ? "Текст або шаблон змінено. Повторіть перевірку ATS." : "The resume or template changed. Run the ATS check again."}
              </p>
            ) : null}
          </div>
          {activeTab === "ats" && <ResumeBuilderAtsPanel result={atsSnapshot === snapshot ? atsCheck : null} isChecking={isChecking} />}
        </div>
      </section>

      <section {...panelProps("ai")}>
        {activeTab === "ai" && <MobileAppearance {...appearance} />}
        <fieldset disabled={isExporting} className="mx-auto w-full min-w-0 max-w-5xl">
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
                markDirty();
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
                markDirty();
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
                markDirty();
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
                markDirty();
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
                markDirty();
              });
            }}
            onClear={() => {
              setAiSuggestions(null);
              setAiSuggestionRevision((current) => current + 1);
            }}
          />
        </fieldset>
      </section>
    </div>
  );
}
