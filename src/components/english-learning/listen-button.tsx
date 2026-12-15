"use client";

import { useEffect, useState } from "react";
import { SquareIcon, Volume2Icon } from "lucide-react";

import { useLanguage } from "@/components/providers/language-provider";
import {
  isSpeechSynthesisSupported,
  speakEnglish,
  stopSpeaking,
} from "@/features/english-learning/tts";
import { cn } from "@/lib/utils";

interface ListenButtonProps {
  text: string;
  showSlow?: boolean;
  label?: string;
  className?: string;
  compact?: boolean;
}

export function ListenButton({
  text,
  showSlow = false,
  label,
  className,
  compact = false,
}: ListenButtonProps) {
  const uk = useLanguage().language === "uk";
  const [supported, setSupported] = useState(false);
  const [activeRate, setActiveRate] = useState<number | null>(null);

  useEffect(() => {
    setSupported(isSpeechSynthesisSupported());
    return () => {
      stopSpeaking();
    };
  }, []);

  if (!supported || !text.trim()) return null;

  const toggleSpeak = (rate: number) => {
    if (activeRate === rate) {
      stopSpeaking();
      setActiveRate(null);
      return;
    }
    const started = speakEnglish(text, {
      rate,
      onStart: () => setActiveRate(rate),
      onEnd: () => setActiveRate(null),
      onError: () => setActiveRate(null),
    });
    if (started) setActiveRate(rate);
  };

  const buttonClass = cn(
    "inline-flex items-center justify-center gap-1.5 rounded-lg border border-border bg-card text-xs font-semibold text-foreground transition-colors hover:border-primary/60 hover:bg-accent hover:text-accent-foreground focus-visible:outline-2 focus-visible:outline-ring",
    compact ? "min-h-8 px-2.5 py-1" : "min-h-9 px-3 py-1.5"
  );

  const normalLabel = label ?? (uk ? "Прослухати" : "Listen");
  const stopLabel = uk ? "Зупинити" : "Stop";

  return (
    <span className={cn("inline-flex flex-wrap items-center gap-1.5", className)}>
      <button
        type="button"
        onClick={() => toggleSpeak(1)}
        aria-pressed={activeRate === 1}
        aria-label={activeRate === 1 ? stopLabel : normalLabel}
        className={buttonClass}
      >
        {activeRate === 1 ? (
          <SquareIcon className="size-3.5 fill-current" aria-hidden />
        ) : (
          <Volume2Icon className="size-3.5" aria-hidden />
        )}
        <span>{activeRate === 1 ? stopLabel : normalLabel}</span>
      </button>
      {showSlow ? (
        <button
          type="button"
          onClick={() => toggleSpeak(0.8)}
          aria-pressed={activeRate === 0.8}
          aria-label={
            activeRate === 0.8
              ? stopLabel
              : uk
                ? "Повільно для shadowing (0.8x)"
                : "Slow shadowing speed (0.8x)"
          }
          className={buttonClass}
        >
          {activeRate === 0.8 ? (
            <SquareIcon className="size-3 fill-current" aria-hidden />
          ) : (
            <Volume2Icon className="size-3" aria-hidden />
          )}
          <span>0.8×</span>
        </button>
      ) : null}
    </span>
  );
}
