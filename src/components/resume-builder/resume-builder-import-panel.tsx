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
      <CardHeader>
        <CardTitle>Import From Old PDF</CardTitle>
        <CardDescription>
          Upload a text-based PDF resume, parse it into builder fields, review the result, then apply it to the current draft.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
          <label className="flex-1">
            <span className="mb-2 block text-xs font-medium uppercase tracking-[0.18em] text-slate-600">
              Old PDF resume
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              className="block w-full rounded-lg border border-input bg-background px-3 py-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-1.5 file:text-sm file:font-medium"
            />
          </label>
          <Button
            type="button"
            onClick={() => void handleUpload()}
            disabled={isUploading || isParsing}
          >
            <FileUpIcon data-icon="inline-start" />
            {isUploading ? "Uploading..." : isParsing ? "Parsing..." : "Upload PDF"}
          </Button>
        </div>

        {message ? (
          <div className="rounded-lg bg-white/80 px-3 py-2 text-sm text-slate-700">
            {message}
          </div>
        ) : null}

        {record ? (
          <div className="space-y-4 rounded-xl bg-white/70 p-4 ring-1 ring-slate-200/80">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary">{record.fileName}</Badge>
              <Badge variant="secondary">{record.status}</Badge>
              {parsed ? <Badge variant="secondary">Structured data ready</Badge> : null}
            </div>

            {parsed ? (
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-lg bg-slate-50 px-3 py-3 text-sm text-slate-700">
                  <p className="font-medium text-slate-900">Summary</p>
                  <p>{parsed.summary ? "Detected" : "Empty"}</p>
                </div>
                <div className="rounded-lg bg-slate-50 px-3 py-3 text-sm text-slate-700">
                  <p className="font-medium text-slate-900">Skills</p>
                  <p>{Object.values(parsed.skills).flat().length} items</p>
                </div>
                <div className="rounded-lg bg-slate-50 px-3 py-3 text-sm text-slate-700">
                  <p className="font-medium text-slate-900">Experience</p>
                  <p>{parsed.workExperience.length} roles</p>
                </div>
                <div className="rounded-lg bg-slate-50 px-3 py-3 text-sm text-slate-700">
                  <p className="font-medium text-slate-900">Education</p>
                  <p>{parsed.education.length} entries</p>
                </div>
              </div>
            ) : null}

            <div className="rounded-lg bg-slate-50 px-3 py-3 text-sm text-slate-700">
              <p className="mb-2 font-medium text-slate-900">Extracted text preview</p>
              <p className="line-clamp-6 whitespace-pre-wrap">
                {record.extractedText.slice(0, 800)}
              </p>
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
