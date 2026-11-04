import { renderToBuffer } from "@react-pdf/renderer";
import { createElement } from "react";

import { ResumeBuilderModernTwoColumnPdfDocument } from "@/components/resume-builder/resume-builder-modern-two-column-pdf-document";
import { ResumeBuilderPdfDocument } from "@/components/resume-builder/resume-builder-pdf-document";
import type {
  ResumeBuilderData,
  ResumeBuilderTemplateId,
} from "@/features/resume-builder/types";
import { DOMMatrixPolyfill } from "@/server/services/dom-matrix-polyfill";

async function ensurePdfRuntimeGlobals() {
  if (typeof globalThis.DOMMatrix !== "undefined") {
    return;
  }

  globalThis.DOMMatrix = DOMMatrixPolyfill as unknown as typeof DOMMatrix;
}

let workerConfigured = false;

async function ensurePdfWorker() {
  if (workerConfigured) {
    return;
  }

  // pdfjs-dist worker entrypoint is loaded dynamically in runtime only.
  // @ts-expect-error Untyped worker entrypoint is loaded intentionally at runtime.
  const workerModule = await import("pdfjs-dist/legacy/build/pdf.worker.mjs");
  globalThis.pdfjsWorker = {
    WorkerMessageHandler: workerModule.WorkerMessageHandler,
  };
  workerConfigured = true;
}

export async function renderResumeBuilderPdfBuffer(input: {
  resume: ResumeBuilderData;
  templateId: ResumeBuilderTemplateId;
}) {
  const Component =
    input.templateId === "modern-two-column"
      ? ResumeBuilderModernTwoColumnPdfDocument
      : ResumeBuilderPdfDocument;

  return renderToBuffer(
    createElement(Component, {
      resume: input.resume,
    }) as never
  );
}

export async function getResumeBuilderPdfPageCount(pdfBuffer: Buffer) {
  await ensurePdfRuntimeGlobals();
  await ensurePdfWorker();
  const { PDFParse } = await import("pdf-parse");
  const parser = new PDFParse({ data: pdfBuffer });
  const info = await parser.getInfo();
  await parser.destroy();
  return info.total;
}

export async function getResumeBuilderLayoutAnalysis(input: {
  resume: ResumeBuilderData;
  templateId: ResumeBuilderTemplateId;
}) {
  const pdfBuffer = await renderResumeBuilderPdfBuffer(input);
  const pageCount = await getResumeBuilderPdfPageCount(pdfBuffer);
  const isCompact = input.resume.layout.density === "compact";
  const isModern = input.templateId === "modern-two-column";

  return {
    pageCount,
    exceedsTwoPages: pageCount > 2,
    // The PDF tree renders the complete main column before the sidebar, preserving reading order.
    atsWarning: isModern
      ? "Двоколонковий шаблон має послідовний текстовий потік, але ATS Classic надійніший для автоматичних форм подачі."
      : null,
    warning:
      pageCount <= 2
        ? null
        : isCompact
          ? "Resume still exceeds 2 pages. Reduce bullets or remove less relevant sections."
          : "Resume exceeds 2 pages. Enable Compact mode or shorten Summary, Skills, or Work Experience.",
  };
}
