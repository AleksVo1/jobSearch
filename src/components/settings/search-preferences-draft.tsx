"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

import { useLanguage } from "@/components/providers/language-provider";

const SearchPreferencesDraftContext = createContext<{
  blocked: boolean;
  setDirty: (dirty: boolean) => void;
} | null>(null);

export function SearchPreferencesDraft({ children, unavailable = false }: { children: ReactNode; unavailable?: boolean }) {
  const [dirty, setDirty] = useState(false);
  const value = useMemo(() => ({ blocked: dirty || unavailable, setDirty }), [dirty, unavailable]);
  return <SearchPreferencesDraftContext.Provider value={value}>{children}</SearchPreferencesDraftContext.Provider>;
}

export function useSearchPreferencesDraft() {
  return useContext(SearchPreferencesDraftContext);
}

export function UnsavedSearchPreferencesNotice() {
  const draft = useSearchPreferencesDraft();
  const { language } = useLanguage();
  if (!draft?.blocked) return null;
  const uk = language === "uk";
  return <p role="status" className="rounded-lg bg-info p-3 text-sm text-info-foreground">
    <a className="font-semibold underline underline-offset-2" href="#search-domains">
      {uk ? "Перевірте напрями пошуку" : "Check your search directions"}
    </a>{" "}
    {uk ? "і збережіть їх перед оновленням вакансій." : "and save them before refreshing vacancies."}
  </p>;
}
