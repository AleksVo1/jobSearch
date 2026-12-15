import { Arrow, Icon } from "./icons";

type FaqLink = { href: string; label: string };

export type FaqContent = {
  topicsLabel: string;
  faqLabel: string;
  title: string;
  intro: string;
  all: FaqLink;
  faqs: { label: string; questions: { question: string; answer: string; link: FaqLink | null }[] }[];
};

export type FaqMastContent = {
  crumb: string;
  home: FaqLink;
  title: string;
  kicker: string;
  deck: string;
};

export function FaqMast({ content }: { content: FaqMastContent }) {
  return (
    <div className="page-mast">
      <div className="shell">
        <nav className="crumb" aria-label={content.crumb}>
          <a href={content.home.href}>{content.home.label}</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{content.title}</span>
        </nav>
        <div className="mast-main">
          <div>
            <span className="tag">{content.kicker}</span>
            <h1 tabIndex={-1}>{content.title}</h1>
            <p className="deck">{content.deck}</p>
          </div>
          <span className="page-glyph glass"><Icon name="chat" /></span>
        </div>
      </div>
    </div>
  );
}

export function FaqView({ content, full = false, compact = false }: {
  content: FaqContent; full?: boolean; compact?: boolean;
}) {
  const { faqs } = content;
  const id = (i: number) => (full ? "faq-topic-" : "faq-") + (i + 1);
  const Heading = full ? "h2" : "h3";
  const topics = (
    <nav className="faq-jumps" aria-label={content.topicsLabel}>
      {faqs.map(({ label }, i) => <a key={label} href={"#" + id(i)}>{label}</a>)}
    </nav>
  );
  return (
    <section className={"rich-section faq-section" + (full ? " full-faq" : "")} id="faq">
      <div className="shell">
        {full ? topics : (
          <div className="rich-head">
            <div className="tag">{content.faqLabel}</div>
            <h2 tabIndex={-1}>{content.title}</h2>
            <p>{content.intro}</p>
            {topics}
          </div>
        )}
        <div className="faq-grid">
          {faqs.map(({ label, questions }, i) => (
            <section className="faqGroup" key={label} id={id(i)}>
              <Heading tabIndex={-1}><span className="group-num">0{i + 1}</span>{label}</Heading>
              <div className="features">
                {questions.map(({ question, answer, link }) => (
                  <details key={question}>
                    <summary>{question}</summary>
                    <p>{answer}</p>
                    {link && (
                      <a href={link.href}>
                        {link.label} {compact ? <span className="out-arrow" /> : <Arrow />}
                      </a>
                    )}
                  </details>
                ))}
              </div>
            </section>
          ))}
        </div>
        {!full && <a className="secondary-action" href={content.all.href}>{content.all.label} {compact ? <span className="out-arrow" /> : <Arrow />}</a>}
      </div>
    </section>
  );
}
