import { PDFParse } from "pdf-parse";

function normalizeExtractedText(text: string) {
  return text
    .replace(/\u0000/g, " ")
    .replace(/\r/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

export async function extractTextFromPdfBuffer(buffer: Buffer) {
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
