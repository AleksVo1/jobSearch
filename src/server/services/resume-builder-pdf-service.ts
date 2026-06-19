import { renderToBuffer } from "@react-pdf/renderer";
import { createElement } from "react";

import { ResumeBuilderPdfDocument } from "@/components/resume-builder/resume-builder-pdf-document";
import type { ResumeBuilderData } from "@/features/resume-builder/types";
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

export async function renderResumeBuilderPdfBuffer(resume: ResumeBuilderData) {
  return renderToBuffer(
    createElement(ResumeBuilderPdfDocument, {
      resume,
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

export async function getResumeBuilderLayoutAnalysis(resume: ResumeBuilderData) {
  const pdfBuffer = await renderResumeBuilderPdfBuffer(resume);
  const pageCount = await getResumeBuilderPdfPageCount(pdfBuffer);
  const isCompact = resume.layout.density === "compact";

  return {
    pageCount,
    exceedsTwoPages: pageCount > 2,
    warning:
      pageCount <= 2
        ? null
        : isCompact
          ? "Resume still exceeds 2 pages. Reduce bullets or remove less relevant sections."
          : "Resume exceeds 2 pages. Enable Compact mode or shorten Summary, Skills, or Work Experience.",
  };
}
