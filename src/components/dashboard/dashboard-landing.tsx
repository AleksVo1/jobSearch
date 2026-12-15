import { readFileSync } from "node:fs";
import { join } from "node:path";

import { DocumentPage } from "@/components/landing-preview/document-page";
import { faqContent, faqMastContent } from "@/components/landing-preview/faq";
import type { HomeContent } from "@/components/landing-preview/home-layout";
import { copy, type Locale } from "@/components/landing-preview/routes";
import { LandingFrame } from "@/components/public-landing/landing-frame";
import { LocalizedFaq } from "@/components/public-landing/localized-faq";
import { LocalizedGuide } from "@/components/public-landing/localized-guide";
import { PublicDocument, publicDocumentContent } from "@/components/public-landing/public-document";
import type { PublishedSubpageSlug } from "@/components/public-landing/public-docs";
import "@/components/landing-preview/assets/landing.css";
import "@/components/public-landing/public.css";

// The only files read are two small, reviewed caption tracks. Reading them
// once per process keeps the transcript in the first server-rendered response.
function readCues(locale: Locale) {
  const path = join(process.cwd(), "public/landing-v6", `story-${locale}.vtt`);
  return readFileSync(path, "utf8").trim().split(/\r?\n\r?\n/).slice(1).map(block => {
    const [timing, ...lines] = block.split(/\r?\n/);
    return { time: timing.slice(3, 8), text: lines.join(" ") };
  });
}

function publicHome(locale: Locale): HomeContent {
  const { services, home, ui, video } = copy[locale];
  return {
    home, videoDuration: "0:42", cues: readCues(locale),
    video: {
      ...video,
      // Internal preview labels are not part of the public player payload.
      details: "",
      disclosure: "",
      language: "",
      reset: "",
      title: locale === "uk" ? "Від пошуку роботи до оферу" : "From job search to job offer",
      lead: locale === "uk"
        ? "Олена знаходить вакансію, допрацьовує резюме з HR Agent і сама надсилає його роботодавцю. Далі — співбесіди й рішення команди."
        : "Olena finds a role, revises her resume with HR Agent, and applies directly. Follow her through the interviews and the employer’s decision.",
      play: locale === "uk" ? "Дивитися відео" : "Watch the video",
    },
    ui: { browse: ui.browse, features: ui.features },
    services,
  };
}

const content = { en: publicHome("en"), uk: publicHome("uk") };
type PublicPage = "home" | PublishedSubpageSlug;

type ServerDocumentPage = Exclude<PublicPage, "home" | "guide" | "faq">;

function PublicContent({ page, locale }: { page: ServerDocumentPage; locale: Locale }) {
  if (page === "about") return <DocumentPage page={page} locale={locale} published />;
  return <PublicDocument page={page} locale={locale} />;
}

export function DashboardLanding({ page = "home" }: { page?: PublicPage }) {
  // Only serialize the copy needed by the visible page. The guide and FAQ
  // render one locale during SSR instead of serializing two server JSX trees.
  if (page === "home" || page === "faq") {
    const full = page === "faq";
    const getFaq = (locale: Locale) => ({
      faq: faqContent(locale, full, true),
      mast: full ? faqMastContent(locale) : undefined,
    });
    return <LandingFrame page={page} content={full ? undefined : content}
      localized={<LocalizedFaq content={{ en: getFaq("en"), uk: getFaq("uk") }} />} />;
  }
  if (page === "guide") {
    return <LandingFrame page={page} localized={<LocalizedGuide content={{
      en: publicDocumentContent("en", "guide"),
      uk: publicDocumentContent("uk", "guide"),
    }} />} />;
  }
  return (
    <LandingFrame
      page={page}
      en={<PublicContent page={page} locale="en" />}
      uk={<PublicContent page={page} locale="uk" />}
    />
  );
}
