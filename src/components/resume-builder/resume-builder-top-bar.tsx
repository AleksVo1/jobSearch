"use client";

import { Popover } from "@base-ui/react/popover";
import {
  CheckCircle2Icon, ChevronDownIcon, CircleAlertIcon, ClockIcon, DownloadIcon,
  EyeIcon, FileTextIcon, InfoIcon, LoaderCircleIcon, MoreHorizontalIcon,
  SaveIcon, UploadIcon,
} from "lucide-react";

import { ActionMenu } from "@/components/common/action-menu";
import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { NativeSelect } from "@/components/ui/native-select";
import type { ResumeBuilderDensity, ResumeBuilderTemplateId } from "@/features/resume-builder/types";
import { cn } from "@/lib/utils";
import type { SaveState } from "./use-resume-builder-save";

const tabs = ["edit", "preview", "ats", "ai"] as const;
export type WorkspaceTab = (typeof tabs)[number];
export type BuilderNotice = "exportError" | "comparisonError" | "compared" | "aiError";

type AppearanceProps = {
  templateId: ResumeBuilderTemplateId;
  density: ResumeBuilderDensity;
  isExporting: boolean;
  onTemplateChange: (templateId: ResumeBuilderTemplateId) => void;
  onDensityChange: (density: ResumeBuilderDensity) => void;
};

function templateHint(uk: boolean) {
  return uk
    ? "Для автоматичного читання резюме частіше підходить простий одноколонковий ATS Classic."
    : "The simple, single-column ATS Classic is often easier for applicant tracking systems to read.";
}

function TemplateInfo({ uk }: { uk: boolean }) {
  return (
    <Popover.Root>
      <Popover.Trigger type="button" aria-label={uk ? "Про шаблон ATS Classic" : "About ATS Classic"}
        className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:z-10 sm:size-9 sm:rounded-md sm:border-0 sm:text-inherit sm:hover:bg-primary/10 pointer-coarse:size-11">
        <InfoIcon aria-hidden="true" className="size-4" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner sideOffset={8} collisionPadding={12} className="z-[90]">
          <Popover.Popup data-native-i18n className="grid max-h-[var(--available-height)] w-72 max-w-[var(--available-width)] gap-1 overflow-y-auto rounded-xl border bg-popover p-3 text-popover-foreground shadow-lg">
            <Popover.Title className="text-sm font-semibold">{uk ? "Чому ATS Classic?" : "Why ATS Classic?"}</Popover.Title>
            <Popover.Description className="text-sm leading-snug text-muted-foreground">{templateHint(uk)}</Popover.Description>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

function AppearanceChoice({ label, selected, disabled, onSelect, children }: {
  label: string;
  selected: boolean;
  disabled: boolean;
  onSelect: () => void;
  children?: React.ReactNode;
}) {
  return (
    <div className={cn("inline-flex min-w-0 items-center rounded-md",
      selected ? "bg-card text-primary shadow-xs ring-1 ring-primary/35" : "text-muted-foreground")}>
      <button type="button" aria-pressed={selected} disabled={disabled} onClick={onSelect}
        className={cn("min-h-9 min-w-0 rounded-md py-1.5 pl-2 text-xs leading-tight font-medium hover:bg-primary/5 disabled:opacity-50 pointer-coarse:min-h-11 @min-[34rem]:pl-3 @min-[34rem]:text-[13px]",
          children ? "pr-0.5" : "pr-2 @min-[34rem]:pr-3")}>
        {label}
      </button>
      {children}
    </div>
  );
}

// First control in the selected panel so Tab naturally leaves the tablist
// for the active view. Visually this completes the toolbar on small screens.
export function MobileAppearance({ templateId, density, isExporting, onTemplateChange, onDensityChange }: AppearanceProps) {
  const uk = useLanguage().language === "uk";
  const modern = uk ? "Сучасний двоколонковий" : "Modern two-column";
  const comfortable = uk ? "Звичайна" : "Comfortable";
  const compact = uk ? "Компактна" : "Compact";

  return (
    <div data-native-i18n className="mb-2.5 rounded-b-[18px] border border-t-0 bg-card px-3 pb-2 shadow-sm sm:hidden">
      <details className="group border-t border-border">
        <summary className="flex min-h-[49px] items-center justify-between gap-2 pt-1 text-[13px] font-semibold [&::-webkit-details-marker]:hidden">
          <span>
            {uk ? "Шаблон і щільність" : "Template and density"}
            <small className="mt-0.5 block text-[11px] leading-snug font-normal text-muted-foreground">
              {templateId === "ats-classic" ? "ATS Classic" : modern} · {density === "compact" ? compact : comfortable}
            </small>
          </span>
          <ChevronDownIcon className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
        </summary>
        <div className="grid gap-2 pt-2 pb-1">
          <div className="flex min-w-0 items-end gap-1.5">
            <label className="grid min-w-0 flex-1 gap-1 text-xs font-semibold">
              {uk ? "Шаблон" : "Template"}
              <NativeSelect value={templateId} disabled={isExporting} className="bg-muted text-sm font-normal"
                onChange={e => onTemplateChange(e.target.value === "modern-two-column" ? "modern-two-column" : "ats-classic")}>
                <option value="ats-classic">ATS Classic</option>
                <option value="modern-two-column">{modern}</option>
              </NativeSelect>
            </label>
            {templateId === "ats-classic" && <TemplateInfo uk={uk} />}
          </div>
          <label className="grid gap-1 text-xs font-semibold">
            {uk ? "Щільність" : "Density"}
            <NativeSelect value={density} disabled={isExporting} className="bg-muted text-sm font-normal"
              onChange={e => onDensityChange(e.target.value === "compact" ? "compact" : "comfortable")}>
              <option value="comfortable">{comfortable}</option>
              <option value="compact">{compact}</option>
            </NativeSelect>
          </label>
          {templateId === "modern-two-column" ? (
            <p className="text-xs text-muted-foreground">{templateHint(uk)}</p>
          ) : null}
        </div>
      </details>
    </div>
  );
}

type ActionProps = {
  photoPending?: boolean;
  isSaving: boolean;
  isExporting: boolean;
  isChecking: boolean;
  isComparisonSource: boolean;
  isActivatingForComparison: boolean;
  onSave: () => void;
  onPreview: () => void;
  onRunAtsCheck: () => void;
  onActivateForComparison: () => void;
  onImport: () => void;
};

export function BuilderActions({
  photoPending, isSaving, isExporting, isChecking, isComparisonSource, isActivatingForComparison,
  onSave, onPreview, onRunAtsCheck, onActivateForComparison, onImport, mobile = false,
}: ActionProps & { mobile?: boolean }) {
  const uk = useLanguage().language === "uk";
  const busy = isSaving || isExporting || isActivatingForComparison;
  const action = "flex min-w-0 items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-muted disabled:opacity-60 max-sm:min-h-[46px] max-sm:font-semibold [&_svg]:size-4 [&_svg]:shrink-0 max-sm:[&_svg]:text-primary";
  return (
    <div data-native-i18n className="grid min-w-0 gap-1">
      <button type="button" className={action} disabled={busy} onClick={onSave}>
        <SaveIcon />{isSaving ? (uk ? "Збереження…" : "Saving…") : (uk ? "Зберегти чернетку" : "Save draft")}
      </button>
      {mobile && (
        <button type="button" className={action} disabled={busy || photoPending} onClick={onImport}>
          <UploadIcon />{uk ? "Імпортувати PDF" : "Import PDF"}
        </button>
      )}
      <button type="button" className={action} disabled={isChecking || isExporting} onClick={onRunAtsCheck}>
        <CheckCircle2Icon />{isChecking ? (uk ? "Перевірка…" : "Checking…") : (uk ? "Перевірити ATS" : "Run ATS check")}
      </button>
      <button type="button" className={action} onClick={onPreview}>
        <EyeIcon />{uk ? "Перегляд PDF" : "PDF preview"}
      </button>
      <button type="button" className={action} disabled={busy || photoPending || isComparisonSource} onClick={onActivateForComparison}>
        <FileTextIcon />
        {isComparisonSource ? (uk ? "Використовується для порівняння" : "Used for comparisons")
          : isActivatingForComparison ? (uk ? "Вибираємо резюме…" : "Selecting resume…")
          : (uk ? "Використати для порівняння" : "Use for comparisons")}
      </button>
    </div>
  );
}

export function ResumeBuilderTopBar({
  toolbarRef, title, templateId, density, saveState = "loaded", notice, onTemplateChange, onDensityChange,
  onDownload, onActions, actionsOpen, activeTab, onTabChange, ...actions
}: AppearanceProps & ActionProps & {
  toolbarRef: React.Ref<HTMLDivElement>;
  title: string;
  saveState: SaveState;
  notice: BuilderNotice | null;
  onDownload: () => void;
  onActions: () => void;
  actionsOpen: boolean;
  activeTab: WorkspaceTab;
  onTabChange: (tab: WorkspaceTab) => void;
}) {
  const { language, t } = useLanguage();
  const uk = language === "uk";
  const { photoPending, isExporting, isSaving, isActivatingForComparison, onImport } = actions;
  const busy = isSaving || isExporting || isActivatingForComparison;
  const choiceGroup = "inline-flex min-w-0 items-stretch gap-0.5 rounded-lg bg-muted p-0.5";
  const defaultTitle = title === "Smoke ATS Resume" || title === "New ATS Resume";
  const draftTitle = uk && title === "My Resume" ? "Моє резюме" : title;
  const status = {
    loaded: [FileTextIcon, uk ? "Чернетку завантажено" : "Draft loaded", "bg-muted text-muted-foreground"],
    saving: [LoaderCircleIcon, uk ? "Збереження…" : "Saving…", "bg-warning text-warning-foreground"],
    dirty: [ClockIcon, uk ? "Незбережені зміни" : "Unsaved changes", "bg-warning text-warning-foreground"],
    saved: [CheckCircle2Icon, uk ? "Зміни збережено" : "Changes saved", "bg-success text-success-foreground"],
    error: [CircleAlertIcon, uk ? "Не вдалося підтвердити збереження" : "Couldn’t confirm the save", "bg-destructive/10 text-foreground"],
  } as const;
  const [StatusIcon, statusText, statusTone] = status[saveState];
  const feedback = {
    exportError: uk ? "Не вдалося підготувати PDF. Спробуйте завантажити ще раз." : "Couldn’t prepare the PDF. Try downloading it again.",
    comparisonError: uk ? "Не вдалося підтвердити вибір резюме. Повторіть дію." : "Couldn’t confirm the selection. Try selecting the resume again.",
    compared: uk ? "Це резюме вибрано для порівняння з вакансіями." : "This resume is selected for job comparisons.",
    aiError: uk ? "Не вдалося отримати підказки ШІ. Спробуйте ще раз." : "Couldn’t get AI suggestions. Try again.",
  };
  const download = isExporting ? (uk ? "Підготовка PDF…" : "Preparing PDF…") : t("Download PDF");
  const tabLabels = { edit: uk ? "Редактор" : "Edit", preview: uk ? "Перегляд" : "Preview", ats: "ATS", ai: uk ? "ШІ" : "AI" };

  return (
    <Card ref={toolbarRef} data-native-i18n className="min-w-0 bg-card py-0 max-sm:rounded-t-[18px] max-sm:rounded-b-none max-sm:border-b-0 sm:[@media(min-height:640px)]:sticky sm:top-0 sm:z-30 sm:shadow-sm">
      <CardContent className="@container flex flex-col gap-2 px-3 pt-3 pb-2 sm:gap-3 sm:p-4">
        <div className="flex flex-col gap-2 @min-[38rem]:flex-row @min-[38rem]:items-center @min-[38rem]:justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex items-start gap-2 sm:items-center">
              <span className="grid size-[37px] shrink-0 place-items-center rounded-xl bg-accent text-primary sm:size-4 sm:bg-transparent">
                <FileTextIcon className="size-[19px] sm:size-4" />
              </span>
              <div className="min-w-0">
                <h1 className="text-[clamp(18px,5.7vw,24px)] leading-tight font-semibold tracking-tight text-foreground sm:truncate sm:text-base sm:tracking-normal">
                  <span className="sm:hidden">{uk ? "Конструктор резюме" : "Resume builder"}</span>
                  <span className="hidden sm:inline">{defaultTitle ? t("Resume Builder") : draftTitle}</span>
                </h1>
                {!defaultTitle && <p className="mt-0.5 text-xs text-muted-foreground wrap-anywhere sm:hidden">{draftTitle}</p>}
              </div>
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-x-2 sm:mt-0.5 sm:ml-6">
              <span role="status" aria-live="polite" data-draft-state={saveState}
                className={cn("inline-flex flex-wrap items-center gap-x-1.5 rounded-lg px-2 py-1.5 text-xs leading-snug sm:bg-transparent sm:p-0", statusTone)}>
                <StatusIcon className={cn("size-3.5 shrink-0 sm:hidden", saveState === "saving" && "motion-safe:animate-spin")} />
                {statusText}
                {photoPending && <span data-photo-state="uploading">{uk ? "· Фото завантажується…" : "· Uploading photo…"}</span>}
              </span>
              {saveState === "error" && (
                <button type="button" className="min-h-11 text-xs font-medium text-primary underline underline-offset-2"
                  disabled={busy} onClick={actions.onSave}>
                  {uk ? "Повторити збереження" : "Retry save"}
                </button>
              )}
            </div>
          </div>
          <div className="grid shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-1.5 sm:grid-cols-[1fr_1fr_auto] @min-[38rem]:flex">
            <Button id="resume-import" size="sm" variant="outline" type="button" disabled={busy || photoPending} className="hidden sm:inline-flex" onClick={onImport}>
              <UploadIcon data-icon="inline-start" />
              {uk ? "Імпортувати PDF" : "Import PDF"}
            </Button>
            <Button size="sm" type="button" onClick={onDownload} disabled={busy || photoPending} aria-busy={isExporting} aria-label={download}
              className="h-auto min-h-11 min-w-0 rounded-xl px-2 py-2 text-[13px] leading-tight font-semibold whitespace-normal sm:h-9 sm:min-h-9 sm:rounded-md sm:px-3 sm:font-medium">
              <DownloadIcon data-icon="inline-start" />
              {download}
            </Button>
            <div className="hidden sm:block">
              <ActionMenu popupClassName="bg-popover text-popover-foreground">
                <BuilderActions {...actions} />
              </ActionMenu>
            </div>
            <Button id="resume-actions" size="sm" type="button" variant="outline" aria-haspopup="dialog"
              aria-expanded={actionsOpen} className="h-11 rounded-xl px-2.5 text-[13px] font-semibold sm:hidden" onClick={onActions}>
              <MoreHorizontalIcon />{uk ? "Дії" : "Actions"}
            </Button>
          </div>
        </div>
        {notice && (
          <p role={notice === "compared" ? "status" : "alert"} className="text-sm text-foreground">
            {feedback[notice]}
          </p>
        )}

        <div className="grid min-w-0 gap-2 @min-[56rem]:grid-cols-[auto_minmax(0,1fr)] @min-[56rem]:items-center @min-[56rem]:gap-4">
          <div className="grid grid-cols-[1.1fr_1.2fr_0.85fr_0.85fr] gap-0.5 rounded-xl bg-muted p-[3px] sm:grid-cols-4 sm:gap-1 sm:rounded-none sm:bg-transparent sm:p-0" role="tablist"
            aria-label={uk ? "Вкладки конструктора" : "Resume builder tabs"}>
            {tabs.map((tab, index) => (
              <button key={tab} id={`resume-tab-${tab}`} type="button" role="tab" aria-selected={activeTab === tab}
                aria-controls={`resume-panel-${tab}`} tabIndex={activeTab === tab ? 0 : -1}
                className={cn("min-h-11 min-w-0 rounded-lg px-0.5 py-1.5 text-center text-[clamp(11px,3.3vw,13px)] leading-tight font-medium transition sm:min-h-10 sm:rounded-none sm:border-b-2 sm:px-2 sm:text-sm pointer-coarse:min-h-11",
                  activeTab === tab ? "bg-card text-foreground shadow-sm ring-1 ring-border sm:border-primary sm:text-primary sm:shadow-none sm:ring-0" : "text-muted-foreground hover:text-foreground sm:border-transparent sm:hover:border-border")}
                onClick={() => onTabChange(tab)}
                onKeyDown={event => {
                  const next = { ArrowRight: (index + 1) % tabs.length, ArrowLeft: (index + tabs.length - 1) % tabs.length,
                    Home: 0, End: tabs.length - 1 }[event.key];
                  if (next === undefined) return;
                  event.preventDefault();
                  onTabChange(tabs[next]);
                  document.getElementById(`resume-tab-${tabs[next]}`)?.focus();
                }}
              >
                {tabLabels[tab]}
              </button>
            ))}
          </div>

          <div className="hidden min-w-0 flex-wrap items-center gap-2 sm:flex sm:justify-between @min-[34rem]:gap-3 @min-[56rem]:justify-end">
            <div role="group" aria-label={t("Template")} className={choiceGroup}>
              <AppearanceChoice label={t("ATS Classic")} selected={templateId === "ats-classic"}
                disabled={isExporting} onSelect={() => onTemplateChange("ats-classic")}>
                <TemplateInfo uk={uk} />
              </AppearanceChoice>
              <AppearanceChoice label={t("Modern Two Column")} selected={templateId === "modern-two-column"}
                disabled={isExporting} onSelect={() => onTemplateChange("modern-two-column")} />
            </div>
            <div role="group" aria-label={t("Resume density")} className={choiceGroup}>
              <AppearanceChoice label={t("Comfortable")} selected={density === "comfortable"}
                disabled={isExporting} onSelect={() => onDensityChange("comfortable")} />
              <AppearanceChoice label={t("Compact")} selected={density === "compact"}
                disabled={isExporting} onSelect={() => onDensityChange("compact")} />
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
