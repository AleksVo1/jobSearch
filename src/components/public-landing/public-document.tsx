import { copy, type Locale } from "@/components/landing-preview/routes";
import { PublicContactForm } from "./public-contact-form";
import { publishedDocs, type PublishedDocSlug } from "./public-docs";
import { PublicDocumentView, type PublicDocumentContent } from "./public-document-view";

export function publicDocumentContent(locale: Locale, page: PublishedDocSlug): PublicDocumentContent {
  const { ui, docs: { about } } = copy[locale];
  const published = publishedDocs[locale];
  return {
    doc: published[page],
    ui: { crumb: ui.crumb, home: ui.home, form: ui.form, onPage: ui.onPage, sections: ui.sections, example: ui.example, faqShort: ui.faqShort },
    aboutTitle: about.title,
    privacyTitle: published.privacy.title,
    docTitles: {
      guide: published.guide.title,
      contact: published.contact.title,
      terms: published.terms.title,
      privacy: published.privacy.title,
    },
    contactLabel: locale === "uk" ? "Підготувати звернення" : "Prepare a message",
  };
}

export function PublicDocument({ locale, page }: { locale: Locale; page: PublishedDocSlug }) {
  return <PublicDocumentView page={page} content={publicDocumentContent(locale, page)}
    contact={page === "contact" ? <PublicContactForm locale={locale} /> : null} />;
}
