import { FAQ } from "./faq";
import { HeroArt } from "./hero-art";
import { Arrow, Icon } from "./icons";
import { copy, media, route, type Locale } from "./routes";

export type Cues = { time: string; text: string }[];

function VideoTour({ locale, cues }: { locale: Locale; cues: Cues }) {
  const { video } = copy[locale];
  const file = media + "/story-" + locale;
  return (
    <section className="demoOuter" id="workflow">
      <div className="shell glass demoWrap" id="video-language">
        <div className="demo demo-live dual-video">
          <div className="demo-copy">
            <div className="tag">{video.eyebrow}<span className="demo-time">0:29</span></div>
            <h2 tabIndex={-1}>{video.title}</h2>
            <p>{video.lead}</p>
            <details className="demo-transcript">
              <summary>{video.details}</summary>
              <ol>
                {cues.map(({ time, text }) => <li key={time}><span>{time}</span><span>{text}</span></li>)}
              </ol>
            </details>
          </div>
          <div className="video-panel">
            <nav className="video-languages" aria-label={video.language}>
              {(["uk", "en"] as const).map((key) => (
                <a key={key} hrefLang={key} lang={key} href={route(key) + "#workflow"}
                  aria-current={key === locale ? "page" : undefined}>
                  {key === "uk" ? "Українська" : "English"}
                </a>
              ))}
            </nav>
            <div className="video-shell">
              {/* Without JS this is a real, playable link. Enhance only on user activation. */}
              <a className="video-start" href={file + ".mp4"} aria-label={video.playA11y}
                data-label={video.label} data-captions={file + ".vtt"}>
                <span className="video-play-icon" aria-hidden="true">
                  <svg width="25" height="25" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M8 4.5a1 1 0 0 0-1.5.86v13.28a1 1 0 0 0 1.5.86l11.3-6.64a1 1 0 0 0 0-1.72L8 4.5Z" />
                  </svg>
                </span>
                <span className="video-play-label">{video.play}</span>
              </a>
            </div>
            <div className="video-disclosure">
              <span>{video.disclosure}</span>
              <span role="status" data-video-reset="" hidden>{video.reset}</span>
              <span role="status" data-video-status="" hidden>{video.failed} <a href={file + ".mp4"}>MP4</a></span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

const actions = [
  ["search", "/vacancies"],
  ["file", "/resume-builder"],
  ["edit", "/vacancies"],
  ["track", "/applications"],
  ["chat", "/hr-agent"],
] as const;

function Services({ locale }: { locale: Locale }) {
  const { home, ui, services } = copy[locale];
  return (
    <section className="shell rich-section" id="features">
      <div className="rich-head">
        <div className="tag">{ui.features}</div>
        <h2 tabIndex={-1}>{home.featuresTitle}</h2>
        <p>{home.featuresText}</p>
      </div>
      <div className="service-grid">
        {actions.map(([key, href], index) => {
          const service = services[key];
          return (
            <article key={key} className={"serviceCard service-" + key}>
              <div className="service-top">
                <span className="glyph"><Icon name={key} /></span>
                <span className="service-num">0{index + 1} / 05</span>
              </div>
              <div className="service-label">{service.label}</div>
              <h3>{service.title}</h3>
              <p>{service.description}</p>
              <p className="service-note">{service.note}</p>
              <div className="service-links">
                <a href={href}>{service.cta} <Arrow /></a>
                {key === "file" && <a href="/resume">{home.pdf} <Arrow /></a>}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function Home({ locale, cues }: { locale: Locale; cues: Cues }) {
  const { home, ui, video } = copy[locale];
  return (
    <>
      <div className="sky">
        <div className="shell">
          <section className="hero" id="problem">
            <div className="copy">
              <h1 tabIndex={-1}>{home.title}{" "}<em>{home.emphasis}</em></h1>
              <p>{home.deck}</p>
              <div className="actions">
                {/* No Next router is hydrated in this standalone preview. */}
                {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
                <a className="btn" href="/vacancies">
                  {ui.browse}
                  <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 12h16m-7-7 7 7-7 7" />
                  </svg>
                </a>
                <a className="jumper" href="#workflow">
                  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="9.5" /><path d="M12 7v10m-4-4 4 4 4-4" strokeLinecap="round" />
                  </svg>
                  {video.hero}
                </a>
              </div>
            </div>
            <div className="art" aria-hidden="true"><HeroArt /></div>
          </section>
        </div>
      </div>
      <VideoTour locale={locale} cues={cues} />
      <Services locale={locale} />
      <FAQ locale={locale} />
    </>
  );
}
