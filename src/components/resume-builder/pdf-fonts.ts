import { Font, Text } from "@react-pdf/renderer";
import { createElement, type ComponentProps } from "react";

import type { ResumeBuilderData } from "@/features/resume-builder/types";
import fallback from "./pdf-fallback.generated.json";

// Inter subsets, © 2016/2020 The Inter Project Authors, SIL OFL 1.1.
// See public/account-fonts/OFL.txt and scripts/build-resume-pdf-fonts.py.
// Data URIs work identically in the browser and serverless renderer, without
// a filesystem dependency, network request or access to the candidate's data.
Font.register({ family: "ResumeFallback", src: fallback.regular });
Font.register({ family: "ResumeFallback-Bold", src: fallback.bold });

// Switching font in the middle of a word can introduce a line break before
// its punctuation. Keep a single face for mixed text, and the original
// Helvetica metrics for documents that already fit the standard PDF fonts.
function needsUnicode(value: unknown): boolean {
  if (typeof value === "string") {
    return /[\u0400-\u045fҐґʼ₴№‐‑]/u.test(value);
  }
  return value !== null && typeof value === "object" && Object.values(value).some(needsUnicode);
}

export function getPdfFonts(resume: ResumeBuilderData) {
  return needsUnicode(resume)
    ? { regular: "ResumeFallback", bold: "ResumeFallback-Bold" }
    : { regular: "Helvetica", bold: "Helvetica-Bold" };
}

// React PDF's line breaker can insert a second hyphen at a Latin/Cyrillic
// boundary (e.g. "API-тестування"), even with word hyphenation disabled.
// Its no-break penalty keeps mixed-script words intact without modifying the
// source text. Do not change line-breaking behavior for English-only fields.
export function ResumeText(props: ComponentProps<typeof Text>) {
  const content = "children" in props ? props.children : null;
  const mixed = typeof content === "string" && needsUnicode(content) && /[a-z]/i.test(content);
  const layout = mixed ? { hyphenationPenalty: 10_000 } : {};
  return createElement(Text, { ...props, ...layout });
}
