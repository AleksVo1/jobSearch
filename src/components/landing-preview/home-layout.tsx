import type { ReactNode } from "react";

import { HeroArt } from "./hero-art";
import { Arrow, Icon } from "./icons";
import type { copy } from "./routes";

export type Cues = { time: string; text: string }[];

type Dictionary = typeof copy.en;
export type HomeContent = Pick<Dictionary, "home" | "video" | "services"> & {
  ui: Pick<Dictionary["ui"], "browse" | "features">;
  cues: Cues;
};

type VideoProps = Pick<HomeContent, "video" | "cues"> & { player: ReactNode };

function VideoTour({ video, cues, player }: VideoProps) {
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
          {player}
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

function Services({ home, ui, services, compact }: HomeContent & { compact: boolean }) {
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
                <span className="glyph">{!compact && <Icon name={key} />}</span>
                <span className="service-num">0{index + 1} / 05</span>
              </div>
              <div className="service-label">{service.label}</div>
              <h3>{service.title}</h3>
              <p>{service.description}</p>
              <p className="service-note">{service.note}</p>
              <div className="service-links">
                <a href={href}>{service.cta} {compact ? <span className="out-arrow" /> : <Arrow />}</a>
                {key === "file" && <a href="/resume">{home.pdf} {compact ? <span className="out-arrow" /> : <Arrow />}</a>}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

// Shared, data-only presentation: the hydrated public view never imports
// the protected preview's routing logic, full dictionaries or scripts.
export function HomeLayout({ content, player, compact = false }: {
  content: HomeContent;
  player: ReactNode;
  compact?: boolean;
}) {
  const { home, ui, video, cues } = content;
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
                  {compact ? <span className="browse-arrow" /> : (
                    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M4 12h16m-7-7 7 7-7 7" />
                    </svg>
                  )}
                </a>
                <a className="jumper" href="#workflow">
                  {compact ? <span className="jump-arrow" /> : (
                    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="9.5" /><path d="M12 7v10m-4-4 4 4 4-4" strokeLinecap="round" />
                    </svg>
                  )}
                  {video.hero}
                </a>
              </div>
            </div>
            <div className="art" aria-hidden="true">{!compact && <HeroArt />}</div>
          </section>
        </div>
      </div>
      <VideoTour video={video} cues={cues} player={player} />
      <Services {...content} compact={compact} />
    </>
  );
}
