import type { Locale } from "@/components/landing-preview/routes";

export type PublishedDocSlug = "guide" | "contact" | "terms" | "privacy";
export type PublishedSubpageSlug = "about" | "faq" | PublishedDocSlug;

export interface PublishedDocStep {
  title: string;
  body: string;
}

export interface PublishedDocItem {
  title: string;
  body: string;
}

export interface PublishedDocSection {
  key: string;
  title: string;
  body?: string;
  steps?: PublishedDocStep[];
  items?: PublishedDocItem[];
  example?: string;
  privacyLink?: boolean;
}

export interface PublishedDoc {
  metaTitle: string;
  metaDescription: string;
  title: string;
  kicker: string;
  deck: string;
  updatedLabel: string;
  intro?: string;
  sections: PublishedDocSection[];
  primaryCta?: { href: string; label: string };
}

export const publishedDocs: Record<Locale, Record<PublishedDocSlug, PublishedDoc>> = {
  en: {
    guide: {
      metaTitle: "How JobSearch Works | User Guide",
      metaDescription:
        "Step-by-step guide to browsing jobs, checking ATS readability, tracking applications, preparing with HR Agent, and practicing English in JobSearch.",
      title: "How JobSearch Works",
      kicker: "User guide",
      deck: "A practical walkthrough of every workspace module—from narrowing down job listings to interview prep and live English practice.",
      updatedLabel: "Updated December 2026",
      intro:
        "JobSearch combines job discovery, resume tailoring, application tracking, career coaching, and English practice in one workspace so you can move from opening a listing to negotiating an offer without scattering notes across tabs.",
      primaryCta: { href: "/dashboard", label: "Open workspace" },
      sections: [
        {
          key: "workflow",
          title: "Five-step job search workflow",
          steps: [
            {
              title: "Curate a focused shortlist in Vacancies",
              body: "Filter openings by source, seniority, and work format. Save roles worth revisiting, hide irrelevant listings, and always verify current availability on the employer’s original posting.",
            },
            {
              title: "Audit or build an ATS-readable resume",
              body: "Upload an existing PDF in Resume Review for ATS readability checks, or assemble a structured version in Resume Builder and export a clean PDF.",
            },
            {
              title: "Tailor materials and prepare with HR Agent",
              body: "Compare your active resume against a specific role, rewrite process bullets into measurable outcomes, generate tailored cover letters, run a STAR mock interview, and compare job offers.",
            },
            {
              title: "Track every stage in Applications",
              body: "Log your application status (Saved, Applied, Screening, Interview, Offer, or Rejected), add interview notes, and track follow-up timing so no thread slips through the cracks.",
            },
            {
              title: "Sharpen workplace English daily",
              body: "Use the 15-minute routine in English Learning: spaced-repetition vocabulary, grammar labs, real-time Live Speaking AI Coach with instant corrections, and your Mistake Bank.",
            },
          ],
        },
        {
          key: "modules",
          title: "What each section does",
          items: [
            {
              title: "Job Feed & Saved Listings",
              body: "Aggregates connected job sources with quick filters, search, saved bookmarks, and hidden-listing controls.",
            },
            {
              title: "Resume Review & Resume Builder",
              body: "Checks PDF structure and ATS readability, imports existing PDF resumes into editable sections, and exports clean PDFs.",
            },
            {
              title: "HR Agent Copilot",
              body: "Universal IT career assistant covering Skills Gap Analysis, Resume-to-Vacancy matching, Bullet Point Rewriter, LinkedIn audit, networking scripts, Interview Prep Sheet, AI Mock Interview, and Offer Comparison.",
            },
            {
              title: "Application Tracker",
              body: "Personal CRM for tracking stages, conversion funnel diagnostics, company notes, and follow-up deadlines—including applications submitted outside JobSearch.",
            },
            {
              title: "English Learning & Live Speaking",
              body: "Includes 2,000+ spaced-repetition words, A2–C1 grammar topics, Speaking Studio (voice or text), real-time Live Speaking AI dialogue with instant corrections, shadowing playback, and a closed-loop Mistake Bank.",
            },
          ],
        },
        {
          key: "guest-account",
          title: "Guest mode vs. signed-in account",
          body: "You can explore core tools immediately in guest mode using a browser session identifier. Signing in lets you keep your resumes, applications, HR Copilot cases, and learning progress tied to your account across devices, and you can choose whether to transfer guest records after signing in.",
        },
        {
          key: "best-practices",
          title: "Practical tips for better results",
          items: [
            {
              title: "Verify every AI suggestion against real facts",
              body: "Treat ATS scores, resume rewrites, and cover letter drafts as structured assistance—never send unverified claims, metrics, or dates to an employer.",
            },
            {
              title: "Apply directly through the employer’s channel",
              body: "JobSearch helps you prepare and organize, but it never submits applications or emails to employers automatically.",
            },
            {
              title: "Keep daily sessions short and consistent",
              body: "Reviewing 5–10 targeted roles, updating your application tracker, and spending 15 minutes in English Learning beats occasional all-day marathons.",
            },
          ],
        },
      ],
    },
    contact: {
      metaTitle: "Contact Us | JobSearch",
      metaDescription:
        "How to reach JobSearch with product questions, bug reports, feature suggestions, or personal data requests.",
      title: "Contact Us",
      kicker: "Support & feedback",
      deck: "Prepare a clear product question, bug report, feature idea, or personal data request and send it through our available channels.",
      updatedLabel: "Updated December 2026",
      sections: [
        {
          key: "topics",
          title: "What you can reach out about",
          items: [
            {
              title: "Product question",
              body: "Tell us which tool you are using—such as Resume Builder, HR Agent, Applications, or English Learning—and what you are trying to accomplish.",
            },
            {
              title: "Technical issue or bug report",
              body: "Describe what failed or behaved unexpectedly so we can reproduce and fix the problem quickly.",
            },
            {
              title: "Feature suggestion or new job source",
              body: "Share the workflow you want to simplify. When suggesting a job board, include its name and a link to public API or RSS documentation if available.",
            },
            {
              title: "Personal data request",
              body: "Ask about data stored for your workspace, request corrections, or ask for deletion of specific records.",
            },
          ],
        },
        {
          key: "bug-report",
          title: "What to include in a bug report",
          body: "Include the page path (without tokens or personal query parameters), the last two or three steps you took, what you expected versus what happened, and your browser and device. Mention whether the issue happens every time. If you attach a screenshot, hide names, email addresses, contact details, and resume text.",
          example:
            "Page: /applications. I opened an application, changed the status from Applied to Interview, clicked Save, and refreshed. I expected Interview to stay saved, but Applied returned. Reproducible in Chrome on Android.",
        },
        {
          key: "data",
          title: "Questions about personal data",
          body: "If you want to know what personal data is processed for your account, correct inaccurate details, or request deletion, indicate the request type and the workspace section involved. Review our Privacy Policy for full details on storage and AI providers.",
          privacyLink: true,
        },
        {
          key: "redaction",
          title: "What not to include",
          body: "Never send passwords, one-time sign-in codes, API keys, identity documents, full private resumes, or public links to private files. A short description without sensitive personal data is enough to start.",
        },
      ],
    },
    terms: {
      metaTitle: "Terms of Use | JobSearch",
      metaDescription:
        "Terms of Use governing access to JobSearch, third-party job listings, AI-assisted preparation tools, and user responsibilities.",
      title: "Terms of Use",
      kicker: "Service terms",
      deck: "Clear rules covering access to the JobSearch workspace, third-party job listings, AI-assisted tools, and the decisions that remain yours.",
      updatedLabel: "Effective December 2026",
      intro:
        "By accessing or using JobSearch (job-searches.vercel.app), you agree to these Terms of Use. JobSearch is a personal job-search and interview-preparation workspace; it is not a recruitment agency, employer, or legal advisor.",
      sections: [
        {
          key: "workspace",
          title: "Scope of the workspace",
          body: "JobSearch provides tools to browse aggregated job listings, check resume readability, build and export PDF resumes, track applications, practice career and interview preparation in HR Agent, and improve workplace English. Individual tools may evolve, be updated, or require signing in depending on configuration and provider availability.",
        },
        {
          key: "accounts",
          title: "Accounts and guest access",
          body: "When creating an account, use an email address you control and keep your password and sign-in links private. Sign out on shared devices. In guest mode, browser storage links your device to server-side workspace data; before claiming guest records into an account, verify the destination account shown on screen.",
        },
        {
          key: "listings",
          title: "Third-party job listings and applications",
          body: "Job listings shown in the feed come from external job boards and sources. Employers may change requirements, location eligibility, compensation, or close a role before the feed refreshes. Always verify terms on the original posting. Creating a cover letter draft or marking a role as Applied in JobSearch does not submit an application to any employer.",
        },
        {
          key: "materials",
          title: "Your resumes and uploaded content",
          body: "You retain ownership of the resumes, notes, and practice answers you provide. Only upload materials you have the legal right to use. Do not upload other people’s personal contact details without a valid basis, passwords, government IDs, or confidential third-party information. Keep local backup copies of important documents.",
        },
        {
          key: "ai-tools",
          title: "AI suggestions, ATS checks, and learning feedback",
          body: "ATS readability checks, job-match scores, bullet rewrites, cover letter drafts, HR Agent recommendations, and English coaching feedback are automated estimates meant to help you prepare. They do not represent any specific employer’s screening system, may contain inaccuracies, and never guarantee interviews or job offers. Always review and verify facts, dates, and skills before using generated text.",
        },
        {
          key: "conduct",
          title: "Acceptable use and service availability",
          body: "Do not impersonate others, attempt to access another user’s workspace, bypass rate limits or security controls, scrape protected routes, or use the service for spam. JobSearch is provided on an “as is” and “as available” basis without warranties of uninterrupted availability. We may update these Terms as the product grows; the effective date at the top reflects the latest revision.",
        },
      ],
    },
    privacy: {
      metaTitle: "Privacy Policy | JobSearch",
      metaDescription:
        "How JobSearch handles account data, uploaded resumes, browser storage, and AI providers including OpenAI, Google Gemini, and Cloudflare Workers AI.",
      title: "Privacy Policy",
      kicker: "Data & privacy",
      deck: "A transparent explanation of what data JobSearch stores, how uploaded files work, and which AI and infrastructure providers process requests when you use specific features.",
      updatedLabel: "Effective December 2026",
      intro:
        "This Privacy Policy explains what information JobSearch (job-searches.vercel.app) collects and processes when you browse public pages or use workspace features, and how you can manage or request deletion of your data.",
      sections: [
        {
          key: "files",
          title: "Uploaded resumes, photos, and exported PDFs",
          body: "When a resume file, profile photo, or exported PDF is stored in public Vercel Blob storage, anyone holding the direct URL can open it without signing in to JobSearch. Avoid placing sensitive personal identifiers (such as home street addresses or government IDs) inside uploaded files, and share links only with intended recipients. Replacing your active resume does not automatically delete earlier uploaded files.",
        },
        {
          key: "accounts",
          title: "Authentication and guest sessions",
          body: "Supabase Auth handles email/password authentication and session tokens. When signed in, your email address, user ID, and session cookies identify your workspace. In guest mode, a random HTTP-only guest identifier stored in your browser associates your session with server-side workspace records. Claiming guest data into a signed-in account requires explicit confirmation.",
        },
        {
          key: "workspace-data",
          title: "What your workspace stores",
          body: "Depending on the features you choose to use, JobSearch stores resume text and versions, file URLs, ATS and vacancy-match analyses, saved or hidden job IDs, application tracker entries and notes, HR Agent career profiles and mock interview sessions, English grammar progress, speaking review history, and your Mistake Bank. Server logs and rate limiters also process IP addresses and request timestamps to protect the service from abuse.",
        },
        {
          key: "ai-providers",
          title: "AI and external service providers",
          body: "AI features only send data when you trigger them. For resume-to-vacancy matching, cover letters, HR Agent Copilot analyses, English Coach, Speaking Studio evaluation, and Live Speaking AI Coach, JobSearch may send the relevant text (redacting common PII patterns where applicable) or submitted voice recordings to OpenAI, with automatic fallback to Google Gemini when configured. In the optional Cloudflare Voice Chat pilot, after you check consent and tap Send, Cloudflare Workers AI processes the recording, transcript, and up to two prior turns without saving the conversation to your profile; daily limits use rotating daily-hashed counters reset each UTC day. Browser voice playback (TTS) and live browser dictation (Web Speech API) run through your browser’s speech engine.",
        },
        {
          key: "cookies",
          title: "Cookies and browser storage",
          body: "Essential cookies maintain sign-in sessions and guest workspace access (up to 365 days for guest sessions and up to 7 days for UI layout preferences). Local browser storage saves your chosen language, theme preference, spaced-repetition word schedule, and daily English routine checklist. Clearing browser cookies or storage resets local preferences and may disconnect guest access without automatically deleting server-side records.",
        },
        {
          key: "external-links",
          title: "External employer websites",
          body: "Opening an original job listing or external application form takes you to a third-party website governed by that site’s own privacy policy and terms. Always check the destination URL and recipient before sharing personal documents.",
        },
        {
          key: "rights",
          title: "Your privacy rights and data requests",
          body: "You can edit or clear workspace items directly inside the app, and you may request access to, correction of, or deletion of personal data associated with your account through the Contact Us page. Describe the relevant section or record without sending passwords, one-time codes, or raw private resume links. Where applicable under local law (including GDPR or Ukrainian data protection law), you also have the right to lodge a complaint with a supervisory data protection authority.",
        },
      ],
    },
  },
  uk: {
    guide: {
      metaTitle: "Як працює JobSearch | Гід по сервісу",
      metaDescription:
        "Покроковий гід по JobSearch: пошук вакансій, перевірка ATS і конструктор резюме, трекер відгуків, HR Agent Copilot та вивчення англійської з Live Speaking.",
      title: "Як працює JobSearch",
      kicker: "Гід по сервісу",
      deck: "Практичний путівник по всіх розділах робочого простору — від фільтрації вакансій і перевірки резюме до підготовки з HR Agent і живого спікінгу.",
      updatedLabel: "Оновлено у грудні 2026",
      intro:
        "JobSearch поєднує стрічку вакансій, роботу з резюме, облік відгуків, кар’єрного HR-помічника та практику робочої англійської в одному просторі — щоб шлях від першої вакансії до офера не губився між десятками вкладок.",
      primaryCta: { href: "/dashboard", label: "Відкрити робочий простір" },
      sections: [
        {
          key: "workflow",
          title: "П’ять кроків системного пошуку роботи",
          steps: [
            {
              title: "Зберіть фокусний список у «Вакансіях»",
              body: "Відфільтруйте оголошення за джерелом, рівнем досвіду та форматом роботи. Зберігайте цікаві ролі, приховуйте нерелевантні й завжди перевіряйте актуальність на сайті роботодавця.",
            },
            {
              title: "Перевірте або зберіть ATS-дружнє резюме",
              body: "Завантажте готовий PDF у розділі перевірки резюме для оцінки читабельності ATS або створіть структуроване резюме в конструкторі та експортуйте чистий PDF.",
            },
            {
              title: "Адаптуйте відгук і підготуйтеся в HR Agent",
              body: "Порівняйте активне резюме з конкретною вакансією, перепишіть обов’язки в досягнення за формулою STAR/XYZ, згенеруйте супровідний лист, пройдіть тренувальну співбесіду й порівняйте офери.",
            },
            {
              title: "Фіксуйте кожен етап у «Відгуках»",
              body: "Оновлюйте статуси (Збережено → Відгук → Скрінінг → Інтерв’ю → Офер / Відмова), додавайте нотатки по компанії та стежте за дедлайнами follow-up.",
            },
            {
              title: "Тренуйте робочу англійську по 15 хвилин щодня",
              body: "Використовуйте щоденний план у розділі «Англійська»: слова за інтервальним повторенням, граматику A2–C1, живий голосовий діалог з AI-коучем та Банк помилок.",
            },
          ],
        },
        {
          key: "modules",
          title: "За що відповідає кожен розділ",
          items: [
            {
              title: "Стрічка вакансій і «Збережені»",
              body: "Збирає пропозиції з підключених джерел із фільтрами, пошуком, збереженням і приховуванням нерелевантних карток.",
            },
            {
              title: "Перевірка резюме та Конструктор",
              body: "Аналізує структуру PDF на читабельність для ATS, імпортує наявне резюме в редаговані секції та формує акуратний PDF.",
            },
            {
              title: "HR Agent Copilot",
              body: "Універсальний IT кар’єрний помічник: Skills Gap Analysis, матчинг резюме з вакансією, підсилювач досягнень, аудит LinkedIn, скрипти нетворкінгу, картка підготовки до інтерв’ю, AI Mock Interview і калькулятор оферів.",
            },
            {
              title: "Трекер відгуків",
              body: "Особиста CRM пошуку роботи зі статусами, діагностикою воронки конверсії, нотатками по компаніях і нагадуваннями про follow-up.",
            },
            {
              title: "Англійська та Live Speaking",
              body: "Каталог на 2 000+ слів (SRS), граматика A2–C1, Speaking Studio (голос або текст), живий голосовий діалог Live Speaking із миттєвим виправленням помилок, shadowing 0.8×/1.0× та замкнений Банк помилок.",
            },
          ],
        },
        {
          key: "guest-account",
          title: "Гостьовий режим і власний акаунт",
          body: "Основні інструменти можна спробувати одразу в гостьовому режимі без реєстрації. Вхід в акаунт закріплює резюме, відгуки, кейси HR Agent і прогрес навчання за вашим профілем між пристроями, а гостьові записи можна за бажанням перенести після входу.",
        },
        {
          key: "best-practices",
          title: "Поради для найкращого результату",
          items: [
            {
              title: "Перевіряйте факти у згенерованих текстах",
              body: "Оцінки ATS, переписані буліти та чернетки листів — це підказки для підготовки. Завжди звіряйте дати, цифри й технології перед надсиланням роботодавцю.",
            },
            {
              title: "Подавайте відгук безпосередньо за інструкцією вакансії",
              body: "JobSearch допомагає підготуватися й вести облік, але ніколи не надсилає листи чи заявки роботодавцям автоматично.",
            },
            {
              title: "Регулярність важливіша за марафони",
              body: "5–10 релевантних вакансій, оновлення трекера та 15 хвилин практики англійської щодня дають значно кращу конверсію, ніж епізодичні довгі сесії.",
            },
          ],
        },
      ],
    },
    contact: {
      metaTitle: "Зв’язатися з нами | JobSearch",
      metaDescription:
        "Як звернутися до JobSearch із питанням про сервіс, повідомленням про помилку, пропозицією або запитом щодо персональних даних.",
      title: "Зв’язатися з нами",
      kicker: "Підтримка та зворотний зв’язок",
      deck: "Підготуйте структуроване запитання про сервіс, опис технічної помилки, ідею нової функції або запит щодо персональних даних.",
      updatedLabel: "Оновлено у грудні 2026",
      sections: [
        {
          key: "topics",
          title: "З чим можна звернутися",
          items: [
            {
              title: "Питання про сервіс",
              body: "Уточніть, у якому розділі потрібна допомога — наприклад, Конструктор резюме, HR Agent, Відгуки чи Англійська — і яку задачу ви вирішуєте.",
            },
            {
              title: "Технічна проблема або баг",
              body: "Опишіть дію, яка не спрацювала або дала неочікуваний результат, щоб ми могли швидко відтворити й виправити помилку.",
            },
            {
              title: "Ідея або нове джерело вакансій",
              body: "Розкажіть, який крок пошуку роботи варто спростити. Якщо пропонуєте новий джоб-борд, додайте назву й посилання на відкриту документацію, якщо вона є.",
            },
            {
              title: "Запит щодо персональних даних",
              body: "Дізнайтеся, які дані зберігаються у вашому робочому просторі, або подайте запит на виправлення чи видалення конкретних записів.",
            },
          ],
        },
        {
          key: "bug-report",
          title: "Що додати до повідомлення про помилку",
          body: "Вкажіть адресу сторінки без токенів і персональних параметрів, останні 2–3 дії, очікуваний і фактичний результат, браузер і пристрій. Напишіть, чи повторюється проблема щоразу. Якщо додаєте знімок екрана, приховайте імена, пошту, контакти й текст резюме.",
          example:
            "Сторінка: /applications. Відкрив відгук, змінив статус із «Відгукнувся» на «Інтерв’ю», натиснув «Зберегти» й оновив сторінку. Очікував побачити «Інтерв’ю», але повернувся попередній статус. Повторюється в Chrome на Android.",
        },
        {
          key: "data",
          title: "Питання про персональні дані",
          body: "Якщо хочете дізнатися, які дані обробляються для вашого акаунта, виправити неточності або запитати видалення, вкажіть тип запиту й назву відповідного розділу. Детальніше про зберігання та AI-провайдерів читайте в Політиці конфіденційності.",
          privacyLink: true,
        },
        {
          key: "redaction",
          title: "Чого не варто надсилати",
          body: "Ніколи не додавайте паролі, одноразові коди входу, ключі API, документи, що посвідчують особу, повне приватне резюме чи відкриті посилання на приватні файли. Для старту достатньо короткого опису без чутливих даних.",
        },
      ],
    },
    terms: {
      metaTitle: "Умови користування | JobSearch",
      metaDescription:
        "Умови користування JobSearch: доступ до робочого простору, сторонні вакансії, AI-інструменти підготовки та відповідальність сторін.",
      title: "Умови користування",
      kicker: "Документи сервісу",
      deck: "Зрозумілі правила доступу до робочого простору JobSearch, роботи зі сторонніми вакансіями, AI-підказками та рішеннями, які залишаються за вами.",
      updatedLabel: "Чинні з грудня 2026",
      intro:
        "Користуючись сайтом JobSearch (job-searches.vercel.app), ви погоджуєтеся з цими Умовами користування. JobSearch є особистим робочим простором для пошуку роботи й підготовки до співбесід і не є рекрутинговою агенцією, роботодавцем чи юридичним консультантом.",
      sections: [
        {
          key: "workspace",
          title: "Призначення робочого простору",
          body: "JobSearch надає інструменти для перегляду агрегованих вакансій, перевірки читабельності резюме, створення та експорту PDF-резюме, обліку відгуків, кар’єрної підготовки в HR Agent і практики англійської мови. Окремі функції можуть оновлюватися або вимагати входу в акаунт залежно від налаштувань сервісу й доступності зовнішніх провайдерів.",
        },
        {
          key: "accounts",
          title: "Акаунт і гостьовий режим",
          body: "Для реєстрації використовуйте електронну адресу, до якої маєте постійний доступ, і не передавайте пароль чи посилання входу іншим особам. На спільному пристрої виходьте з акаунта після завершення роботи. У гостьовому режимі браузер пов’язує пристрій із серверними записами; перед перенесенням гостьових даних до акаунта перевірте адресу одержувача на екрані підтвердження.",
        },
        {
          key: "listings",
          title: "Вакансії зі сторонніх джерел і відгуки",
          body: "Оголошення в стрічці надходять із зовнішніх джоб-бордів і джерел. Роботодавець може змінити вимоги, доступні локації, умови або закрити вакансію раніше, ніж оновиться стрічка. Завжди перевіряйте деталі в першоджерелі. Створення чернетки листа або позначка «Відгукнувся» в трекері не надсилають заявку роботодавцю.",
        },
        {
          key: "materials",
          title: "Ваші резюме та завантажені матеріали",
          body: "Усі права на ваші резюме, нотатки та навчальні відповіді залишаються за вами. Додавайте лише матеріали, якими маєте право користуватися. Не завантажуйте чужі персональні контакти без правової підстави, паролі, державні документи чи конфіденційні дані третіх сторін. Зберігайте локальні копії важливих файлів.",
        },
        {
          key: "ai-tools",
          title: "AI-рекомендації, оцінка ATS і навчальний фідбек",
          body: "Перевірка читабельності ATS, відсоток відповідності вакансії, переписані буліти, чернетки листів, поради HR Agent і виправлення з англійської є автоматизованими орієнтирами для підготовки. Вони не відтворюють внутрішні фільтри конкретного роботодавця, можуть містити неточності й не гарантують запрошення на співбесіду чи офер. Завжди перевіряйте факти, дати й навички перед використанням тексту.",
        },
        {
          key: "conduct",
          title: "Відповідальне використання та доступність сервісу",
          body: "Заборонено видавати себе за іншу людину, намагатися отримати доступ до чужого робочого простору, обходити обмеження частоти запитів або захисні механізми, парсити закриті маршрути чи розсилати спам. Сервіс надається за принципом «як є» без гарантії безперервної доступності. Ми можемо оновлювати ці Умови разом із розвитком продукту; дата оновлення вгорі сторінки позначає актуальну редакцію.",
        },
      ],
    },
    privacy: {
      metaTitle: "Політика конфіденційності | JobSearch",
      metaDescription:
        "Як JobSearch обробляє дані акаунта, завантажені резюме, локальне сховище браузера та взаємодіє з AI-провайдерами OpenAI, Google Gemini і Cloudflare.",
      title: "Політика конфіденційності",
      kicker: "Дані та приватність",
      deck: "Прозоре пояснення того, які дані зберігає JobSearch, як працюють завантажені файли та які AI- і технічні сервіси обробляють запити під час роботи з функціями.",
      updatedLabel: "Чинна з грудня 2026",
      intro:
        "Ця Політика конфіденційності пояснює, які дані JobSearch (job-searches.vercel.app) збирає й обробляє під час перегляду публічних сторінок або використання робочого простору, а також як ви можете керувати своїми даними чи подати запит на їх видалення.",
      sections: [
        {
          key: "files",
          title: "Завантажені резюме, фото та експортовані PDF",
          body: "Коли файл резюме, фото профілю або експортований PDF зберігається в публічному сховищі Vercel Blob, кожен, хто має пряме посилання, може відкрити файл без входу в JobSearch. Не додавайте зайвих чутливих даних (наприклад, точної домашньої адреси чи паспортних номерів) у файли та діліться посиланнями лише з тими, кому довіряєте. Заміна активного резюме не видаляє автоматично попередні файли.",
        },
        {
          key: "accounts",
          title: "Авторизація та гостьові сеанси",
          body: "Для входу за електронною поштою та паролем використовується Supabase Auth. Після входу ваша адреса пошти, ідентифікатор акаунта та сеансові cookie ідентифікують ваш робочий простір. У гостьовому режимі випадковий HTTP-only ідентифікатор у браузері пов’язує пристрій із серверними записами; перенесення гостьових даних до акаунта відбувається лише після вашого окремого підтвердження.",
        },
        {
          key: "workspace-data",
          title: "Що зберігається в робочому просторі",
          body: "Залежно від інструментів, якими ви користуєтеся, JobSearch зберігає текст і версії резюме, посилання на файли, результати перевірок ATS і сумісності з вакансіями, збережені або приховані вакансії, картки відгуків і нотатки, профіль та тренувальні інтерв’ю HR Agent, прогрес граматики, історію Speaking і Банк помилок. Для захисту від зловживань сервер також обробляє IP-адресу та час запитів у межах обмеження частоти (rate limiting).",
        },
        {
          key: "ai-providers",
          title: "Штучний інтелект і зовнішні провайдери",
          body: "AI-інструменти передають дані лише тоді, коли ви самі запускаєте відповідну дію. Для порівняння резюме з вакансією, супровідних листів, модулів HR Agent Copilot, English Coach, оцінки Speaking Studio та Live Speaking AI Coach сервіс може передавати релевантний текст (із базовою редакцією типових персональних даних, де це застосовно) або надіслане аудіо до OpenAI з автоматичним резервуванням через Google Gemini. В окремому пілотному режимі «Розмова з ШІ» після вашої згоди й натискання «Надіслати» Cloudflare Workers AI обробляє запис, його текст і до двох попередніх пар реплік без збереження діалогу у профілі; добові ліміти рахуються за псевдонімами, які оновлюються щодня за UTC. Локальна озвучка (TTS) і браузерне диктування (Web Speech API) працюють засобами вашого браузера.",
        },
        {
          key: "cookies",
          title: "Файли cookie та локальне сховище браузера",
          body: "Технічні cookie підтримують сеанс входу та гостьовий доступ (до 365 днів для гостьового ідентифікатора й до 7 днів для стану бічної панелі). Локальне сховище браузера зберігає вибрану мову, тему, графік інтервального повторення слів і чекліст щоденної рутини з англійської. Очищення cookie або локального сховища скидає локальні налаштування й може перервати гостьовий доступ, але не видаляє автоматично записи на сервері.",
        },
        {
          key: "external-links",
          title: "Переходи на сайти роботодавців",
          body: "Коли ви переходите на оригінальне оголошення про вакансію або зовнішню форму відгуку, подальша обробка даних регулюється політикою конфіденційності того сайту. Перед передаванням резюме завжди перевіряйте адресу ресурсу та одержувача.",
        },
        {
          key: "rights",
          title: "Ваші права та запити щодо даних",
          body: "Ви можете редагувати або очищати записи безпосередньо в робочому просторі, а також звернутися через сторінку «Зв’язатися з нами» із запитом про доступ, виправлення чи видалення персональних даних вашого акаунта. Укажіть розділ або запис, якого стосується звернення, не додаючи паролів, одноразових кодів чи відкритих посилань на резюме. У передбачених законодавством випадках (зокрема законодавством України про захист персональних даних і GDPR) ви також маєте право звернутися до уповноваженого органу захисту даних.",
        },
      ],
    },
  },
};

export const publishedFaqExtras: Record<
  Locale,
  { privacyAnswer: string; contactAnswer: string }
> = {
  en: {
    privacyAnswer:
      "Read our Privacy Policy to see what each workspace feature stores, how public file links behave, which AI providers process requests, and how to submit a data request.",
    contactAnswer:
      "Visit the Contact Us page to prepare a structured question, bug report, feature idea, or data request. Never include passwords, sign-in codes, or private identity documents.",
  },
  uk: {
    privacyAnswer:
      "У Політиці конфіденційності детально описано, які дані зберігає кожен розділ, як працюють посилання на файли, які AI-провайдери залучені та як подати запит щодо ваших даних.",
    contactAnswer:
      "На сторінці «Зв’язатися з нами» можна підготувати структуроване запитання, звіт про помилку, пропозицію чи запит щодо даних. Не додавайте паролі, коди входу чи приватні документи.",
  },
};
