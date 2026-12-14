"use client";

import * as React from "react";
import dynamic from "next/dynamic";

import type { ResumeBuilderData } from "@/features/resume-builder/types";
import { useIsMobile } from "@/hooks/use-mobile";
import { Button } from "@/components/ui/button";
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
      <div className="flex h-[820px] items-center justify-center rounded-[22px] bg-muted text-sm text-muted-foreground">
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
  const isMobile = useIsMobile();
  const [mobilePreviewUrl, setMobilePreviewUrl] = React.useState<string | null>(null);
  const [mobilePreviewError, setMobilePreviewError] = React.useState<string | null>(null);
  const [isMobilePreviewLoading, setIsMobilePreviewLoading] = React.useState(false);
  const PreviewDocument =
    templateId === "modern-two-column"
      ? ResumeBuilderModernTwoColumnPdfDocument
      : ResumeBuilderPdfDocument;
  const experienceOrderKey = resume.workExperience.map((item) => item.id).join(":");

  React.useEffect(() => {
    if (!isMobile) {
      return;
    }

    let isCancelled = false;
    let objectUrl: string | null = null;

    async function renderMobilePreview() {
      setIsMobilePreviewLoading(true);
      setMobilePreviewError(null);

      try {
        const { pdf } = await import("@react-pdf/renderer");
        const blob = await pdf(<PreviewDocument resume={resume} />).toBlob();

        if (isCancelled) {
          return;
        }

        objectUrl = URL.createObjectURL(blob);
        setMobilePreviewUrl(objectUrl);
      } catch (error) {
        if (!isCancelled) {
          setMobilePreviewUrl(null);
          setMobilePreviewError(
            error instanceof Error ? error.message : "PDF preview failed."
          );
        }
      } finally {
        if (!isCancelled) {
          setIsMobilePreviewLoading(false);
        }
      }
    }

    void renderMobilePreview();

    return () => {
      isCancelled = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [PreviewDocument, isMobile, resume]);

  return (
    <Card className="bg-card">
      <CardHeader>
        <CardTitle>Live PDF Preview</CardTitle>
        <CardDescription>
          The preview matches your selected template and the downloaded PDF.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {pageCount ? (
          <div className="text-sm text-muted-foreground">
            Current PDF length: <span className="font-medium text-foreground">{pageCount}</span>{" "}
            {pageCount === 1 ? "page" : "pages"}
          </div>
        ) : null}
        {warning ? (
          <div className="rounded-xl border border-border bg-warning px-4 py-3 text-warning-foreground">
            <p className="text-sm font-semibold">PDF length warning</p>
            <p className="mt-1 text-sm">{warning}</p>
          </div>
        ) : null}
        {atsWarning ? (
          <div className="rounded-xl border border-border bg-info px-4 py-3 text-info-foreground">
            <p className="text-sm font-semibold">ATS notice</p>
            <p className="mt-1 text-sm">{atsWarning}</p>
          </div>
        ) : null}
        {isMobile ? (
          <div className="overflow-hidden rounded-2xl bg-card p-2 shadow-[0_18px_48px_rgba(15,23,42,0.12)] ring-1 ring-border">
            {isMobilePreviewLoading ? (
              <div className="flex h-[620px] items-center justify-center rounded-xl bg-muted text-sm text-muted-foreground">
                Loading PDF preview...
              </div>
            ) : mobilePreviewUrl ? (
              <div className="space-y-3">
                <iframe
                  title="Resume PDF preview"
                  src={mobilePreviewUrl}
                  data-resume-paper
                  className="h-[620px] w-full min-w-0 rounded-xl border-0 bg-white"
                />
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() =>
                    window.open(mobilePreviewUrl, "_blank", "noopener,noreferrer")
                  }
                >
                  Open PDF Preview
                </Button>
              </div>
            ) : (
              <div className="flex h-[620px] flex-col items-center justify-center gap-3 rounded-xl bg-muted px-4 text-center text-sm text-muted-foreground">
                <p>{mobilePreviewError ?? "PDF preview is not available."}</p>
              </div>
            )}
          </div>
        ) : (
          <div className="overflow-hidden rounded-[28px] bg-card p-2 shadow-[0_24px_80px_rgba(15,23,42,0.12)] ring-1 ring-border">
            <PdfViewer
              key={`${templateId}:${experienceOrderKey}`}
              className="h-[820px] w-full min-w-0 rounded-[22px] border-0 bg-white"
            >
              <PreviewDocument resume={resume} />
            </PdfViewer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
