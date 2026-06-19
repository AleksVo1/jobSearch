import { DOMMatrixPolyfill } from "@/server/services/dom-matrix-polyfill";

function normalizeExtractedText(text: string) {
  return text
    .replace(/\u0000/g, " ")
    .replace(/\r/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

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

  // pdfjs-dist does not ship a typed subpath for the worker module.
  // @ts-expect-error Untyped worker entrypoint is loaded intentionally at runtime.
  const workerModule = await import("pdfjs-dist/legacy/build/pdf.worker.mjs");
  globalThis.pdfjsWorker = {
    WorkerMessageHandler: workerModule.WorkerMessageHandler,
  };
  workerConfigured = true;
}

export async function extractTextFromPdfBuffer(buffer: Buffer) {
  // Load the PDF parser only when extraction is requested so page renders
  // do not fail in runtimes that lack optional canvas-related globals.
  await ensurePdfRuntimeGlobals();
  await ensurePdfWorker();
  const { PDFParse } = await import("pdf-parse");
  const parser = new PDFParse({ data: buffer });

  const result = await parser.getText();
  await parser.destroy();

  const normalized = normalizeExtractedText(result.text ?? "");

  if (!normalized) {
    throw new Error("Could not extract text from the uploaded PDF.");
  }

  return normalized;
}

export async function extractTextFromPdfFile(file: File) {
  const arrayBuffer = await file.arrayBuffer();
  return extractTextFromPdfBuffer(Buffer.from(arrayBuffer));
}
