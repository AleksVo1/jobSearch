import {
  CheckCircle2Icon,
  DownloadIcon,
  EyeIcon,
  FileTextIcon,
  PanelTopCloseIcon,
  SaveIcon,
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
}) {
  const { t } = useLanguage();
  const displayTitle =
    title === "Smoke ATS Resume" || title === "New ATS Resume"
      ? t("Resume Builder")
      : title;

  return (
    <Card className="bg-white">
      <CardContent className="flex flex-col gap-3 py-3">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <FileTextIcon className="size-4 text-amber-700" />
              <span className="truncate">{displayTitle}</span>
            </div>
            <p className="mt-1 max-w-2xl text-xs leading-5 text-slate-600">
              {t("Build, preview, and export an ATS-ready resume.")}
            </p>
            <p className="mt-1 text-[10px] font-medium uppercase tracking-[0.16em] text-slate-500">
              {t(saveLabel)}
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5 xl:justify-end">
            <Button size="sm" variant="outline" type="button" onClick={onSave} disabled={isSaving}>
              <SaveIcon data-icon="inline-start" />
              {isSaving ? t("Saving...") : t("Save Draft")}
            </Button>
            <Button size="sm" variant="outline" type="button" onClick={onRunAtsCheck} disabled={isChecking}>
              <CheckCircle2Icon data-icon="inline-start" />
              {isChecking ? t("Checking...") : t("Run ATS Check")}
            </Button>
            <Button size="sm" variant={isComparisonSource ? "secondary" : "outline"} type="button" onClick={onActivateForComparison} disabled={isActivatingForComparison || isComparisonSource}>
              {isActivatingForComparison ? t("Selecting...") : isComparisonSource ? t("Used for vacancy comparisons") : t("Use for vacancy comparisons")}
            </Button>
            <Button size="sm" variant="outline" type="button" onClick={onPreview}>
              <EyeIcon data-icon="inline-start" />
              {t("Preview PDF")}
            </Button>
            <Button size="sm" type="button" onClick={onDownload} disabled={isExporting}>
              <DownloadIcon data-icon="inline-start" />
              {isExporting ? t("Preparing PDF...") : t("Download PDF")}
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium uppercase tracking-[0.16em] text-slate-500">
              {t("Template")}
            </span>
            <Button
              type="button"
              size="sm"
              variant={templateId === "ats-classic" ? "default" : "outline"}
              onClick={() => onTemplateChange("ats-classic")}
            >
              {t("ATS Classic")}
            </Button>
            <Badge className="bg-emerald-100 text-emerald-900 hover:bg-emerald-100">
              Рекомендовано для ATS · простий макет
            </Badge>
            <Button
              type="button"
              size="sm"
              variant={templateId === "modern-two-column" ? "default" : "outline"}
              onClick={() => onTemplateChange("modern-two-column")}
            >
              {t("Modern Two Column")}
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium uppercase tracking-[0.16em] text-slate-500">
              {t("Resume density")}
            </span>
            <Button
              type="button"
              size="sm"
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
