"use client";

import * as React from "react";
import { FileUpIcon, SparklesIcon } from "lucide-react";

import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { MAX_RESUME_FILE_SIZE_BYTES } from "@/features/resume/schemas";
import { resumeBuilderDataSchema } from "@/features/resume-builder/schemas";
import type { ResumeBuilderData } from "@/features/resume-builder/types";

interface ImportRecord {
  id: string;
  fileName: string;
  parsedJson: ResumeBuilderData | null;
}

export function ResumeBuilderImportPanel({
  documentId, onApplied, onApplyingChange, disabled,
}: {
  documentId: string;
  onApplied: (data: ResumeBuilderData) => void;
  onApplyingChange: (busy: boolean) => void;
  disabled: boolean;
}) {
  const uk = useLanguage().language === "uk";
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const chooseRef = React.useRef<HTMLButtonElement | null>(null);
  const [record, setRecord] = React.useState<ImportRecord | null>(null);
  const [phase, setPhase] = React.useState<"upload" | "parse" | "apply" | null>(null);
  const [error, setError] = React.useState<"invalid" | "upload" | "parse" | "apply" | null>(null);
  const [selectedFileName, setSelectedFileName] = React.useState<string | null>(null);
  const busy = phase !== null;
  const errors = {
    invalid: uk ? "Виберіть непорожній PDF до 2,5 МБ." : "Choose a non-empty PDF up to 2.5 MB.",
    upload: uk ? "Не вдалося додати PDF. Перевірте, чи є у файлі текст, і повторіть спробу." : "Couldn’t upload the PDF. Make sure it contains selectable text and try again.",
    parse: uk ? "Не вдалося розпізнати дані резюме. Спробуйте ще раз." : "Couldn’t read the resume fields. Try again.",
    apply: uk ? "Не вдалося підтвердити імпорт. Перевірте чернетку, перш ніж повторити спробу." : "Couldn’t confirm the import. Check the draft before trying again.",
  };

  // On phones the actions sheet stays open, so its initialFocus doesn’t
  // run a second time when the file chooser replaces the action list.
  React.useEffect(() => { chooseRef.current?.focus(); }, []);

  const handleParse = async (importId: string) => {
    setPhase("parse");
    setError(null);
    try {
      const response = await fetch(`/api/resume-builder/imports/${encodeURIComponent(importId)}/parse`, {
        method: "POST",
      });
      if (!response.ok) throw new Error();
      const { importRecord } = await response.json();
      if (importRecord?.id !== importId || !importRecord.parsedJson) throw new Error();
      setRecord({ ...importRecord, parsedJson: resumeBuilderDataSchema.parse(importRecord.parsedJson) });
    } catch {
      setError("parse");
    } finally {
      setPhase(null);
    }
  };

  const handleUpload = async () => {
    const file = fileInputRef.current?.files?.[0];
    if (!file || !/\.pdf$/i.test(file.name) || !file.size || file.size > MAX_RESUME_FILE_SIZE_BYTES) {
      setError("invalid");
      return;
    }
    setPhase("upload");
    setError(null);
    setRecord(null);
    try {
      const formData = new FormData();
      formData.set("documentId", documentId);
      formData.set("resume", file);
      const response = await fetch("/api/resume-builder/import-pdf", { method: "POST", body: formData });
      if (!response.ok) throw new Error();
      const { importRecord } = await response.json();
      if (!importRecord?.id) throw new Error();
      setRecord(importRecord);
      await handleParse(importRecord.id);
    } catch {
      setError("upload");
      setPhase(null);
    }
  };

  const handleApply = async () => {
    if (!record?.parsedJson || disabled || busy) return;
    setPhase("apply");
    onApplyingChange(true);
    setError(null);
    try {
      const response = await fetch(`/api/resume-builder/imports/${encodeURIComponent(record.id)}/apply`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ documentId, parsedJson: record.parsedJson }),
      });
      if (!response.ok) throw new Error();
      const { document } = await response.json();
      if (document?.document?.id !== documentId || !document.activeVersion?.data) throw new Error();
      onApplied(resumeBuilderDataSchema.parse(document.activeVersion.data));
    } catch {
      setError("apply");
    } finally {
      setPhase(null);
      onApplyingChange(false);
    }
  };

  const parsed = record?.parsedJson;
  const choose = uk ? "Вибрати PDF" : "Choose PDF";

  return (
    <div data-native-i18n className="min-w-0 space-y-3 py-2 text-sm wrap-anywhere">
      <p className="text-muted-foreground">
        {uk ? "Виберіть PDF із текстом до 2,5 МБ. Після завантаження ШІ розпізнає поля резюме."
          : "Choose a text-based PDF up to 2.5 MB. After upload, AI will identify the resume fields."}
      </p>
      <div className="grid min-w-0 gap-3 sm:grid-cols-2">
        <input
          id="resume-builder-pdf-upload" ref={fileInputRef} type="file" accept="application/pdf,.pdf"
          aria-label={choose} hidden disabled={busy}
          onChange={event => {
            setSelectedFileName(event.target.files?.[0]?.name ?? null);
            setRecord(null);
            setError(null);
          }}
        />
        <Button id="resume-choose-pdf" ref={chooseRef} type="button" variant="outline"
          className="min-h-11 w-full focus-visible:ring-2 focus-visible:ring-ring" disabled={busy}
          onClick={() => fileInputRef.current?.click()}>
          <FileUpIcon />{choose}
        </Button>
        <Button type="button" onClick={() => void handleUpload()} disabled={!selectedFileName || busy}
          className="min-h-11 w-full whitespace-normal">
          <FileUpIcon />
          {phase === "upload" ? (uk ? "Завантаження…" : "Uploading…")
            : phase === "parse" ? (uk ? "Розпізнавання…" : "Reading PDF…")
            : (uk ? "Завантажити для імпорту" : "Upload PDF")}
        </Button>
      </div>
      {selectedFileName && <p role="status">{selectedFileName}</p>}
      {error && <p role="alert" className="rounded-lg bg-destructive/10 p-3">{errors[error]}</p>}
      {record && (
        <div className="space-y-3">
          {parsed && (
            <div className="space-y-1 rounded-xl border bg-muted p-3" role="status">
              <p className="font-medium">{[parsed.personalInfo.firstName, parsed.personalInfo.lastName, parsed.personalInfo.jobTitle].filter(Boolean).join(" · ")}</p>
              <p>{uk ? "Після застосування дані з PDF замінять вміст цієї чернетки." : "Applying the PDF will replace the contents of this draft."}</p>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            {!parsed && error === "parse" && (
              <Button type="button" variant="outline" onClick={() => void handleParse(record.id)} disabled={busy}
                className="min-h-11 max-w-full whitespace-normal">
                <SparklesIcon />{uk ? "Повторити розпізнавання" : "Retry reading PDF"}
              </Button>
            )}
            <Button type="button" onClick={() => void handleApply()} disabled={!parsed || busy || disabled}
              className="min-h-11 max-w-full whitespace-normal">
              {phase === "apply" ? (uk ? "Застосування…" : "Applying…") : (uk ? "Застосувати до чернетки" : "Apply to draft")}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
