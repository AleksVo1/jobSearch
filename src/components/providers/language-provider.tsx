"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type AppLanguage = "en" | "uk";

const STORAGE_KEY = "job-search-language";

const translations: Record<AppLanguage, Record<string, string>> = {
  en: {
    "nav.mainMenu": "Main Menu",
    "nav.jobManagement": "Job Management",
    "nav.profileData": "Profile & Data",
    "nav.manageIntegrations": "Manage Integrations",
    "nav.home": "Home",
    "nav.jobFeed": "Job Feed",
    "nav.notifications": "Notifications",
    "nav.applications": "Applications",
    "nav.hiddenJobs": "Hidden Jobs",
    "nav.myResume": "My Resume",
    "nav.resumeBuilder": "Resume Builder",
    "nav.qaKnowledgeBase": "QA Knowledge Base",
    "nav.sqlTrainer": "SQL Trainer",
    "nav.jobSources": "Job Sources",
    "nav.settings": "Settings",
    "header.title": "Job Search Workspace",
    "header.subtitle": "Review the newest roles, track resume match quality, and keep your best opportunities close.",
    "language.label": "Language",
    "language.english": "English",
    "language.ukrainian": "Українська",
  },
  uk: {
    "nav.mainMenu": "Головне меню",
    "nav.jobManagement": "Керування вакансіями",
    "nav.profileData": "Профіль і дані",
    "nav.manageIntegrations": "Керування інтеграціями",
    "nav.home": "Головна",
    "nav.jobFeed": "Вакансії",
    "nav.notifications": "Сповіщення",
    "nav.applications": "Відгуки",
    "nav.hiddenJobs": "Приховані вакансії",
    "nav.myResume": "Моє резюме",
    "nav.resumeBuilder": "Конструктор резюме",
    "nav.qaKnowledgeBase": "База знань QA",
    "nav.sqlTrainer": "Тренажер SQL",
    "nav.jobSources": "Джерела вакансій",
    "nav.settings": "Налаштування",
    "header.title": "Робочий простір пошуку роботи",
    "header.subtitle": "Переглядайте нові вакансії, відстежуйте відповідність резюме та зберігайте найкращі можливості.",
    "language.label": "Мова",
    "language.english": "English",
    "language.ukrainian": "Українська",
  },
};

type LanguageContextValue = {
  language: AppLanguage;
  setLanguage: (language: AppLanguage) => void;
  t: (key: string) => string;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<AppLanguage>("en");

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    const timeoutId = window.setTimeout(() => {
      if (saved === "en" || saved === "uk") setLanguageState(saved);
    }, 0);
    return () => window.clearTimeout(timeoutId);
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
    window.localStorage.setItem(STORAGE_KEY, language);
  }, [language]);

  const value = useMemo<LanguageContextValue>(() => ({
    language,
    setLanguage: (nextLanguage) => setLanguageState(nextLanguage),
    t: (key) => translations[language][key] ?? translations.en[key] ?? key,
  }), [language]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error("useLanguage must be used within LanguageProvider");
  return context;
}
