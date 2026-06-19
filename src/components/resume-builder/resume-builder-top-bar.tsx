import {
  CheckCircle2Icon,
  DownloadIcon,
  EyeIcon,
  FileTextIcon,
  PanelTopCloseIcon,
  SaveIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export function ResumeBuilderTopBar({
  title,
  templateId,
  isSaving,
  isExporting,
  isChecking,
  atsScore,
  atsStatusLabel,
  saveLabel,
  density,
  onTemplateChange,
  onDensityChange,
  onSave,
  onPreview,
  onDownload,
  onRunAtsCheck,
}: {
  title: string;
  templateId: "ats-classic" | "modern-two-column";
  isSaving: boolean;
  isExporting: boolean;
  isChecking: boolean;
  atsScore: number | null;
  atsStatusLabel: string;
  saveLabel: string;
  density: "comfortable" | "compact";
  onTemplateChange: (templateId: "ats-classic" | "modern-two-column") => void;
  onDensityChange: (density: "comfortable" | "compact") => void;
  onSave: () => void;
  onPreview: () => void;
  onDownload: () => void;
  onRunAtsCheck: () => void;
}) {
  return (
    <Card className="border-none bg-[linear-gradient(135deg,#fff7ed_0%,#fef3c7_40%,#e0f2fe_100%)] ring-1 ring-amber-200/80">
      <CardContent className="flex flex-col gap-4 py-1 md:flex-row md:items-center md:justify-between">
        <div className="flex min-w-0 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="bg-slate-900 text-white hover:bg-slate-900">
              {templateId === "modern-two-column"
                ? "Modern Two Column"
                : "ATS Classic"}
            </Badge>
            <Badge variant="secondary">Draft</Badge>
            <Badge variant="secondary">
              {atsScore === null ? "ATS score pending" : `ATS ${atsScore}/100`}
            </Badge>
            <Badge variant="secondary">{atsStatusLabel}</Badge>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-lg font-semibold text-slate-900">
              <FileTextIcon className="size-5 text-amber-700" />
              <span className="truncate">{title}</span>
            </div>
            <p className="text-sm text-slate-600">
              Structured editor for ATS-safe PDF resumes. Save draft, review preview, and export from one flow.
            </p>
            <p className="text-xs font-medium uppercase tracking-[0.16em] text-slate-500">
              {saveLabel}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium uppercase tracking-[0.16em] text-slate-500">
                Template
              </span>
              <Button
                type="button"
                size="sm"
                variant={templateId === "ats-classic" ? "default" : "outline"}
                onClick={() => onTemplateChange("ats-classic")}
              >
                ATS Classic
              </Button>
              <Button
                type="button"
                size="sm"
                variant={templateId === "modern-two-column" ? "default" : "outline"}
                onClick={() => onTemplateChange("modern-two-column")}
              >
                Modern Two Column
              </Button>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium uppercase tracking-[0.16em] text-slate-500">
                Resume density
              </span>
              <Button
                type="button"
                size="sm"
                variant={density === "comfortable" ? "default" : "outline"}
                onClick={() => onDensityChange("comfortable")}
              >
                Comfortable
              </Button>
              <Button
                type="button"
                size="sm"
                variant={density === "compact" ? "default" : "outline"}
                onClick={() => onDensityChange("compact")}
              >
                <PanelTopCloseIcon data-icon="inline-start" />
                Compact
              </Button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" type="button" onClick={onSave} disabled={isSaving}>
            <SaveIcon data-icon="inline-start" />
            {isSaving ? "Saving..." : "Save Draft"}
          </Button>
          <Button variant="outline" type="button" onClick={onRunAtsCheck} disabled={isChecking}>
            <CheckCircle2Icon data-icon="inline-start" />
            {isChecking ? "Checking..." : "ATS Check"}
          </Button>
          <Button variant="outline" type="button" onClick={onPreview}>
            <EyeIcon data-icon="inline-start" />
            Preview PDF
          </Button>
          <Button type="button" onClick={onDownload} disabled={isExporting}>
            <DownloadIcon data-icon="inline-start" />
            {isExporting ? "Preparing PDF..." : "Download PDF"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
