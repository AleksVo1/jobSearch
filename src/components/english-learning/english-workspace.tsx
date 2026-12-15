"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { BookOpenIcon, HouseIcon, LayersIcon, MicIcon, RepeatIcon } from "lucide-react";
import Link from "next/link";

import { useLanguage } from "@/components/providers/language-provider";
import { cn } from "@/lib/utils";

const sections = [
  { id: "dashboard", icon: HouseIcon, uk: "Сьогодні", en: "Today" },
  { id: "words", icon: LayersIcon, uk: "Слова", en: "Words" },
  { id: "grammar", icon: BookOpenIcon, uk: "Граматика", en: "Grammar" },
  { id: "speaking", icon: MicIcon, uk: "Розмова", en: "Speaking" },
  { id: "mistakes", icon: RepeatIcon, uk: "Помилки", en: "Mistakes" },
] as const;

export type EnglishHubTab = (typeof sections)[number]["id"] | "coach" | "placement";
export const headingClass = "scroll-mt-20 text-2xl leading-tight font-bold tracking-tight text-foreground outline-none sm:text-3xl";
export const columns = "grid min-w-0 grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-6";
export const progressStyle = "h-2 min-w-0 flex-1 appearance-none overflow-hidden rounded-full bg-border accent-primary [&::-webkit-progress-bar]:bg-border [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-primary [&::-moz-progress-bar]:bg-primary";
export const panel = "min-w-0 rounded-[1.2rem] border border-border bg-card text-card-foreground shadow-sm";

export function EnglishWorkspace({ tab, children }: { tab: EnglishHubTab; children: ReactNode }) {
  const { language } = useLanguage();
  const selected = tab === "coach" || tab === "placement" ? "dashboard" : tab;
  const content = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = content.current;
    if (!container) return;
    // Lazy modules may render a skeleton before the heading appears. Focus the
    // new context once, never on locale changes or while the user is typing.
    const focusHeading = () => {
      const heading = container.querySelector("h1");
      if (!heading) return false;
      if (!container.contains(document.activeElement)) {
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
      }
      return true;
    };
    if (focusHeading()) return;
    const observer = new MutationObserver(() => {
      if (focusHeading()) observer.disconnect();
    });
    observer.observe(container, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [tab]);

  return (
    <div data-native-i18n lang={language} className="mx-auto grid w-full max-w-5xl min-w-0 grid-cols-1 gap-4 text-foreground [overflow-wrap:anywhere] sm:gap-6">
      <nav
        aria-label={language === "uk" ? "Розділи англійської" : "English sections"}
        className="grid min-w-0 grid-cols-5 border-b border-border sm:flex sm:gap-3"
      >
        {sections.map(({ id, icon: Icon, ...labels }) => (
          <Link
            key={id}
            href={`/english-learning?tab=${id}`}
            aria-current={selected === id ? "page" : undefined}
            className={cn(
              "flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 border-b-[3px] pb-2 text-center text-[11px] leading-tight font-bold tracking-tight focus-visible:rounded-lg focus-visible:outline-2 focus-visible:outline-ring min-[375px]:text-xs sm:flex-row sm:gap-2 sm:px-3 sm:text-sm",
              selected === id ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            <Icon size={19} aria-hidden />{labels[language]}
          </Link>
        ))}
      </nav>
      <div className="min-w-0" ref={content}>{children}</div>
    </div>
  );
}
