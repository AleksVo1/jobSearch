"use client";

import * as React from "react";
import { LoaderCircleIcon } from "lucide-react";
import { useRouter } from "next/navigation";

import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";

export function LoadMoreLink({ href, label = "Load more" }: { href: string; label?: string }) {
  const router = useRouter();
  const { language } = useLanguage();
  const [isLoading, setIsLoading] = React.useState(false);
  const scrollPosition = React.useRef<number | null>(null);
  const requestedHref = React.useRef<string | null>(null);

  React.useEffect(() => {
    if (
      !isLoading ||
      scrollPosition.current === null ||
      requestedHref.current === href
    ) return;

    const position = scrollPosition.current;
    const restoreScroll = () => window.scrollTo({ top: position });
    const animationFrame = window.requestAnimationFrame(() => {
      restoreScroll();
      window.requestAnimationFrame(restoreScroll);
    });

    setIsLoading(false);
    scrollPosition.current = null;
    requestedHref.current = null;
    return () => window.cancelAnimationFrame(animationFrame);
  }, [href, isLoading]);

  return (
    <Button
      type="button"
      variant="outline"
      disabled={isLoading}
      onClick={() => {
        scrollPosition.current = window.scrollY;
        requestedHref.current = href;
        setIsLoading(true);
        router.push(href, { scroll: false });
      }}
    >
      {isLoading ? <LoaderCircleIcon className="animate-spin" data-icon="inline-start" /> : null}
      {isLoading
        ? language === "uk" ? "Завантаження..." : "Loading..."
        : language === "uk" ? "Завантажити ще" : label}
    </Button>
  );
}
