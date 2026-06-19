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
}: {
  resume: ResumeBuilderData;
}) {
  return (
    <Card className="border-none bg-[linear-gradient(180deg,#f8fafc_0%,#eef2ff_100%)] ring-1 ring-slate-200/90">
      <CardHeader>
        <CardTitle>Live PDF Preview</CardTitle>
        <CardDescription>
          ATS Classic preview uses the same React PDF document as the download action.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="overflow-hidden rounded-[28px] bg-white p-2 shadow-[0_24px_80px_rgba(15,23,42,0.12)] ring-1 ring-slate-200">
          <PdfViewer className="h-[820px] w-full rounded-[22px] border-0">
            <ResumeBuilderPdfDocument resume={resume} />
          </PdfViewer>
        </div>
      </CardContent>
    </Card>
  );
}
