"use client";

import { FaqMast, FaqView, type FaqContent, type FaqMastContent } from "@/components/landing-preview/faq-view";
import type { Locale } from "@/components/landing-preview/routes";
import { useLanguage } from "@/components/providers/language-provider";

export function LocalizedFaq({ content }: { content: Record<Locale, { faq: FaqContent; mast?: FaqMastContent }> }) {
  const { language } = useLanguage();
  const { faq, mast } = content[language];
  return (
    <>
      {mast && <FaqMast content={mast} />}
      <FaqView content={faq} full={!!mast} compact />
    </>
  );
}
