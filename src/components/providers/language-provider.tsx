"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type AppLanguage = "en" | "uk";

const STORAGE_KEY = "job-search-language";

const pageTranslations: Record<string, string> = {
  "Relevant Vacancies": "Релевантні вакансії",
  "Browse roles from connected sources, filter by level, work format, and source, then track submitted applications manually.": "Переглядайте вакансії з підключених джерел, фільтруйте їх за рівнем, форматом і джерелом та вручну відстежуйте відгуки.",
  Filters: "Фільтри",
  "Not specified": "Не вказано",
  "Salary not specified": "Зарплату не вказано",
  "Manual + Automation": "Мануальне + автоматизація",
  "No description provided.": "Опис не надано.",
  "Open Job Feed": "Відкрити стрічку вакансій",
  "Add Application": "Додати відгук",
  "Vacancy URL": "URL вакансії",
  "Optional.": "Необов'язково.",
  "Optional. Default: No response yet.": "Необов'язково. За замовчуванням: відповіді ще немає.",
  "Upload active resume": "Завантажити активне резюме",
  "No strong points identified yet.": "Сильні сторони поки не визначені.",
  "No critical issues found.": "Критичних проблем не знайдено.",
  "No QA keywords detected yet.": "Ключових слів QA поки не знайдено.",
  "No suggested text.": "Немає запропонованого тексту.",
  "Changes compared with original": "Зміни порівняно з оригіналом",
  "Builder checks": "Перевірки конструктора",
  "Show photo in PDF": "Показувати фото в PDF",
  "Current photo": "Поточне фото",
  "Current role": "Поточна роль",
  "Structured data ready": "Структуровані дані готові",
  "Best Matches": "Найкращі збіги",
  "Strong fit": "Сильна відповідність",
  Applications: "Відгуки",
  Tracked: "Відстежується",
  "Check Sources Settings": "Перевірити налаштування джерел",
  Previous: "Попередня",
  Next: "Наступна",
  Sources: "Джерела",
  "Connected boards contributing roles right now.": "Підключені майданчики, які зараз додають вакансії.",
  "Role Type": "Тип ролі",
  "Role types available in the current feed.": "Типи ролей у поточній стрічці.",
  "Work Format": "Формат роботи",
  "Remote, hybrid, and office availability.": "Віддалений, гібридний або офісний формат.",
  "Track newly discovered vacancies": "Відстежуйте нові знайдені вакансії",
  Unread: "Непрочитані",
  "Total visible": "Всього видимих",
  "No notifications yet": "Сповіщень поки немає",
  "Run a source sync and new matching vacancies will appear here.": "Запустіть синхронізацію джерел — нові релевантні вакансії з'являться тут.",
  "Load more": "Завантажити ще",
  "Hidden Jobs": "Приховані вакансії",
  "Hidden vacancies are removed from the main feed until you restore them here.": "Приховані вакансії прибрано з основної стрічки, доки ви не відновите їх тут.",
  "Total hidden": "Всього прихованих",
  "No hidden vacancies": "Немає прихованих вакансій",
  "Hidden vacancies from the live feed will appear here for recovery.": "Приховані вакансії з актуальної стрічки з'являться тут для відновлення.",
  "Connected boards": "Підключені майданчики",
  "Match engine": "Система відповідності",
  "Resume-first ranking": "Рейтинг на основі резюме",
  "Daily focus": "Фокус дня",
  "Fresh roles": "Нові ролі",
  Overview: "Огляд",
  "Your search at a glance": "Ваш пошук одним поглядом",
  "Track open roles across all connected sources.": "Відстежуйте відкриті ролі з усіх підключених джерел.",
  "Review your strongest matches first.": "Спочатку переглядайте найкращі збіги.",
  "Prioritize remote-friendly opportunities.": "Пріоритезуйте можливості з віддаленою роботою.",
  "Spot the freshest jobs added today.": "Переглядайте найновіші вакансії, додані сьогодні.",
  "Recent sync executions and source failures": "Останні синхронізації та помилки джерел",
  "Visible runs": "Видимі запуски",
  "Recent errors": "Останні помилки",
  "Run history": "Історія запусків",
  "Latest errors": "Останні помилки",
  "Connector health and feed coverage": "Стан конекторів і покриття стрічки",
  "Active Sources": "Активні джерела",
  "Total Sources": "Всього джерел",
  "Generate cover letter": "Згенерувати супровідний лист",
  Subject: "Тема",
  "Focus points": "Ключові тези",
  Summary: "Короткий опис",
  Letter: "Лист",
  "Compare with active resume": "Порівняти з активним резюме",
  Match: "Відповідність",
  Recommendation: "Рекомендація",
  "Strong matches": "Сильні збіги",
  "No strong matches found yet.": "Сильних збігів поки не знайдено.",
  "Possible gaps": "Можливі прогалини",
  "No major gaps identified.": "Суттєвих прогалин не виявлено.",
  "Useful resume skills": "Корисні навички з резюме",
  "Tailored summary": "Адаптований опис",
  "Keywords to add if true": "Ключові слова для додавання, якщо це правда",
  "Skills to highlight": "Навички для підкреслення",
  "Experience to emphasize": "Досвід для підкреслення",
  Search: "Пошук",
  "No active filters": "Немає активних фільтрів",
  Apply: "Застосувати",
  Description: "Опис",
  Technologies: "Технології",
  Metadata: "Метадані",
  Relevant: "Релевантність",
  Employment: "Зайнятість",
  Salary: "Зарплата",
  "Applications Sent Over Time": "Відправлені відгуки за період",
  "Application Outcomes": "Результати відгуків",
  "Hiring Funnel": "Воронка найму",
  "Applications Table": "Таблиця відгуків",
  "Edit or remove applications manually at any time.": "Редагуйте або видаляйте відгуки вручну в будь-який момент.",
  "Job Title": "Назва посади",
  Company: "Компанія",
  Source: "Джерело",
  "Resume Match": "Відповідність резюме",
  "Application Date": "Дата відгуку",
  "Response Status": "Статус відповіді",
  "Response Date": "Дата відповіді",
  Notes: "Нотатки",
  Actions: "Дії",
  "Clear Filters": "Очистити фільтри",
  Sent: "Відправлено",
  Replies: "Відповіді",
  Rate: "Відсоток",
  Interviews: "Співбесіди",
  Offers: "Пропозиції",
  Average: "Середнє",
  "QA Knowledge Base": "База знань QA",
  "AI for New Questions Only": "AI лише для нових питань",
  All: "Всі",
  Answered: "Відповіді є",
  Pending: "Очікують",
  Failed: "Помилка",
  "Add Questions": "Додати питання",
  "Questions": "Питання",
  Category: "Категорія",
  Level: "Рівень",
  Status: "Статус",
  "Short Answer": "Коротка відповідь",
  "Detailed Explanation": "Детальне пояснення",
  "Practical Example": "Практичний приклад",
  "Common Mistakes": "Типові помилки",
  "Interview Answer": "Відповідь на співбесіді",
  "Import PDF Resume": "Імпорт PDF-резюме",
  "Professional Summary": "Професійний опис",
  Skills: "Навички",
  "Work Experience": "Досвід роботи",
  Education: "Освіта",
  Languages: "Мови",
  Certifications: "Сертифікати",
  Projects: "Проєкти",
  "Live PDF Preview": "Попередній перегляд PDF",
  "PDF length warning": "Попередження про довжину PDF",
  "ATS notice": "Повідомлення ATS",
  "AI Suggestions": "AI-пропозиції",
  "Added or changed text": "Доданий або змінений текст",
  "Improved Summary": "Покращений опис",
  "Skill Suggestions": "Пропозиції навичок",
  "Experience Suggestions": "Пропозиції щодо досвіду",
  "Action Plan": "План дій",
  "ATS Check": "ATS-перевірка",
  "Good Points": "Сильні сторони",
  "Detected Skills": "Виявлені навички",
  "Issues and fixes": "Проблеми та виправлення",
  "ATS Resume Check": "ATS-перевірка резюме",
  "ATS Score": "ATS-оцінка",
  "Check Summary": "Підсумок перевірки",
  "What Works Well": "Що працює добре",
  "What Needs Improvement": "Що потребує покращення",
  "AI-generated improvements": "Покращення, згенеровані AI",
  "Compare with a Vacancy": "Порівняти з вакансією",
  "SQL Trainer": "Тренажер SQL",
  "Safe Practice Database": "Безпечна навчальна база даних",
  "Practice SQL with realistic tables": "Практикуйте SQL на реалістичних таблицях",
  Completed: "Виконано",
  Progress: "Прогрес",
  "From beginner to advanced": "Від початкового до просунутого рівня",
  "Correct query": "Правильний запит",
  "How it works": "Як це працює",
  "SQL error:": "Помилка SQL:",
  "SQL Knowledge Base": "База знань SQL",
  Syntax: "Синтаксис",
  Examples: "Приклади",
  "Training Database": "Навчальна база даних",
  "Result": "Результат",
  "Vacancy Sources & Sync": "Джерела вакансій і синхронізація",
  "Automatic vacancy updates": "Автоматичне оновлення вакансій",
  "Manual source sync": "Ручна синхронізація джерел",
  Settings: "Налаштування",
};

const reversePageTranslations = Object.fromEntries(Object.entries(pageTranslations).map(([english, ukrainian]) => [ukrainian, english]));

function translateStaticUi(language: AppLanguage) {
  const dictionary = language === "uk" ? pageTranslations : reversePageTranslations;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  let current: Node | null;
  while ((current = walker.nextNode())) {
    const parent = current.parentElement;
    if (parent && !["SCRIPT", "STYLE", "PRE", "TEXTAREA", "SELECT", "OPTION"].includes(parent.tagName)) nodes.push(current as Text);
  }
  nodes.forEach((node) => {
    const value = node.nodeValue ?? "";
    const trimmed = value.trim();
    const translated = dictionary[trimmed];
    if (translated) node.nodeValue = value.replace(trimmed, translated);
  });
}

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

    translateStaticUi(language);
    const observer = new MutationObserver(() => {
      observer.disconnect();
      translateStaticUi(language);
      observer.observe(document.body, { childList: true, subtree: true });
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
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
