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

  const runtimeRequire = eval("require") as NodeRequire;
  const geometry = runtimeRequire("@napi-rs/canvas/geometry.js") as {
    DOMMatrix: typeof DOMMatrix;
    DOMPoint: typeof DOMPoint;
  };

  globalThis.DOMMatrix = geometry.DOMMatrix;

  if (typeof globalThis.DOMPoint === "undefined") {
    globalThis.DOMPoint = geometry.DOMPoint;
  }
}

export async function extractTextFromPdfBuffer(buffer: Buffer) {
  // Load the PDF parser only when extraction is requested so page renders
  // do not fail in runtimes that lack optional canvas-related globals.
  await ensurePdfRuntimeGlobals();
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
