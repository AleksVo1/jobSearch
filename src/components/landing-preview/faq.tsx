import { publishedFaqExtras } from "@/components/public-landing/public-docs";
import { FaqView, type FaqContent, type FaqMastContent } from "./faq-view";
import { copy, route, type Locale } from "./routes";

export function faqContent(locale: Locale, full: boolean, published: boolean): FaqContent {
  const { ui, docs, home, faqs } = copy[locale];
  const { privacyAnswer, contactAnswer } = publishedFaqExtras[locale];
  return {
    topicsLabel: ui.faqTopics,
    faqLabel: ui.faqShort,
    title: home.faqTitle,
    intro: home.faqText,
    all: { href: published ? "/faq" : route(locale, "faq"), label: home.all },
    faqs: faqs.map(({ label, questions }) => ({
      label,
      questions: (full ? questions : questions.slice(0, 1)).map(({ question, answer, link }) => {
        const linkedDoc = link === "privacy" || link === "contact" ? link : null;
        return {
          question,
          answer: !published ? answer : linkedDoc === "privacy" ? privacyAnswer : linkedDoc === "contact" ? contactAnswer : answer,
          link: linkedDoc ? {
            href: published ? `/${linkedDoc}` : route(locale, linkedDoc),
            label: docs[linkedDoc].title,
          } : null,
        };
      }),
    })),
  };
}

export function faqMastContent(locale: Locale): FaqMastContent {
  const { ui, meta } = copy[locale];
  return { crumb: ui.crumb, home: { href: "/", label: ui.home }, title: ui.faqTitle, kicker: "JobSearch", deck: meta.faq.description };
}

export function FAQ({ locale, full = false, published = false }: {
  locale: Locale;
  full?: boolean;
  published?: boolean;
}) {
  return <FaqView content={faqContent(locale, full, published)} full={full} compact={published} />;
}
