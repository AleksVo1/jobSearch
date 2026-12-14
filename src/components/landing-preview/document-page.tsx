import { ContactPreview } from "./contact";
import { FAQ } from "./faq";
import { Arrow, Icon } from "./icons";
import { copy, route, type DocumentName, type Locale } from "./routes";

function DocumentBody({ locale, page }: { locale: Locale; page: DocumentName }) {
  const { docs, ui, form } = copy[locale];
  const doc = docs[page];
  return (
    <div className="shell doc-grid">
      {doc.notice && (
        <div className="callout">
          <span className="callout-label">{ui.review}</span><p>{doc.notice}</p>
        </div>
      )}
      <aside className="inpage">
        <p className="toc-label">{ui.onPage}</p>
        <nav aria-label={ui.sections}>
          {page === "contact" && <a href="#contact-form"><span className="service-num">↳</span>{form.heading}</a>}
          {doc.sections.map(({ key, title }, i) => (
            <a href={"#" + page + "-" + key} key={key}><span className="service-num">0{i + 1}</span>{title}</a>
          ))}
        </nav>
      </aside>
      <div className="doc-body">
        {page === "contact" && <ContactPreview locale={locale} />}
        {doc.intro && <div className="page-intro"><p>{doc.intro}</p></div>}
        {doc.sections.map(({ key, title, body, steps, items, example, privacy }) => (
          <section id={page + "-" + key} className="doc-section" key={key}>
            <h2 tabIndex={-1}>{title}</h2>
            {body && <p>{body}</p>}
            {steps.length > 0 && (
              <div className="about-steps">
                {steps.map((step, i) => (
                  <section key={step.title}>
                    <span className="step-index" aria-hidden="true">0{i + 1}</span>
                    <div><h3>{step.title}</h3><p>{step.body}</p></div>
                  </section>
                ))}
              </div>
            )}
            {items.length > 0 && (
              <ul className="contact-topics">
                {items.map(item => <li key={item.title}><strong>{item.title}</strong><p>{item.body}</p></li>)}
              </ul>
            )}
            {example && <aside className="contact-example"><strong>{ui.example}</strong><p>{example}</p></aside>}
            {privacy && <div className="doc-links"><a href={route(locale, "privacy")}>{docs.privacy.title}</a></div>}
          </section>
        ))}
        {page === "about" ? (
          // No Next router is hydrated in this standalone preview.
          // eslint-disable-next-line @next/next/no-html-link-for-pages
          <a className="btn inside-action" href="/vacancies">{ui.browse} <Arrow /></a>
        ) : (
          <div className="doc-links">
            {(["contact", "terms", "privacy"] as const).filter(key => key !== page).map(key => (
              <a key={key} href={route(locale, key)}>{docs[key].title}</a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

type DocumentProps = { locale: Locale } & (
  | { published: true; page: "about" | "faq" }
  | { published?: false; page: DocumentName | "faq" }
);

export function DocumentPage({ locale, page, published }: DocumentProps) {
  const { docs, meta, ui } = copy[locale];
  const heading = page === "faq"
    ? { title: ui.faqTitle, deck: meta.faq.description, kicker: "JobSearch" }
    : docs[page];

  return (
    <>
      <div className="page-mast">
        <div className="shell">
          <nav className="crumb" aria-label={ui.crumb}>
            <a href={published ? "/" : route(locale)}>{ui.home}</a>
            <span aria-hidden="true">/</span>
            <span aria-current="page">{heading.title}</span>
          </nav>
          <div className="mast-main">
            <div>
              <span className="tag">{heading.kicker}</span>
              <h1 tabIndex={-1}>{heading.title}</h1>
              <p className="deck">{heading.deck}</p>
              {page === "contact" && <a className="mast-action" href="#contact-form">{ui.form}</a>}
            </div>
            <span className="page-glyph glass"><Icon name={page === "faq" ? "chat" : page} /></span>
          </div>
        </div>
      </div>
      {page === "faq" ? <FAQ locale={locale} full published={published} /> : <DocumentBody locale={locale} page={page} />}
    </>
  );
}
