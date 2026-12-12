import { strFromU8, unzipSync } from "fflate";

import type { ResumeFileType } from "@/features/resume/types";
import { extractTextFromPdfBuffer } from "@/server/services/pdf-resume-extraction";

function normalizeExtractedText(text: string) {
  return text
    .replace(/\u0000/g, " ")
    .replace(/\r/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

function decodeXmlEntities(value: string) {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

const MAX_DOCX_XML_BYTES = 10 * 1024 * 1024;

function extractTextFromDocxBuffer(buffer: Buffer) {
  let oversized = false;
  const zip = unzipSync(new Uint8Array(buffer), {
    filter: (file) => {
      if (file.name !== "word/document.xml") return false;
      if (file.originalSize > MAX_DOCX_XML_BYTES) {
        oversized = true;
        return false;
      }
      return true;
    },
  });
  if (oversized) {
    throw new Error("The uploaded DOCX file exceeds the allowed decompressed size.");
  }
  const documentXml = zip["word/document.xml"];

  if (!documentXml || documentXml.byteLength > MAX_DOCX_XML_BYTES) {
    throw new Error("Could not extract text from the uploaded DOCX.");
  }

  const xml = strFromU8(documentXml);
  const text = decodeXmlEntities(
    xml
      .replace(/<w:tab\/>/g, " ")
      .replace(/<\/w:p>/g, "\n")
      .replace(/<[^>]+>/g, " ")
  );
  const normalized = normalizeExtractedText(text);

  if (!normalized) {
    throw new Error("Could not extract text from the uploaded DOCX.");
  }

  return normalized;
}

function extractTextFromTxtBuffer(buffer: Buffer) {
  const normalized = normalizeExtractedText(buffer.toString("utf-8"));

  if (!normalized) {
    throw new Error("Could not extract text from the uploaded TXT file.");
  }

  return normalized;
}

export async function extractTextFromResumeBuffer(
  buffer: Buffer,
  fileType: ResumeFileType
) {
  switch (fileType) {
    case "pdf":
      return extractTextFromPdfBuffer(buffer);
    case "docx":
      return extractTextFromDocxBuffer(buffer);
    case "txt":
      return extractTextFromTxtBuffer(buffer);
  }
}

export async function extractTextFromResumeFile(
  file: File,
  fileType: ResumeFileType
) {
  const arrayBuffer = await file.arrayBuffer();
  return extractTextFromResumeBuffer(Buffer.from(arrayBuffer), fileType);
}
