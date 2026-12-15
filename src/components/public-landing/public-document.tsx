import Link from "next/link";

import { Arrow, Icon } from "@/components/landing-preview/icons";
import { copy, type Locale } from "@/components/landing-preview/routes";
import { PublicContactForm } from "./public-contact-form";
import { publishedDocs, type PublishedDocSlug } from "./public-docs";

const relatedDocs: readonly PublishedDocSlug[] = ["guide", "contact", "terms", "privacy"];

export function PublicDocument({
  locale,
  page,
}: {
  locale: Locale;
  page: PublishedDocSlug;
}) {
  const { ui } = copy[locale];
  const docs = publishedDocs[locale];
  const doc = docs[page];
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
                {locale === "uk" ? "Підготувати звернення" : "Prepare a message"}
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
          {page === "contact" ? <PublicContactForm locale={locale} /> : null}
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
                      <strong>{item.title}</strong>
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
                    {docs.privacy.title}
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
              {copy[locale].docs.about.title}
            </Link>
            <Link href="/faq" prefetch={false}>
              {ui.faqShort}
            </Link>
            {relatedDocs
              .filter((slug) => slug !== page)
              .map((slug) => (
                <Link key={slug} href={`/${slug}`} prefetch={false}>
                  {docs[slug].title}
                </Link>
              ))}
          </div>
        </div>
      </div>
    </>
  );
}
