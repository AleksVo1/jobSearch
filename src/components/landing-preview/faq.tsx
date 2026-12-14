import { Arrow } from "./icons";
import { copy, route, type Locale } from "./routes";

export function FAQ({ locale, full = false }: { locale: Locale; full?: boolean }) {
  const { ui, faqs, docs, home } = copy[locale];
  const id = (i: number) => (full ? "faq-topic-" : "faq-") + (i + 1);
  const Heading = full ? "h2" : "h3";
  const topics = (
    <nav className="faq-jumps" aria-label={ui.faqTopics}>
      {faqs.map(({ label }, i) => <a key={label} href={"#" + id(i)}>{label}</a>)}
    </nav>
  );
  return (
    <section className={"rich-section faq-section" + (full ? " full-faq" : "")} id="faq">
      <div className="shell">
        {full ? topics : (
          <div className="rich-head">
            <div className="tag">{ui.faqShort}</div>
            <h2 tabIndex={-1}>{home.faqTitle}</h2>
            <p>{home.faqText}</p>
            {topics}
          </div>
        )}
        <div className="faq-grid">
          {faqs.map(({ label, questions }, i) => (
            <section className="faqGroup" key={label} id={id(i)}>
              <Heading tabIndex={-1}><span className="group-num">0{i + 1}</span>{label}</Heading>
              <div className="features">
                {(full ? questions : questions.slice(0, 1)).map(({ question, answer, link }) => (
                  <details key={question}>
                    <summary>{question}</summary>
                    <p>{answer}</p>
                    {(link === "privacy" || link === "contact") &&
                      <a href={route(locale, link)}>{docs[link].title} <Arrow /></a>}
                  </details>
                ))}
              </div>
            </section>
          ))}
        </div>
        {!full && <a className="secondary-action" href={route(locale, "faq")}>{home.all} <Arrow /></a>}
      </div>
    </section>
  );
}
