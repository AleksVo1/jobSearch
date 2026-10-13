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
  "Connected Sources": "Підключені джерела",
  "Job Search Workspace": "Робочий простір пошуку роботи",
  "Track vacancies from connected sources, compare them with your resume, and focus on the roles with the highest match.": "Відстежуйте вакансії з підключених джерел, порівнюйте їх із резюме та зосереджуйтеся на ролях із найкращою відповідністю.",
  "Explore Job Feed": "Переглянути вакансії",
  "Update Resume": "Оновити резюме",
  "Open Vacancies": "Відкриті вакансії",
  "All active roles collected from connected sources.": "Усі активні ролі з підключених джерел.",
  Live: "Актуальні",
  "Remote Roles": "Віддалені ролі",
  "Vacancies with the strongest match to your resume.": "Вакансії з найкращою відповідністю вашому резюме.",
  "Jobs that support remote or hybrid work.": "Вакансії з віддаленим або гібридним форматом.",
  "New Today": "Нові сьогодні",
  "Fresh vacancies added in the last 24 hours.": "Вакансії, додані за останні 24 години.",
  New: "Нова",
  "Mark as Applied": "Позначити як відгук",
  Hide: "Приховати",
  "View Details": "Переглянути деталі",
  "Open Vacancy": "Відкрити вакансію",
  "Notifications appear when the app finds a new vacancy that matches your current filters and saves it for the first time.": "Сповіщення з'являються, коли застосунок знаходить нову вакансію за вашими фільтрами та вперше зберігає її.",
  "New matching vacancy": "Нова релевантна вакансія",
  "Open vacancy": "Відкрити вакансію",
  "Mark read": "Позначити прочитаним",
  "Job Sources": "Джерела вакансій",
  "Manage connected vacancy sources and run manual updates when you want to refresh job listings.": "Керуйте підключеними джерелами вакансій і запускайте ручні оновлення, коли потрібно освіжити список.",
  "Parser Runs": "Запуски парсерів",
  "Scheduled updates are disabled. Use manual source sync below to refresh vacancies.": "Заплановані оновлення вимкнено. Використовуйте ручну синхронізацію нижче.",
  Disabled: "Вимкнено",
  "Automatic refresh is disabled. The last manual sync started about 7 hours ago.": "Автоматичне оновлення вимкнено. Останню ручну синхронізацію запущено близько 7 годин тому.",
  "Run one source at a time. Results appear after completion. Vacancies older than one month are removed after a successful sync; vacancies you applied to are kept.": "Запускайте одне джерело за раз. Результати з'являться після завершення. Вакансії старші за місяць видаляються після успішної синхронізації, а вакансії з відгуками зберігаються.",
  Active: "Активне",
  Connected: "Підключено",
  "Ukrainian tech vacancies collected from direct job pages.": "Українські технічні вакансії, зібрані з прямих сторінок.",
  "Vacancies from Djinni with direct listings and structured matching.": "Вакансії з Djinni з прямими оголошеннями та структурованою відповідністю.",
  "Needs attention": "Потребує уваги",
  "Aggregator source used to discover additional opportunities.": "Агрегатор для пошуку додаткових можливостей.",
  "Last successful update:": "Останнє успішне оновлення:",
  "Sync DOU": "Синхронізувати DOU",
  "Sync Djinni": "Синхронізувати Djinni",
  "Sync Jooble": "Синхронізувати Jooble",
  "Create an ATS-friendly resume, preview it instantly, and export the version you need for job applications.": "Створюйте ATS-сумісне резюме, одразу переглядайте результат і експортуйте потрібну версію для відгуків.",
  "DRAFT LOADED": "ЧЕРНЕТКУ ЗАВАНТАЖЕНО",
  "Save Draft": "Зберегти чернетку",
  "Run ATS Check": "Запустити ATS-перевірку",
  "Preview PDF": "Переглянути PDF",
  "Download PDF": "Завантажити PDF",
  TEMPLATE: "ШАБЛОН",
  "ATS Classic": "ATS Classic",
  "Modern Two Column": "Сучасний у дві колонки",
  "RESUME DENSITY": "ЩІЛЬНІСТЬ РЕЗЮМЕ",
  Comfortable: "Комфортна",
  Compact: "Компактна",
  Edit: "Редагувати",
  Preview: "Перегляд",
  ATS: "ATS",
  AI: "AI",
  "Keep contact fields readable. Links appear only in the PDF header.": "Зберігайте контактні поля читабельними. Посилання відображаються лише в заголовку PDF.",
  "JPG, PNG, or WebP. Max 1 MB. Recommended 1:1 ratio, 400x400 px.": "JPG, PNG або WebP. Максимум 1 МБ. Рекомендоване співвідношення 1:1, 400×400 px.",
  "UPLOAD PHOTO": "ЗАВАНТАЖИТИ ФОТО",
  "Upload photo": "Завантажити фото",
  "Write a short overview of your QA experience, tools, domains, and strongest achievements.": "Напишіть короткий опис досвіду в QA, інструментів, доменів і найсильніших досягнень.",
  "Group your skills by category, such as testing types, tools, programming languages, and methodologies.": "Групуйте навички за категоріями: типи тестування, інструменти, мови програмування та методології.",
  "Add QA questions in bulk. AI generates answers only for new questions, and all results are saved.": "Додавайте питання QA списком. AI генерує відповіді лише для нових питань, а всі результати зберігаються.",
  "Process New Questions": "Обробити нові питання",
  "Supports numbered lists, bullet lists, and one question per line.": "Підтримуються нумеровані списки, маркери та одне питання в кожному рядку.",
  Practical: "Практичне",
  Ukrainian: "Українська",
  Middle: "Middle",
  "Filter by category, level, and question or answer text.": "Фільтруйте за категорією, рівнем і текстом питання або відповіді.",
  "All categories": "Усі категорії",
  "All levels": "Усі рівні",
  "Loading questions...": "Завантаження питань...",
  "Write SELECT queries, see results immediately, and progress from simple filters to joins, aggregates, and subqueries.": "Пишіть SELECT-запити, одразу переглядайте результати та переходьте від простих фільтрів до JOIN, агрегатів і підзапитів.",
  EXERCISES: "ВПРАВИ",
  "Beginner": "Початковий",
  "Intermediate": "Середній",
  "Advanced": "Просунутий",
  "completed": "виконано",
  "Run query": "Виконати запит",
  Clear: "Очистити",
  "Generate correct answer": "Згенерувати правильну відповідь",
  "Open a topic to see what it does, when to use it, its syntax, and a working example.": "Відкрийте тему, щоб переглянути її призначення, випадки використання, синтаксис і робочий приклад.",
  "Schema and sample data. Every query runs against an isolated copy of these tables.": "Схема та приклади даних. Кожен запит виконується в ізольованій копії цих таблиць.",
  "Inspect the most recent cron executions, imported counts, and source-level errors without leaving the app.": "Переглядайте останні cron-запуски, кількість імпортованих записів і помилки джерел, не виходячи із застосунку.",
  "Showing the latest 3 parser executions.": "Показано останні 3 запуски парсерів.",
  "Started about 7 hours ago": "Запущено близько 7 годин тому",
  "Duration:": "Тривалість:",
  FETCHED: "ОТРИМАНО",
  ACCEPTED: "ПРИЙНЯТО",
  CREATED: "СТВОРЕНО",
  UPDATED: "ОНОВЛЕНО",
  DUPLICATES: "ДУБЛІКАТИ",
  ERRORS: "ПОМИЛКИ",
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
  "A quick snapshot of your job search progress and the most relevant opportunities.": "Швидкий огляд прогресу пошуку та найрелевантніших можливостей.",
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

const additionalPageTranslations: Record<string, string> = {
  "Total number of open positions aggregated from your selected sources.": "Загальна кількість відкритих позицій з вибраних джерел.",
  "Vacancies with the strongest match to your resume based on the current relevance and match logic in the app.": "Вакансії з найкращою відповідністю резюме за поточною логікою релевантності застосунку.",
  "Positions offering fully remote or hybrid work environments.": "Позиції з повністю віддаленим або гібридним форматом роботи.",
  "Fresh listings parsed within the last 24 hours.": "Нові оголошення, спарсені за останні 24 години.",
  Automation: "Автоматизація",
  Trainee: "Стажер",
  Office: "Офіс",
  Remote: "Віддалено",
  mixed: "змішаний",
  trainee: "стажер",
  unknown: "невідомо",
  "Page 1": "Сторінка 1",
  "Apply on Original Site": "Відгукнутися на сайті",
  "Not a fit": "Не підходить",
  "Back to Job Feed": "Назад до вакансій",
  Unhide: "Повернути",
  "No technologies extracted yet.": "Технології ще не знайдено.",
  "Upload and activate a resume to see the resume match score.": "Завантажте й активуйте резюме, щоб побачити оцінку відповідності.",
  "Generate an AI-based fit check using the active PDF resume and this vacancy.": "Згенеруйте AI-перевірку відповідності за активним PDF-резюме та цією вакансією.",
  "Run the comparison to see match percentage, strong matches, and possible gaps.": "Запустіть порівняння, щоб побачити відсоток відповідності, сильні збіги та можливі прогалини.",
  Compare: "Порівняти",
  "Analyze Match": "Проаналізувати відповідність",
  "Create a short English cover letter using the active resume and this vacancy.": "Створіть короткий англомовний супровідний лист на основі активного резюме та цієї вакансії.",
  Generate: "Згенерувати",
  Copy: "Копіювати",
  "Generate a short draft to get a subject line, focus points, and a ready-to-copy cover letter.": "Згенеруйте коротку чернетку з темою, ключовими тезами та готовим до копіювання супровідним листом.",
  "A new matching vacancy was found at GoIT.": "У GoIT знайдено нову релевантну вакансію.",
  "about 8 hours ago": "близько 8 годин тому",
  "Applications Sent": "Відправлені відгуки",
  "Replies Received": "Отримані відповіді",
  Screenings: "Скринінги",
  "No response yet": "Відповіді ще немає",
  "Recruiter replied": "Рекрутер відповів",
  "Interview scheduled": "Співбесіду заплановано",
  "Test task": "Тестове завдання",
  Offer: "Пропозиція",
  Rejected: "Відхилено",
  Withdrawn: "Відкликано",
  "Edit Application": "Редагувати відгук",
  "Add an application with a date first, then update status, response date, or notes later.": "Спочатку додайте відгук із датою, а потім оновлюйте статус, дату відповіді або нотатки.",
  "Optional notes, recruiter updates, next steps, follow-up reminders...": "Необов'язкові нотатки, оновлення від рекрутера, наступні кроки, нагадування...",
  "Remove Application": "Видалити відгук",
  Cancel: "Скасувати",
  "Save Changes": "Зберегти зміни",
  Applied: "Є відгук",
  Excellent: "Відмінно",
  "Run Check Again": "Запустити перевірку ще раз",
  "Generate Improvements": "Згенерувати покращення",
  "File readability, extraction quality, and reading order.": "Читабельність файлу, якість вилучення та порядок читання.",
  "Candidate identity and recruiter contact details.": "Дані кандидата та контакти для рекрутера.",
  "Standard sections, headings, dates, and chronology.": "Стандартні розділи, заголовки, дати та хронологія.",
  "Length, clarity, writing style, and experience detail.": "Довжина, зрозумілість, стиль написання та деталізація досвіду.",
  "Action verbs, evidence, and measurable achievements.": "Дієслова дії, докази та вимірювані досягнення.",
  "Role focus and relevant keywords used in context.": "Фокус ролі та релевантні ключові слова в контексті.",
  "Detailed ATS checks": "Детальні ATS-перевірки",
  passed: "пройдено",
  "Upload a text-based PDF, review the extracted fields, and apply them to this draft.": "Завантажте текстовий PDF, перевірте вилучені поля та застосуйте їх до цієї чернетки.",
  "Choose a PDF file": "Вибрати PDF-файл",
  "PDF only · text-based resumes work best": "Лише PDF · текстові резюме працюють найкраще",
  "Upload PDF": "Завантажити PDF",
  "Personal Information": "Особиста інформація",
  "Photo in PDF": "Фото в PDF",
  "Choose file": "Вибрати файл",
  "No file chosen": "Файл не вибрано",
  "Add experience": "Додати досвід",
  Remove: "Видалити",
  "A quick snapshot of your job search progress and the most relevant opportunities.": "Швидкий огляд прогресу пошуку та найрелевантніших можливостей.",
  "Vacancies with the strongest match to your resume.": "Вакансії з найкращою відповідністю вашому резюме.",
};

const allPageTranslations = { ...pageTranslations, ...additionalPageTranslations };
const reversePageTranslations = Object.fromEntries(Object.entries(allPageTranslations).map(([english, ukrainian]) => [ukrainian, english]));

function translateStaticUi(language: AppLanguage) {
  const dictionary = language === "uk" ? allPageTranslations : reversePageTranslations;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  let current: Node | null;
  while ((current = walker.nextNode())) {
    const parent = current.parentElement;
    if (parent && !["SCRIPT", "STYLE", "PRE", "TEXTAREA", "SELECT"].includes(parent.tagName)) nodes.push(current as Text);
  }
  nodes.forEach((node) => {
    const value = node.nodeValue ?? "";
    const trimmed = value.trim();
    const translated = dictionary[trimmed];
    if (translated) node.nodeValue = value.replace(trimmed, translated);
  });

  document.querySelectorAll<HTMLElement>("[placeholder], [title], [aria-label], option").forEach((element) => {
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
      observer.observe(document.body, { childList: true, characterData: true, subtree: true });
    });
    observer.observe(document.body, { childList: true, characterData: true, subtree: true });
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
