"use client";

import dynamic from "next/dynamic";

import type { ResumeBuilderData } from "@/features/resume-builder/types";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ResumeBuilderModernTwoColumnPdfDocument } from "@/components/resume-builder/resume-builder-modern-two-column-pdf-document";
import { ResumeBuilderPdfDocument } from "@/components/resume-builder/resume-builder-pdf-document";

const PdfViewer = dynamic(
  () =>
    import("@react-pdf/renderer").then((module) => ({
      default: module.PDFViewer,
    })),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[820px] items-center justify-center rounded-[22px] bg-slate-50 text-sm text-slate-500">
        Loading PDF preview...
      </div>
    ),
  }
);

export function ResumeBuilderPreviewPanel({
  resume,
  templateId,
  pageCount,
  warning,
  atsWarning,
}: {
  resume: ResumeBuilderData;
  templateId: "ats-classic" | "modern-two-column";
  pageCount: number | null;
  warning: string | null;
  atsWarning: string | null;
}) {
  const PreviewDocument =
    templateId === "modern-two-column"
      ? ResumeBuilderModernTwoColumnPdfDocument
      : ResumeBuilderPdfDocument;

  return (
    <Card className="border-none bg-[linear-gradient(180deg,#f8fafc_0%,#eef2ff_100%)] ring-1 ring-slate-200/90">
      <CardHeader>
        <CardTitle>Live PDF Preview</CardTitle>
        <CardDescription>
          ATS Classic preview uses the same React PDF document as the download action.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {pageCount ? (
          <div className="text-sm text-slate-600">
            Current PDF length: <span className="font-medium text-slate-900">{pageCount}</span>{" "}
            {pageCount === 1 ? "page" : "pages"}
          </div>
        ) : null}
        {warning ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-950">
            <p className="text-sm font-semibold">PDF length warning</p>
            <p className="mt-1 text-sm">{warning}</p>
          </div>
        ) : null}
        {atsWarning ? (
          <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sky-950">
            <p className="text-sm font-semibold">ATS notice</p>
            <p className="mt-1 text-sm">{atsWarning}</p>
          </div>
        ) : null}
        <div className="overflow-hidden rounded-[28px] bg-white p-2 shadow-[0_24px_80px_rgba(15,23,42,0.12)] ring-1 ring-slate-200">
          <PdfViewer className="h-[820px] w-full rounded-[22px] border-0">
            <PreviewDocument resume={resume} />
          </PdfViewer>
        </div>
      </CardContent>
    </Card>
  );
}
