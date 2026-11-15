"use client";

import { LoaderCircleIcon } from "lucide-react";

import { useLanguage } from "@/components/providers/language-provider";

export default function Loading() {
  const { language } = useLanguage();
  const label = language === "uk" ? "Завантаження сторінки" : "Loading page";

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-background/80 backdrop-blur-[2px]"
      role="status"
      aria-live="polite"
      aria-label={label}
    >
      <div className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 shadow-sm">
        <LoaderCircleIcon className="size-5 animate-spin text-primary motion-reduce:animate-none" aria-hidden="true" />
        <span className="text-sm font-medium text-foreground">{label}…</span>
      </div>
    </div>
  );
}
