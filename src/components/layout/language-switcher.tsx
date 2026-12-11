"use client";

import { useLanguage, type AppLanguage } from "@/components/providers/language-provider";

export function LanguageSwitcher() {
  const { language, setLanguage, t } = useLanguage();

  return (
    <label className="relative flex h-10 shrink-0 items-center rounded-lg border border-border bg-card px-2 text-xs font-medium text-muted-foreground sm:h-9" title={t("language.label")}>
      <span className="sr-only">{t("language.label")}</span>
      <select
        aria-label={t("language.label")}
        value={language}
        onChange={(event) => setLanguage(event.target.value as AppLanguage)}
        className="cursor-pointer appearance-none rounded-sm bg-transparent px-1 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        <option value="en">EN</option>
        <option value="uk">UA</option>
      </select>
    </label>
  );
}
