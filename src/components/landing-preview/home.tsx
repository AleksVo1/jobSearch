import { FAQ } from "./faq";
import { HomeLayout, type Cues } from "./home-layout";
import { copy, media, route, type Locale } from "./routes";

export type { Cues } from "./home-layout";

function PreviewPlayer({ locale }: { locale: Locale }) {
  const { video } = copy[locale];
  const file = media + "/story-" + locale;
  return (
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
  );
}

export function Home({ locale, cues }: { locale: Locale; cues: Cues }) {
  const { ui, home, video, services } = copy[locale];
  return (
    <>
      <HomeLayout content={{ ui, home, video, services, cues }} player={<PreviewPlayer locale={locale} />} />
      <FAQ locale={locale} />
    </>
  );
}
