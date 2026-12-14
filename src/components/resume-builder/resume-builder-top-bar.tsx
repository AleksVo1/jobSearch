"use client";

import { ActionMenu } from "@/components/common/action-menu";
import {
  CheckCircle2Icon,
  DownloadIcon,
  EyeIcon,
  FileTextIcon,
  PanelTopCloseIcon,
  SaveIcon,
  UploadIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useLanguage } from "@/components/providers/language-provider";

export function ResumeBuilderTopBar({
  title,
  templateId,
  isSaving,
  isExporting,
  isChecking,
  isComparisonSource,
  isActivatingForComparison,
  saveLabel,
  density,
  onTemplateChange,
  onDensityChange,
  onSave,
  onPreview,
  onDownload,
  onRunAtsCheck,
  onActivateForComparison,
  activeTab,
  onTabChange,
  onImport,
}: {
  title: string;
  templateId: "ats-classic" | "modern-two-column";
  isSaving: boolean;
  isExporting: boolean;
  isChecking: boolean;
  isComparisonSource: boolean;
  isActivatingForComparison: boolean;
  saveLabel: string;
  density: "comfortable" | "compact";
  onTemplateChange: (templateId: "ats-classic" | "modern-two-column") => void;
  onDensityChange: (density: "comfortable" | "compact") => void;
  onSave: () => void;
  onPreview: () => void;
  onDownload: () => void;
  onRunAtsCheck: () => void;
  onActivateForComparison: () => void;
  activeTab: "edit" | "preview" | "ats" | "ai";
  onTabChange: (tab: "edit" | "preview" | "ats" | "ai") => void;
  onImport: () => void;
}) {
  const { language, t } = useLanguage();
  const uk = language === "uk";
  const optionClass = "h-auto min-h-9 min-w-0 max-w-full whitespace-normal px-2.5 py-1.5 text-center";
  const displayTitle =
    title === "Smoke ATS Resume" || title === "New ATS Resume"
      ? t("Resume Builder")
      : title;

  return (
    <Card className="min-w-0 bg-card shadow-sm sm:sticky sm:top-0 sm:z-30">
      <CardContent className="flex flex-col gap-2 p-2.5 sm:p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-base font-semibold text-foreground">
              <FileTextIcon className="size-4 shrink-0 text-primary" />
              <span className="truncate">{displayTitle}</span>
            </div>
            <p className="hidden text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground sm:block">
              {t(saveLabel)}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <Button size="sm" variant="outline" type="button" className="hidden sm:inline-flex" onClick={onImport}>
              <UploadIcon data-icon="inline-start" />
              {uk ? "Імпортувати PDF" : "Import PDF"}
            </Button>
            <Button size="sm" type="button" onClick={onDownload} disabled={isExporting} aria-label={isExporting ? t("Preparing PDF...") : t("Download PDF")} className="h-9 px-2.5 sm:px-3">
              <DownloadIcon data-icon="inline-start" />
              <span className="hidden sm:inline">{isExporting ? t("Preparing PDF...") : t("Download PDF")}</span>
            </Button>
            <ActionMenu popupClassName="bg-popover text-popover-foreground">
                <button type="button" className="rounded-lg px-3 py-2 text-left text-sm hover:bg-muted hover:text-foreground sm:hidden" onClick={() => { onImport(); }}><UploadIcon className="mr-2 inline size-4" />{uk ? "Імпортувати PDF" : "Import PDF"}</button>
                <button type="button" className="rounded-lg px-3 py-2 text-left text-sm hover:bg-muted hover:text-foreground" onClick={() => { onSave(); }}><SaveIcon className="mr-2 inline size-4" />{isSaving ? t("Saving...") : t("Save Draft")}</button>
                <button type="button" className="rounded-lg px-3 py-2 text-left text-sm hover:bg-muted hover:text-foreground" onClick={() => { onRunAtsCheck(); }}><CheckCircle2Icon className="mr-2 inline size-4" />{isChecking ? t("Checking...") : t("Run ATS Check")}</button>
                <button type="button" className="rounded-lg px-3 py-2 text-left text-sm hover:bg-muted hover:text-foreground" onClick={() => { onActivateForComparison(); }} disabled={isActivatingForComparison || isComparisonSource}>{isComparisonSource ? "Used for comparisons" : "Use for comparisons"}</button>
                <button type="button" className="rounded-lg px-3 py-2 text-left text-sm hover:bg-muted hover:text-foreground" onClick={() => { onPreview(); }}><EyeIcon className="mr-2 inline size-4" />{t("Preview PDF")}</button>
            </ActionMenu>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-1 rounded-lg bg-muted p-0.5" role="tablist" aria-label={uk ? "Режими конструктора резюме" : "Resume builder views"} data-native-i18n>
          {(["edit", "preview", "ats", "ai"] as const).map((tab) => <button key={tab} type="button" role="tab" aria-selected={activeTab === tab} className={`min-h-9 min-w-0 rounded-md px-1 py-1.5 text-center text-xs font-medium [overflow-wrap:anywhere] transition sm:text-sm ${activeTab === tab ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`} onClick={() => onTabChange(tab)}>{tab === "ats" ? "ATS" : tab === "ai" ? (uk ? "ШІ" : "AI") : tab === "edit" ? (uk ? "Редагувати" : "Edit") : (uk ? "Перегляд" : "Preview")}</button>)}
        </div>

        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <span className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
              {t("Template")}
            </span>
            <Button
              size="sm"
              type="button"
              variant={templateId === "ats-classic" ? "default" : "outline"}
              aria-pressed={templateId === "ats-classic"}
              className={templateId === "ats-classic" ? optionClass : `${optionClass} text-foreground`}
              onClick={() => onTemplateChange("ats-classic")}
            >
              {t("ATS Classic")}
            </Button>
            <Badge className="hidden max-w-full whitespace-normal bg-success text-success-foreground hover:bg-success sm:inline-flex">
              Рекомендовано для ATS · простий макет
            </Badge>
            <Button
              size="sm"
              type="button"
              variant={templateId === "modern-two-column" ? "default" : "outline"}
              aria-pressed={templateId === "modern-two-column"}
              className={templateId === "modern-two-column" ? optionClass : `${optionClass} text-foreground`}
              onClick={() => onTemplateChange("modern-two-column")}
            >
              {t("Modern Two Column")}
            </Button>
          </div>

          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <span className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
              {t("Resume density")}
            </span>
            <Button
              size="sm"
              type="button"
              variant={density === "comfortable" ? "default" : "outline"}
              aria-pressed={density === "comfortable"}
              className={density === "comfortable" ? optionClass : `${optionClass} text-foreground`}
              onClick={() => onDensityChange("comfortable")}
            >
              {t("Comfortable")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant={density === "compact" ? "default" : "outline"}
              aria-pressed={density === "compact"}
              className={density === "compact" ? optionClass : `${optionClass} text-foreground`}
              onClick={() => onDensityChange("compact")}
            >
              <PanelTopCloseIcon data-icon="inline-start" />
              {t("Compact")}
            </Button>
          </div>
        </div>
        {templateId === "modern-two-column" ? (
          <p className="rounded-lg border border-warning-foreground/25 bg-warning px-3 py-2 text-sm text-warning-foreground">
            Двоколонковий шаблон краще надсилати рекрутеру напряму в Email або Telegram. Для Djinni, DOU, Workday і Greenhouse надійніший одноколонковий ATS Classic.
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
