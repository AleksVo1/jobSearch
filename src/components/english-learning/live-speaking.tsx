"use client";

import { MicIcon, Volume2Icon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { initialLiveState, LiveConversation } from "@/features/english-learning/live-conversation";
import { maxTurnSeconds, openingQuestion } from "@/features/english-learning/live-speaking";
import { cn } from "@/lib/utils";
import { panel } from "./english-workspace";

const labels = {
  uk: {
    title: "Розмова з ШІ", heading: "Співрозмовник", you: "Ви", end: "Завершити й очистити",
    detail: "Дайте коротку відповідь англійською. ШІ підхопить вашу думку й поставить наступне запитання.",
    privacy: "Коли ви натискаєте «Надіслати», Cloudflare Workers AI обробляє запис, його текст і до двох попередніх пар реплік. Не згадуйте особистих даних. Ми рахуємо спроби, але не зберігаємо розмову в профілі. Безкоштовно до 8 спроб на акаунт і 64 на весь сервіс за добу (UTC).",
    consent: "Погоджуюся на обробку для цієї розмови",
    first: "Почати запис", next: "Відповісти", send: "Надіслати", discard: "Скасувати запис",
    replay: "Прослухати", skip: "Зупинити озвучення", alternate: "Запис із розбором замість діалогу",
    permission: "Запитуємо доступ до мікрофона…", recording: "Запис", review: "Час вичерпано. Запис ще не надіслано.",
    sending: "Готуємо відповідь…", speaking: "Відтворюємо відповідь на пристрої…",
    quota: "Безкоштовний ліміт вичерпано. Платний режим не вмикається. Оновіть сторінку після 00:00 UTC.",
    mic: "Не вдалося записати голос. Перевірте доступ до мікрофона.",
    unsupported: "Цей браузер не підтримує потрібний формат запису.",
    noSpeech: "Не вдалося розпізнати слова. Спробуйте сказати ще раз.",
    shorter: "Спробуйте відповісти одним коротким реченням.",
    unavailable: "Не вдалося отримати відповідь. Автоматично запис не надсилатимемо повторно.",
    busy: "Зараз сервіс зайнятий. Спробуйте пізніше.", auth: "Сеанс змінився. Оновіть сторінку й увійдіть знову.",
    noVoice: "Локальний англійський голос недоступний. Прочитайте відповідь або спробуйте прослухати її ще раз.",
    tap: "Браузер не відтворив відповідь. Натисніть «Прослухати».", hidden: "Розмову завершено, бо сторінка була неактивна.",
    finishing: "Завершуємо запис…", duration: "До 20 с на репліку. Мікрофон вмикаєте лише ви.",
  },
  en: {
    title: "Voice chat with AI", heading: "Practice partner", you: "You", end: "End and clear",
    detail: "Give a short answer in English. Your AI partner will follow up on what you say.",
    privacy: "When you tap Send, Cloudflare Workers AI processes your recording, its transcript and up to two previous exchanges. Leave out personal details. We count attempts but don’t save the conversation to your profile. Each UTC day includes up to 8 free attempts per account and 64 across the service.",
    consent: "I agree to this processing for this conversation",
    first: "Start recording", next: "Reply", send: "Send", discard: "Discard recording",
    replay: "Listen", skip: "Stop playback", alternate: "Practise a recorded answer with feedback instead",
    permission: "Requesting microphone access…", recording: "Recording", review: "Time’s up. Your recording hasn’t been sent.",
    sending: "Preparing a response…", speaking: "Playing the response on this device…",
    quota: "The free daily limit has been reached. We won’t switch to a paid service. Refresh after 00:00 UTC.",
    mic: "Couldn’t record your voice. Check microphone access.",
    unsupported: "This browser doesn’t support the required recording format.",
    noSpeech: "We couldn’t hear any words. Try saying that again.",
    shorter: "Try one short sentence.",
    unavailable: "We couldn’t get a response. We won’t resend your recording automatically.",
    busy: "The service is busy. Please try again later.", auth: "Your session changed. Refresh and sign in again.",
    noVoice: "No local English voice is available. Read the reply or try listening again.",
    tap: "Your browser couldn’t play the reply. Tap Listen.", hidden: "Conversation cleared while this page was inactive.",
    finishing: "Finishing your recording…", duration: "Up to 20 seconds per turn. Only you can start the microphone.",
  },
};

const button = "h-auto min-h-11 min-w-0 whitespace-normal py-2";

export function LiveSpeaking({ scope }: { scope: string }) {
  const { language } = useLanguage();
  const t = labels[language];
  const [state, setState] = useState(initialLiveState);
  const [consent, setConsent] = useState(false);
  const [session] = useState(() => new LiveConversation(scope, setState));
  const { phase, turns, notice } = state;
  const idle = phase === "idle";
  const ready = phase === "ready";
  const latest = turns.at(-1);

  useEffect(() => {
    const stop = () => {
      session.end(true);
      setConsent(false);
    };
    const onVisibility = () => { if (document.hidden) stop(); };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", stop);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", stop);
      session.end(false, false);
    };
  }, [session]);

  function end() {
    session.end();
    setConsent(false);
  }

  return (
    <section aria-labelledby="live-title" className={cn(panel, "mx-auto grid max-w-xl grid-cols-1 gap-4 p-4 [overflow-wrap:anywhere] sm:p-6")}>
      <div>
        <h2 id="live-title" className="text-xl font-bold">{t.title}</h2>
        {idle && <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{t.detail}</p>}
      </div>
      <div className="grid min-w-0 gap-3" aria-live="polite">
        {latest && <div className="rounded-xl bg-muted p-3">
          <p className="text-xs font-semibold text-muted-foreground">{t.you}</p>
          <p lang="en" className="mt-1 text-sm">{latest.transcript}</p>
        </div>}
        <div className="rounded-xl bg-accent p-3 text-accent-foreground">
          <p className="text-xs font-semibold">{t.heading}</p>
          <p lang="en" className="mt-1 text-lg leading-snug font-medium">{latest?.reply ?? openingQuestion}</p>
        </div>
      </div>
      {idle && <div className="grid gap-2">
        <p id="live-privacy" className="text-sm leading-relaxed text-muted-foreground">{t.privacy}</p>
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium">
          <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={consent} aria-describedby="live-privacy"
            onChange={event => setConsent(event.target.checked)} />
          {t.consent}
        </label>
      </div>}
      {(idle || ready) && <p className="text-sm text-muted-foreground">{t.duration}</p>}
      <div role="status" className="text-sm font-medium empty:hidden">
        {notice ? t[notice] : phase !== "blocked" && phase !== "idle" && phase !== "ready" && t[phase]}
        {phase === "recording" && <span aria-hidden> · {state.seconds} / {maxTurnSeconds}</span>}
      </div>
      <div className="grid min-w-0 grid-cols-1 gap-2 sm:flex sm:flex-wrap">
        {(idle || ready) && <Button className={button} disabled={!consent} onClick={() => void session.record(consent)}>
          <MicIcon aria-hidden />{latest ? t.next : t.first}
        </Button>}
        {(phase === "recording" || phase === "review") && <Button className={button} onClick={() => session.send()}>{t.send}</Button>}
        {["recording", "review", "permission"].includes(phase) &&
          <Button variant="outline" className={button} onClick={() => session.discard()}>{t.discard}</Button>}
        {(idle || ready) && <Button variant="outline" className={button} onClick={() => session.play()}>
          <Volume2Icon aria-hidden />{t.replay}
        </Button>}
        {phase === "speaking" && <Button variant="outline" className={button} onClick={() => session.skipPlayback()}>{t.skip}</Button>}
        {!idle && phase !== "quota" && <Button variant="ghost" className={button} onClick={end}>{t.end}</Button>}
      </div>
      {(idle || phase === "blocked" || phase === "quota") && (
        <Link className="inline-flex min-h-11 items-center text-sm font-semibold text-primary underline underline-offset-4"
          href="/english-learning?tab=speaking&practice=review">{t.alternate}</Link>
      )}
    </section>
  );
}
