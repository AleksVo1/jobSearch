"use client";

import * as React from "react";
import { FileUpIcon, SparklesIcon } from "lucide-react";

import type { ResumeBuilderData } from "@/features/resume-builder/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface ImportRecord {
  id: string;
  fileName: string;
  extractedText: string;
  parsedJson: ResumeBuilderData | null;
  status: string;
}

export function ResumeBuilderImportPanel({
  documentId,
  onApplied,
}: {
  documentId: string;
  onApplied: (data: ResumeBuilderData) => void;
}) {
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const [record, setRecord] = React.useState<ImportRecord | null>(null);
  const [isUploading, setIsUploading] = React.useState(false);
  const [isParsing, setIsParsing] = React.useState(false);
  const [isApplying, setIsApplying] = React.useState(false);
  const [message, setMessage] = React.useState<string | null>(null);
  const [selectedFileName, setSelectedFileName] = React.useState<string | null>(null);

  const handleUpload = async () => {
    const file = fileInputRef.current?.files?.[0];

    if (!file) {
      setMessage("Select a PDF to import.");
      return;
    }

    setIsUploading(true);
    setMessage(null);

    try {
      const formData = new FormData();
      formData.set("documentId", documentId);
      formData.set("resume", file);

      const response = await fetch("/api/resume-builder/import-pdf", {
        method: "POST",
        body: formData,
      });

      const payload = (await response.json().catch(() => null)) as
        | { error?: string; importRecord?: ImportRecord }
        | null;

      if (!response.ok || !payload?.importRecord) {
        throw new Error(payload?.error ?? "Import failed.");
      }

      setRecord(payload.importRecord);
      setMessage("Upload complete. Parsing extracted text...");
      await handleParse(payload.importRecord.id);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Import failed.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleParse = async (importId = record?.id) => {
    if (!importId) {
      setMessage("Import record is missing.");
      return;
    }

    setIsParsing(true);

    try {
      const response = await fetch(
        `/api/resume-builder/imports/${importId}/parse`,
        {
          method: "POST",
        }
      );

      const payload = (await response.json().catch(() => null)) as
        | { error?: string; importRecord?: ImportRecord }
        | null;

      if (!response.ok || !payload?.importRecord) {
        throw new Error(payload?.error ?? "Parse failed.");
      }

      setRecord(payload.importRecord);
      setMessage("Import parsed. Review before applying.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Parse failed.");
    } finally {
      setIsParsing(false);
    }
  };

  const handleApply = async () => {
    if (!record?.parsedJson) {
      setMessage("No parsed import data to apply.");
      return;
    }

    setIsApplying(true);
    setMessage(null);

    try {
      const response = await fetch(
        `/api/resume-builder/imports/${record.id}/apply`,
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
          },
          body: JSON.stringify({
            documentId,
            parsedJson: record.parsedJson,
          }),
        }
      );

      const payload = (await response.json().catch(() => null)) as
        | {
            error?: string;
            document?: { activeVersion?: { data?: ResumeBuilderData | null } | null };
          }
        | null;

      const data = payload?.document?.activeVersion?.data;

      if (!response.ok || !data) {
        throw new Error(payload?.error ?? "Could not apply imported data.");
      }

      onApplied(data);
      setMessage("Imported data applied to the builder.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Could not apply imported data."
      );
    } finally {
      setIsApplying(false);
    }
  };

  const parsed = record?.parsedJson;

  return (
    <Card className="border-none bg-[linear-gradient(135deg,#eff6ff_0%,#ecfccb_100%)] ring-1 ring-sky-200/80">
      <CardHeader className="gap-1 px-5 py-4">
        <CardTitle className="text-xl">Import PDF Resume</CardTitle>
        <CardDescription>
          Upload a text-based PDF, review the extracted fields, and apply them to this draft.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 px-5 pb-5">
        <div className="grid w-full gap-3 lg:grid-cols-[minmax(0,1fr)_180px] lg:items-center">
          <label
            htmlFor="resume-builder-pdf-upload"
            className="flex min-h-16 cursor-pointer items-center gap-3 rounded-xl border border-dashed border-sky-300 bg-white/70 px-4 py-3 transition hover:border-sky-500 hover:bg-white"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-sky-700">
              <FileUpIcon className="size-4" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium text-slate-900">
                {selectedFileName ?? "Choose a PDF file"}
              </span>
              <span className="block text-xs text-slate-500">PDF only · text-based resumes work best</span>
            </span>
            <input
              id="resume-builder-pdf-upload"
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              className="sr-only"
              onChange={(event) => setSelectedFileName(event.target.files?.[0]?.name ?? null)}
            />
          </label>
          <Button
            type="button"
            onClick={() => void handleUpload()}
            disabled={isUploading || isParsing}
            className="h-10 w-full"
          >
            <FileUpIcon data-icon="inline-start" />
            {isUploading ? "Uploading..." : isParsing ? "Parsing..." : "Upload PDF"}
          </Button>
        </div>

        {message ? (
          <div className="mx-auto w-full max-w-3xl rounded-lg bg-white/80 px-3 py-2 text-sm text-slate-700">
            {message}
          </div>
        ) : null}

        {record ? (
          <div className="mx-auto w-full max-w-3xl space-y-4 rounded-xl bg-white/70 p-4 ring-1 ring-slate-200/80">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary">{record.fileName}</Badge>
              <Badge variant="secondary">{record.status}</Badge>
              {parsed ? <Badge variant="secondary">Structured data ready</Badge> : null}
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => void handleParse()}
                disabled={isParsing}
              >
                <SparklesIcon data-icon="inline-start" />
                {isParsing ? "Parsing..." : "Parse Again"}
              </Button>
              <Button
                type="button"
                onClick={() => void handleApply()}
                disabled={!parsed || isApplying || isParsing}
              >
                <SparklesIcon data-icon="inline-start" />
                {isApplying ? "Applying..." : "Apply To Builder"}
              </Button>
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
