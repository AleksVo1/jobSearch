import type { ReactNode } from "react";
import Link from "next/link";

import { Arrow, Icon } from "@/components/landing-preview/icons";
import type { PublishedDoc, PublishedDocSlug } from "./public-docs";

const relatedDocs: readonly PublishedDocSlug[] = ["guide", "contact", "terms", "privacy"];

export type PublicDocumentContent = {
  doc: PublishedDoc;
  ui: Record<"crumb" | "home" | "form" | "onPage" | "sections" | "example" | "faqShort", string>;
  aboutTitle: string;
  privacyTitle: string;
  docTitles: Record<PublishedDocSlug, string>;
  contactLabel: string;
};

export function PublicDocumentView({
  content, page, contact,
}: {
  content: PublicDocumentContent;
  page: PublishedDocSlug;
  contact?: ReactNode;
}) {
  const { doc, ui, aboutTitle, privacyTitle, docTitles, contactLabel } = content;
  const iconName = page === "guide" ? "about" : page;

  return (
    <>
      <div className="page-mast">
        <div className="shell">
          <nav className="crumb" aria-label={ui.crumb}>
            <Link href="/" prefetch={false}>
              {ui.home}
            </Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">{doc.title}</span>
          </nav>
          <div className="mast-main">
            <div>
              <span className="tag">{doc.kicker}</span>
              <h1 tabIndex={-1}>{doc.title}</h1>
              <p className="deck">{doc.deck}</p>
              <p className="doc-updated">{doc.updatedLabel}</p>
              {page === "contact" ? (
                <a className="mast-action" href="#contact-form">
                  {ui.form}
                </a>
              ) : null}
            </div>
            <span className="page-glyph glass">
              <Icon name={iconName} />
            </span>
          </div>
        </div>
      </div>

      <div className="shell doc-grid">
        <aside className="inpage">
          <p className="toc-label">{ui.onPage}</p>
          <nav aria-label={ui.sections}>
            {page === "contact" ? (
              <a href="#contact-form">
                <span className="service-num">↳</span>
                {contactLabel}
              </a>
            ) : null}
            {doc.sections.map(({ key, title }, index) => (
              <a href={`#${page}-${key}`} key={key}>
                <span className="service-num">0{index + 1}</span>
                {title}
              </a>
            ))}
          </nav>
        </aside>

        <div className="doc-body">
          {contact}
          {doc.intro ? (
            <div className="page-intro">
              <p>{doc.intro}</p>
            </div>
          ) : null}

          {doc.sections.map(({ key, title, body, steps, items, example, privacyLink }) => (
            <section id={`${page}-${key}`} className="doc-section" key={key}>
              <h2 tabIndex={-1}>{title}</h2>
              {body ? <p>{body}</p> : null}
              {steps && steps.length > 0 ? (
                <div className="about-steps">
                  {steps.map((step, index) => (
                    <section key={step.title}>
                      <span className="step-index" aria-hidden="true">
                        0{index + 1}
                      </span>
                      <div>
                        <h3>{step.title}</h3>
                        <p>{step.body}</p>
                      </div>
                    </section>
                  ))}
                </div>
              ) : null}
              {items && items.length > 0 ? (
                <ul className="contact-topics">
                  {items.map((item) => (
                    <li key={item.title}>
                      <strong>
                        {item.href ? (
                          <a className="tool-link" href={item.href}>
                            {item.title} <span className="out-arrow" aria-hidden="true" />
                          </a>
                        ) : item.title}
                      </strong>
                      <p>{item.body}</p>
                    </li>
                  ))}
                </ul>
              ) : null}
              {example ? (
                <aside className="contact-example">
                  <strong>{ui.example}</strong>
                  <p>{example}</p>
                </aside>
              ) : null}
              {privacyLink ? (
                <div className="doc-links">
                  <Link href="/privacy" prefetch={false}>
                    {privacyTitle}
                  </Link>
                </div>
              ) : null}
            </section>
          ))}

          {doc.primaryCta ? (
            <Link className="btn inside-action" href={doc.primaryCta.href} prefetch={false}>
              {doc.primaryCta.label} <Arrow />
            </Link>
          ) : null}

          <div className="doc-links">
            <Link href="/about" prefetch={false}>
              {aboutTitle}
            </Link>
            <Link href="/faq" prefetch={false}>
              {ui.faqShort}
            </Link>
            {relatedDocs
              .filter((slug) => slug !== page)
              .map((slug) => (
                <Link key={slug} href={`/${slug}`} prefetch={false}>
                  {docTitles[slug]}
                </Link>
              ))}
          </div>
        </div>
      </div>
    </>
  );
}
