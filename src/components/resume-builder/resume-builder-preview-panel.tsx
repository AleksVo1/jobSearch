"use client";

import { PDFViewer } from "@react-pdf/renderer";

import type { ResumeBuilderData } from "@/features/resume-builder/types";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ResumeBuilderPdfDocument } from "@/components/resume-builder/resume-builder-pdf-document";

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
          <PDFViewer className="h-[820px] w-full rounded-[22px] border-0">
            <ResumeBuilderPdfDocument resume={resume} />
          </PDFViewer>
        </div>
      </CardContent>
    </Card>
  );
}
