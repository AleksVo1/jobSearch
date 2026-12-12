"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

export type AppLanguage = "en" | "uk";

const STORAGE_KEY = "job-search-language";

type UkTranslationBundle = typeof import("./uk-translations");

let ukBundlePromise: Promise<UkTranslationBundle> | null = null;
function loadUkTranslations(): Promise<UkTranslationBundle> {
  if (!ukBundlePromise) {
    ukBundlePromise = import("./uk-translations");
  }
  return ukBundlePromise;
}

function translateTextNode(node: Text, dictionary: Record<string, string>, prefixKeys: string[]) {
  const parent = node.parentElement;
  if (!parent || parent.closest("[data-native-i18n]") || ["SCRIPT", "STYLE", "PRE", "TEXTAREA", "SELECT"].includes(parent.tagName)) return;
  const value = node.nodeValue ?? "";
  const trimmed = value.trim();
  const exactTranslation = dictionary[trimmed];
  const prefixKey = exactTranslation ? undefined : prefixKeys.find((key) => trimmed.startsWith(`${key} `));
  const translated = exactTranslation ?? (prefixKey ? `${dictionary[prefixKey]}${trimmed.slice(prefixKey.length)}` : undefined);
  if (translated) node.nodeValue = value.replace(trimmed, translated);
}

function translateElement(element: HTMLElement, dictionary: Record<string, string>) {
  if (element.closest("[data-native-i18n]")) return;
  for (const attribute of ["placeholder", "title", "aria-label"]) {
    const value = element.getAttribute(attribute);
    const translated = value ? dictionary[value.trim()] : undefined;
    if (translated) element.setAttribute(attribute, value!.replace(value!.trim(), translated));
  }
  if (element.tagName === "OPTION") {
    const value = element.textContent?.trim() ?? "";
    const translated = dictionary[value];
    if (translated) element.textContent = translated;
  }
}

function translateSubtree(root: Node, dictionary: Record<string, string>, prefixKeys: string[]) {
  if (root instanceof Text) {
    translateTextNode(root, dictionary, prefixKeys);
    return;
  }
  if (root instanceof HTMLElement) translateElement(root, dictionary);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  let current: Node | null;
  while ((current = walker.nextNode())) {
    if (current instanceof Text) translateTextNode(current, dictionary, prefixKeys);
    else if (current instanceof HTMLElement) translateElement(current, dictionary);
  }
}

function deduplicateRoots(roots: Set<Node>): Node[] {
  const list = Array.from(roots);
  if (list.length <= 1) return list;
  return list.filter(
    (node) => !list.some((other) => other !== node && other.contains(node))
  );
}

const translations: Record<AppLanguage, Record<string, string>> = {
  en: {
    "nav.mainMenu": "Job Search",
    "nav.menu": "Menu",
    "sync.sync": "Sync",
    "sync.syncing": "Syncing",
    "sync.parsing": "Parsing vacancies. Please keep this page open.",
    "sync.automaticLast": "Automatic refresh is active. The last automatic sync started",
    "sync.manualLast": "Automatic refresh is disabled. The last manual sync started",
    "sync.automaticWaiting": "Automatic refresh is active. The next scheduled run will be recorded here.",
    "sync.manualNone": "Automatic refresh is disabled. No manual updates have been recorded yet.",
    "nav.jobManagement": "Job Management",
    "nav.profileData": "Career & Learning",
    "nav.manageIntegrations": "System",
    "nav.home": "Home",
    "nav.jobFeed": "Vacancies",
    "nav.notifications": "Notifications",
    "nav.applications": "Applications",
    "nav.hiddenJobs": "Hidden vacancies",
    "nav.qaLeads": "Company Search",
    "nav.myResume": "My Resume",
    "nav.resumeBuilder": "Resume Builder",
    "nav.hrAgent": "HR Agent",
    "nav.qaKnowledgeBase": "QA Knowledge Base",
    "nav.sqlTrainer": "SQL Trainer",
    "nav.englishLearning": "English Learning",
    "nav.istqbCtfl": "ISTQB CTFL",
    "nav.jobSources": "Job Sources",
    "nav.settings": "Settings",
    "nav.account": "Account",
    "header.title": "Job Search Workspace",
    "header.subtitle": "Tools for finding work.",
    "language.label": "Language",
    "nav.openProfile": "Open profile",
    "nav.signOut": "Sign out",
    "nav.signIn": "Sign in",
    "nav.profile": "Profile",
    "language.english": "English",
    "language.ukrainian": "Українська",
    "Resume Builder": "Resume Builder",
    "Create an ATS-friendly resume, preview it instantly, and export the version you need for job applications.": "Create an ATS-friendly resume, preview it instantly, and export the version you need for job applications.",
    "Saving...": "Saving...",
    "Checking...": "Checking...",
    "Preparing PDF...": "Preparing PDF...",
    "Save Draft": "Save Draft",
    "Run ATS Check": "Run ATS Check",
    "Preview PDF": "Preview PDF",
    "Download PDF": "Download PDF",
    Template: "Template",
    "Resume density": "Resume density",
    "DRAFT LOADED": "DRAFT LOADED",
    "ATS Classic": "ATS Classic",
    "Modern Two Column": "Modern Two Column",
    Comfortable: "Comfortable",
    Compact: "Compact",
    "Use for vacancy comparisons": "Use for vacancy comparisons",
    "Used for vacancy comparisons": "Used for vacancy comparisons",
    "Selecting...": "Selecting...",
    "Vacancy keywords to verify": "Vacancy keywords to verify",
    "Add a keyword only when it reflects your real experience. The suggested Skills group is selected automatically.": "Add a keyword only when it reflects your real experience. The suggested Skills group is selected automatically.",
    "already added": "already added",
    Add: "Add",
    to: "to",
    "Compare the selected resume with this vacancy. The source is shown below the result.": "Compare the selected resume with this vacancy. The source is shown below the result.",
    "Comparison source": "Comparison source",
    "Resume Builder draft": "Resume Builder draft",
    "Uploaded file": "Uploaded file",
    "No resume source is selected for comparison.": "No resume source is selected for comparison.",
    "Keywords to add if true": "Keywords to add if true",
    "Open the builder to add only the keywords you can confirm from real experience.": "Open the builder to add only the keywords you can confirm from real experience.",
    "Verify and add in Resume Builder": "Verify and add in Resume Builder",
  },
  uk: {
    "nav.mainMenu": "Пошук роботи",
    "nav.menu": "Меню",
    "sync.sync": "Синхронізувати",
    "sync.syncing": "Синхронізація",
    "sync.parsing": "Синхронізуємо вакансії. Не закривайте цю сторінку.",
    "sync.automaticLast": "Автоматичне оновлення активне. Останню синхронізацію запущено",
    "sync.manualLast": "Автоматичне оновлення вимкнено. Останню ручну синхронізацію запущено",
    "sync.automaticWaiting": "Автоматичне оновлення активне. Наступний запуск буде відображено тут.",
    "sync.manualNone": "Автоматичне оновлення вимкнено. Ручних оновлень ще не зафіксовано.",
    "nav.jobManagement": "Керування вакансіями",
    "nav.profileData": "Кар’єра й навчання",
    "nav.manageIntegrations": "Система",
    "nav.home": "Робочий простір",
    "nav.jobFeed": "Вакансії",
    "nav.notifications": "Сповіщення",
    "nav.applications": "Відгуки",
    "nav.hiddenJobs": "Приховані вакансії",
    "nav.qaLeads": "Пошук компаній",
    "nav.myResume": "Моє резюме",
    "nav.resumeBuilder": "Конструктор резюме",
    "nav.hrAgent": "HR Агент",
    "nav.qaKnowledgeBase": "База знань QA",
    "nav.sqlTrainer": "Тренажер SQL",
    "nav.englishLearning": "Англійська",
    "nav.istqbCtfl": "ISTQB CTFL",
    "nav.jobSources": "Джерела вакансій",
    "nav.settings": "Налаштування",
    "nav.account": "Профіль",
    "header.title": "Робочий простір пошуку роботи",
    "header.subtitle": "Інструменти для пошуку роботи.",
    "language.label": "Мова",
    "nav.openProfile": "Відкрити профіль",
    "nav.signOut": "Вийти",
    "nav.signIn": "Увійти",
    "nav.profile": "Профіль",
    "language.english": "English",
    "language.ukrainian": "Українська",
    "Resume Builder": "Конструктор резюме",
    "Create an ATS-friendly resume, preview it instantly, and export the version you need for job applications.": "Створюйте резюме, зручне для ATS, одразу переглядайте результат і завантажуйте потрібну версію для відгуку.",
    "Saving...": "Збереження...",
    "Checking...": "Перевірка...",
    "Preparing PDF...": "Підготовка PDF...",
    "Save Draft": "Зберегти чернетку",
    "Run ATS Check": "Запустити ATS-перевірку",
    "Preview PDF": "Переглянути PDF",
    "Download PDF": "Завантажити PDF",
    Template: "Шаблон",
    "Resume density": "Щільність резюме",
    "DRAFT LOADED": "ЧЕРНЕТКУ ЗАВАНТАЖЕНО",
    "ATS Classic": "ATS Classic",
    "Modern Two Column": "Сучасний у дві колонки",
    Comfortable: "Комфортна",
    Compact: "Компактна",
    "Use for vacancy comparisons": "Використовувати для порівняння вакансій",
    "Used for vacancy comparisons": "Використовується для порівняння вакансій",
    "Selecting...": "Вибір...",
    "Vacancy keywords to verify": "Ключові слова вакансії для перевірки",
    "Add a keyword only when it reflects your real experience. The suggested Skills group is selected automatically.": "Додавайте ключове слово лише коли воно відповідає вашому реальному досвіду. Групу Skills запропоновано автоматично.",
    "already added": "вже додано",
    Add: "Додати",
    to: "до",
    "Compare the selected resume with this vacancy. The source is shown below the result.": "Порівняйте вибране резюме з цією вакансією. Джерело вказано під результатом.",
    "Comparison source": "Джерело порівняння",
    "Resume Builder draft": "Чернетка Resume Builder",
    "Uploaded file": "Завантажений файл",
    "No resume source is selected for comparison.": "Джерело резюме для порівняння не вибрано.",
    "Keywords to add if true": "Ключові слова для додавання, якщо це правда",
    "Open the builder to add only the keywords you can confirm from real experience.": "Відкрийте конструктор, щоб додати лише ключові слова, підтверджені вашим реальним досвідом.",
    "Verify and add in Resume Builder": "Перевірити та додати в Resume Builder",
  },
};

type LanguageContextValue = {
  language: AppLanguage;
  setLanguage: (language: AppLanguage) => void;
  t: (key: string) => string;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  // Server-rendered route text is English. Start with the same value so DOM
  // translation cannot race React hydration; restore the saved language after it.
  const [language, setLanguageState] = useState<AppLanguage>("en");

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    const timeoutId = window.setTimeout(() => {
      if (saved === "en" || saved === "uk") setLanguageState(saved);
    }, 0);
    return () => window.clearTimeout(timeoutId);
  }, []);

  const previousLanguage = useRef<AppLanguage>("en");

  useEffect(() => {
    document.documentElement.lang = language;
    window.localStorage.setItem(STORAGE_KEY, language);

    const needsTranslationPass = language === "uk" || previousLanguage.current === "uk";
    previousLanguage.current = language;
    if (!needsTranslationPass) return;

    let cancelled = false;
    let observer: MutationObserver | null = null;
    let frame = 0;

    void loadUkTranslations().then((bundle) => {
      if (cancelled) return;

      const dictionary =
        language === "uk" ? bundle.allPageTranslations : bundle.reversePageTranslations;
      const prefixKeys = language === "uk" ? bundle.ukPrefixKeys : bundle.enPrefixKeys;
      translateSubtree(document.body, dictionary, prefixKeys);

      if (language !== "uk") return;

      const roots = new Set<Node>();
      observer = new MutationObserver((mutations) => {
        mutations.forEach((mutation) => {
          if (mutation.type === "characterData") roots.add(mutation.target);
          mutation.addedNodes.forEach((node) => roots.add(node));
        });
        if (frame) return;
        frame = window.requestAnimationFrame(() => {
          frame = 0;
          observer?.disconnect();
          for (const root of deduplicateRoots(roots)) {
            translateSubtree(root, bundle.allPageTranslations, bundle.ukPrefixKeys);
          }
          roots.clear();
          observer?.observe(document.body, {
            childList: true,
            characterData: true,
            subtree: true,
          });
        });
      });
      observer.observe(document.body, { childList: true, characterData: true, subtree: true });
    });

    return () => {
      cancelled = true;
      observer?.disconnect();
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [language]);

  const value = useMemo<LanguageContextValue>(() => ({
    language,
    setLanguage: (nextLanguage) => {
      window.localStorage.setItem(STORAGE_KEY, nextLanguage);
      setLanguageState(nextLanguage);
    },
    t: (key) => translations[language][key] ?? translations.en[key] ?? key,
  }), [language]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error("useLanguage must be used within LanguageProvider");
  return context;
}
