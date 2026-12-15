"use client";

import { useRef, useState, type CSSProperties, type MouseEvent } from "react";
import { flushSync } from "react-dom";

import { useLanguage, type AppLanguage } from "@/components/providers/language-provider";
import type { copy } from "@/components/landing-preview/routes";

type VideoText = typeof copy.en.video;

export function TourPlayer({ video }: { video: VideoText }) {
  const { language } = useLanguage();

  return (
    <div className="video-panel">
      <Recording key={language} locale={language} video={video} />
    </div>
  );
}

function Recording({ locale, video }: { locale: AppLanguage; video: VideoText }) {
  const file = "/landing-v6/story-" + locale;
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
    flushSync(() => setState("starting"));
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
            src={file + ".mp4"} poster={file + ".webp"} onError={event => failed(event.currentTarget)}>
            <track kind="captions" srcLang={locale} label={locale === "uk" ? "Українська" : "English"}
              src={file + ".vtt"} default />
          </video>
        )}
        <a ref={trigger} className="video-start" href={file + ".mp4"}
          style={{ "--video-poster": `url("${file}.webp")` } as CSSProperties}
          hidden={state === "playing"} aria-busy={state === "starting"} onClick={play}>
          <span className="video-play-icon" aria-hidden="true">
            <span className="play-shape" />
          </span>
          <span className="video-play-label">{video.play}</span>
        </a>
      </div>
      {state === "error" && (
        <div className="video-disclosure">
          <span role="status" data-video-status="">{video.failed} <a href={file + ".mp4"}>MP4</a></span>
        </div>
      )}
    </>
  );
}
