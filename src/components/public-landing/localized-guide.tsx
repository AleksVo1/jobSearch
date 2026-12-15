"use client";

import type { Locale } from "@/components/landing-preview/routes";
import { useLanguage } from "@/components/providers/language-provider";
import { PublicDocumentView, type PublicDocumentContent } from "./public-document-view";

// Render one full locale during the initial HTML render. Passing two copy
// dictionaries instead of two JSX trees avoids streaming the guide behind the
// root route loading fallback. The language provider still switches it live.
export function LocalizedGuide({ content }: { content: Record<Locale, PublicDocumentContent> }) {
  const { language } = useLanguage();
  return <PublicDocumentView page="guide" content={content[language]} />;
}
