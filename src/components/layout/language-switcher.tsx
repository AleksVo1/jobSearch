"use client";

import { NativeSelect } from "@/components/ui/native-select";
import { useLanguage, type AppLanguage } from "@/components/providers/language-provider";

export function LanguageSwitcher({ workspace = false }: { workspace?: boolean } = {}) {
  const { language, setLanguage, t } = useLanguage();

  if (workspace) {
    return (
      <NativeSelect
        aria-label={t("language.label")}
        value={language}
        onChange={(event) => setLanguage(event.target.value as AppLanguage)}
        containerClassName="shrink-0"
        compact
      >
        <option value="en">EN</option>
        <option value="uk">UA</option>
      </NativeSelect>
    );
  }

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
