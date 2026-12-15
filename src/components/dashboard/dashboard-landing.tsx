import { readFileSync } from "node:fs";
import { join } from "node:path";

import { DocumentPage } from "@/components/landing-preview/document-page";
import { FAQ } from "@/components/landing-preview/faq";
import type { HomeContent } from "@/components/landing-preview/home-layout";
import { copy, type Locale } from "@/components/landing-preview/routes";
import { LandingFrame } from "@/components/public-landing/landing-frame";
import { PublicDocument } from "@/components/public-landing/public-document";
import type { PublishedSubpageSlug } from "@/components/public-landing/public-docs";
import "@/components/landing-preview/assets/landing.css";
import "@/components/public-landing/public.css";

// The only files read are two small, reviewed caption tracks. Reading them
// once per process keeps the transcript in the first server-rendered response.
function readCues(locale: Locale) {
  const path = join(process.cwd(), "public/landing-v5", `story-${locale}.vtt`);
  return readFileSync(path, "utf8").trim().split(/\r?\n\r?\n/).slice(1).map(block => {
    const [timing, ...lines] = block.split(/\r?\n/);
    return { time: timing.slice(3, 8), text: lines.join(" ") };
  });
}

function publicHome(locale: Locale): HomeContent {
  const { services, home, ui, video } = copy[locale];
  return {
    home, video, cues: readCues(locale),
    ui: { browse: ui.browse, features: ui.features },
    services: {
      ...services,
      file: {
        ...services.file,
        description: locale === "uk"
          ? "Завантажте PDF для перевірки ATS або створіть резюме в конструкторі й збережіть його як PDF. Якщо вакансія підтримує порівняння, звірте активне резюме з вимогами."
          : "Upload a PDF for an ATS check, or build a resume and export it as a PDF. On supported listings, compare your active resume with the job requirements.",
      },
      track: {
        ...services.track,
        description: locale === "uk"
          ? "Оновлюйте статус відгуку й додавайте нотатки, коли роботодавець відповідає. Позначка про відгук допомагає вести облік, але нічого не надсилає."
          : services.track.description,
      },
    },
  };
}

const content = { en: publicHome("en"), uk: publicHome("uk") };
type PublicPage = "home" | PublishedSubpageSlug;

function PublicContent({ page, locale }: { page: PublicPage; locale: Locale }) {
  if (page === "home") return <FAQ locale={locale} published />;
  if (page === "about" || page === "faq") return <DocumentPage page={page} locale={locale} published />;
  return <PublicDocument page={page} locale={locale} />;
}

export function DashboardLanding({ page = "home" }: { page?: PublicPage }) {
  // Only render these public fragments. Never pass the preview dictionaries
  // (which also contain unpublished policies and contact copy) to a client.
  return (
    <LandingFrame
      page={page} content={page === "home" ? content : undefined}
      en={<PublicContent page={page} locale="en" />}
      uk={<PublicContent page={page} locale="uk" />}
    />
  );
}
