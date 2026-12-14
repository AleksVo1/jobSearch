"use client";

import { useRef, useState, type MouseEvent } from "react";
import { flushSync } from "react-dom";

import { useLanguage, type AppLanguage } from "@/components/providers/language-provider";
import type { copy } from "@/components/landing-preview/routes";

type VideoText = typeof copy.en.video;

export function TourPlayer({ video }: { video: VideoText }) {
  const { language, setLanguage } = useLanguage();
  const [lastPlayed, setLastPlayed] = useState<AppLanguage | null>(null);

  return (
    <div className="video-panel">
      <div className="video-languages" role="group" aria-label={video.language}>
        {(["uk", "en"] as const).map(locale => (
          <button type="button" key={locale} lang={locale} aria-pressed={locale === language}
            onClick={() => setLanguage(locale)}>
            {locale === "uk" ? "Українська" : "English"}
          </button>
        ))}
      </div>
      <Recording key={language} locale={language} video={video}
        reset={!!lastPlayed && lastPlayed !== language} onStart={() => setLastPlayed(language)} />
    </div>
  );
}

function Recording({ locale, video, reset, onStart }: {
  locale: AppLanguage;
  video: VideoText;
  reset: boolean;
  onStart: () => void;
}) {
  const file = "/landing-v5/story-" + locale;
  const player = useRef<HTMLVideoElement>(null);
  const trigger = useRef<HTMLAnchorElement>(null);
  const [state, setState] = useState<"idle" | "starting" | "playing" | "error">("idle");

  function failed(element: HTMLVideoElement) {
    if (player.current !== element) return;
    setState("error");
    requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
  }

  async function play(event: MouseEvent<HTMLAnchorElement>) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    if (state === "starting" || state === "playing") return;
    // Mount on demand and call play in the original user gesture (mobile Safari).
    flushSync(() => { onStart(); setState("starting"); });
    const element = player.current;
    if (!element) return;
    try {
      if (element.textTracks[0]) element.textTracks[0].mode = "showing";
      await element.play();
      if (player.current !== element) return;
      setState("playing");
      element.focus({ preventScroll: true });
    } catch {
      failed(element);
    }
  }

  return (
    <>
      <div className="video-shell">
        {(state === "starting" || state === "playing") && (
          <video ref={player} controls playsInline preload="none" aria-label={video.label}
            src={file + ".mp4"} onError={event => failed(event.currentTarget)}>
            <track kind="captions" srcLang={locale} label={locale === "uk" ? "Українська" : "English"}
              src={file + ".vtt"} default />
          </video>
        )}
        <a ref={trigger} className="video-start" href={file + ".mp4"}
          hidden={state === "playing"} aria-busy={state === "starting"} onClick={play}>
          <span className="video-play-icon" aria-hidden="true">
            <span className="play-shape" />
          </span>
          <span className="video-play-label">{video.play}</span>
        </a>
      </div>
      <div className="video-disclosure">
        <span>{video.disclosure}</span>
        {reset && <span role="status" data-video-reset="">{video.reset}</span>}
        {state === "error" && (
          <span role="status" data-video-status="">{video.failed} <a href={file + ".mp4"}>MP4</a></span>
        )}
        <noscript><a href="/landing-v5/story-uk.mp4" lang="uk">Відео українською (MP4)</a></noscript>
      </div>
    </>
  );
}
