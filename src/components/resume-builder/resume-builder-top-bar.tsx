"use client";

import * as React from "react";
import {
  CheckCircle2Icon,
  DownloadIcon,
  EyeIcon,
  FileTextIcon,
  MoreHorizontalIcon,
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
  const { t } = useLanguage();
  const [menuOpen, setMenuOpen] = React.useState(false);
  const displayTitle =
    title === "Smoke ATS Resume" || title === "New ATS Resume"
      ? t("Resume Builder")
      : title;

  return (
    <Card className="sticky top-0 z-30 bg-white/95 shadow-sm backdrop-blur">
      <CardContent className="flex flex-col gap-2 p-2.5 sm:p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <FileTextIcon className="size-4 text-amber-700" />
              <span className="truncate">{displayTitle}</span>
            </div>
            <p className="hidden text-[10px] font-medium uppercase tracking-[0.16em] text-slate-500 sm:block">
              {t(saveLabel)}
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <Button size="sm" variant="outline" type="button" className="hidden sm:inline-flex" onClick={onImport}>
              <UploadIcon data-icon="inline-start" />
              Import PDF
            </Button>
            <Button size="sm" type="button" onClick={onDownload} disabled={isExporting} className="h-9 px-2.5 sm:px-3">
              <DownloadIcon data-icon="inline-start" />
              <span className="hidden sm:inline">{isExporting ? t("Preparing PDF...") : t("Download PDF")}</span>
            </Button>
            <div className="relative">
              <Button size="icon-sm" variant="outline" type="button" aria-label="More actions" onClick={() => setMenuOpen((open) => !open)}>
                <MoreHorizontalIcon />
              </Button>
              {menuOpen ? <div className="absolute right-0 top-10 z-40 grid w-60 gap-1 rounded-xl border border-border bg-white p-1.5 shadow-xl">
                <button type="button" className="rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-100 sm:hidden" onClick={() => { setMenuOpen(false); onImport(); }}><UploadIcon className="mr-2 inline size-4" />Import PDF</button>
                <button type="button" className="rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-100" onClick={() => { setMenuOpen(false); onSave(); }}><SaveIcon className="mr-2 inline size-4" />{isSaving ? t("Saving...") : t("Save Draft")}</button>
                <button type="button" className="rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-100" onClick={() => { setMenuOpen(false); onRunAtsCheck(); }}><CheckCircle2Icon className="mr-2 inline size-4" />{isChecking ? t("Checking...") : t("Run ATS Check")}</button>
                <button type="button" className="rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-100" onClick={() => { setMenuOpen(false); onActivateForComparison(); }} disabled={isActivatingForComparison || isComparisonSource}>{isComparisonSource ? "Used for comparisons" : "Use for comparisons"}</button>
                <button type="button" className="rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-100" onClick={() => { setMenuOpen(false); onPreview(); }}><EyeIcon className="mr-2 inline size-4" />{t("Preview PDF")}</button>
              </div> : null}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-1 rounded-lg bg-slate-100 p-0.5" role="tablist" aria-label="Resume builder views">
          {(["edit", "preview", "ats", "ai"] as const).map((tab) => <button key={tab} type="button" role="tab" aria-selected={activeTab === tab} className={`h-9 rounded-md text-xs font-medium transition sm:text-sm ${activeTab === tab ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-900"}`} onClick={() => onTabChange(tab)}>{tab === "ats" ? "ATS" : tab === "ai" ? "AI" : tab[0].toUpperCase() + tab.slice(1)}</button>)}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-medium uppercase tracking-[0.16em] text-slate-500">
              {t("Template")}
            </span>
            <Button
              size="sm"
              type="button"
              variant={templateId === "ats-classic" ? "default" : "outline"}
              onClick={() => onTemplateChange("ats-classic")}
            >
              {t("ATS Classic")}
            </Button>
            <Badge className="hidden bg-emerald-100 text-emerald-900 hover:bg-emerald-100 sm:inline-flex">
              Рекомендовано для ATS · простий макет
            </Badge>
            <Button
              size="sm"
              type="button"
              variant={templateId === "modern-two-column" ? "default" : "outline"}
              onClick={() => onTemplateChange("modern-two-column")}
            >
              {t("Modern Two Column")}
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-medium uppercase tracking-[0.16em] text-slate-500">
              {t("Resume density")}
            </span>
            <Button
              size="sm"
              type="button"
              variant={density === "comfortable" ? "default" : "outline"}
              onClick={() => onDensityChange("comfortable")}
            >
              {t("Comfortable")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant={density === "compact" ? "default" : "outline"}
              onClick={() => onDensityChange("compact")}
            >
              <PanelTopCloseIcon data-icon="inline-start" />
              {t("Compact")}
            </Button>
          </div>
        </div>
        {templateId === "modern-two-column" ? (
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            Двоколонковий шаблон краще надсилати рекрутеру напряму в Email або Telegram. Для Djinni, DOU, Workday і Greenhouse надійніший одноколонковий ATS Classic.
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
