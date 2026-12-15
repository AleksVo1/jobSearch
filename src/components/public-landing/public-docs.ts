import type { Locale } from "@/components/landing-preview/routes";

export type PublishedDocSlug = "guide" | "contact" | "terms" | "privacy";
export type PublishedSubpageSlug = "about" | "faq" | PublishedDocSlug;

export interface PublishedDocStep {
  title: string;
  body: string;
}

export interface PublishedDocItem {
  title: string;
  href?: string;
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
        "Learn how to use the JobSearch feed, resume builder, application tracker, HR Agent, English exercises, SQL trainer and interview practice tools.",
      title: "How JobSearch Works",
      kicker: "User guide",
      deck: "Find the tools you need for a specific job, from reading the listing to comparing offers.",
      updatedLabel: "Updated December 2026",
      intro:
        "Already have an interview lined up? Jump to English and technical practice. If you’re still choosing a role, start with the job feed.",
      primaryCta: { href: "/dashboard", label: "Open workspace" },
      sections: [
        {
          key: "workflow",
          title: "Six ways to get started",
          steps: [
            {
              title: "Narrow your search",
              body: "Filter by source, seniority and work arrangement. Check where you can work from in the original listing.",
            },
            {
              title: "Prepare your resume and letter",
              body: "Build a PDF or check an existing one. On supported listings, compare your active resume with the requirements and draft a cover letter.",
            },
            {
              title: "Keep a record of each application",
              body: "After applying, log the date, replies, interviews and test assignments. Leave a note about what comes next.",
            },
            {
              title: "Rehearse an interview with HR Agent",
              body: "Choose a job or paste its description. Pick an example that demonstrates a required skill and practice explaining what you did and what changed.",
            },
            {
              title: "Practice workplace English",
              body: "Check your level, then pick a short vocabulary, grammar or speaking exercise.",
            },
            {
              title: "Work through a technical question",
              body: "Try a SQL query or a practice question. Compare your reasoning with the result and revisit what you missed.",
            },
          ],
        },
        {
          key: "modules",
          title: "Jobs, applications and career tools",
          items: [
            {
              title: "Workspace",
              href: "/dashboard",
              body: "See new jobs, applications, replies and active stages together. Check your resume’s ATS score when one is available.",
            },
            {
              title: "Job feed",
              href: "/vacancies",
              body: "Search across connected sources. Some listings only support viewing details and following the original link.",
            },
            {
              title: "Sources and settings",
              href: "/settings#sources",
              body: "Check source availability and recent updates. A saved selection does not mean the whole market has been searched.",
            },
            {
              title: "Notifications",
              href: "/notifications",
              body: "Find unread job alerts or search past notifications. An alert is not a match against your resume.",
            },
            {
              title: "Hidden jobs",
              href: "/hidden",
              body: "Restore a hidden listing to the feed if you want to revisit it.",
            },
            {
              title: "Resume review",
              href: "/resume",
              body: "Upload a PDF to check its structure and readability. The estimate does not predict how an employer will screen your resume.",
            },
            {
              title: "Resume builder",
              href: "/resume-builder",
              body: "Start from scratch or import a PDF. Check the imported sections, edit your experience and export a new PDF.",
            },
            {
              title: "Application tracker",
              href: "/applications",
              body: "Record applications from the feed or elsewhere. Track recruiter and technical interviews separately, and distinguish a test assignment you received from one you completed.",
            },
            {
              title: "HR Agent",
              href: "/hr-agent",
              body: "Set a target role, identify skill gaps and tailor your materials. Review your LinkedIn profile and outreach drafts, inspect your application funnel, practice STAR answers and compare offers before negotiating. Some suggestions require AI access.",
            },
            {
              title: "Employer contacts",
              body: "Company research, contact details and outreach notes require sign-in and separate access. Drafting a message does not send it.",
            },
          ],
        },
        {
          key: "practice",
          title: "English and technical practice",
          items: [
            {
              title: "English learning",
              href: "/english-learning",
              body: "Estimate your level, review 2,000 words with multiple-choice exercises, study grammar and revisit saved mistakes. The level check is for practice, not certification.",
            },
            {
              title: "Speaking practice",
              href: "/english-learning?tab=speaking",
              body: "Practice a reply in the studio by voice or text and repeat a model answer aloud. Live conversations with an AI coach depend on sign-in, service configuration and available quota. Voice input requires microphone permission.",
            },
            {
              title: "SQL trainer",
              href: "/sql-trainer",
              body: "Select a level, read the table schema, run a query and check the returned rows. Exercises are in Ukrainian.",
            },
            {
              title: "QA knowledge base",
              href: "/qa-knowledge-base",
              body: "Look up interview topics or collect your own questions. Review saved answers and check any AI-generated explanations.",
            },
            {
              title: "ISTQB CTFL practice",
              href: "/istqb",
              body: "Browse the Ukrainian question bank or try a mock exam. This is practice, not an official certification exam.",
            },
          ],
        },
        {
          key: "guest-account",
          title: "Access and saved progress",
          body: "You can try some tools as a guest. After signing in, you can choose whether to transfer eligible guest records to your account. Some learning progress stays in this browser. Clearing browser data can erase it, and practice may be temporary when storage is unavailable.",
        },
        {
          key: "best-practices",
          title: "Before you apply",
          items: [
            {
              title: "Verify the details",
              body: "Check the job’s location, deadlines and application instructions. Review dates, figures and skills in the draft against your actual experience.",
            },
            {
              title: "Send through the employer’s channel",
              body: "Follow the instructions in the original listing. Saving a draft or marking a role as applied does not submit an application.",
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
        "Як користуватися стрічкою вакансій, конструктором резюме, відгуками, HR Agent, вправами з англійської та тренажером SQL у JobSearch.",
      title: "Як працює JobSearch",
      kicker: "Гід по сервісу",
      deck: "Знайдіть інструменти для кожного етапу пошуку роботи: від першого перегляду вакансії до порівняння оферів.",
      updatedLabel: "Оновлено у грудні 2026",
      intro:
        "Уже домовилися про співбесіду? Перейдіть до англійської й технічної практики. Якщо ще обираєте посаду, почніть зі стрічки вакансій.",
      primaryCta: { href: "/dashboard", label: "Відкрити робочий простір" },
      sections: [
        {
          key: "workflow",
          title: "Шість кроків від пошуку до підготовки",
          steps: [
            {
              title: "Звузьте пошук",
              body: "Відфільтруйте вакансії за джерелом, рівнем досвіду й форматом роботи. Звірте в оригіналі, з яких країн можна працювати.",
            },
            {
              title: "Підготуйте резюме й лист",
              body: "Створіть PDF або перевірте готовий файл. Якщо у вакансії доступні відповідні інструменти, порівняйте активне резюме з вимогами й підготуйте чернетку супровідного листа.",
            },
            {
              title: "Запишіть, куди ви відгукнулися",
              body: "Після надсилання відгуку занотуйте дату й наступний крок. Додавайте відповіді, співбесіди й тестові завдання.",
            },
            {
              title: "Підготуйтеся до співбесіди в HR Agent",
              body: "Виберіть вакансію або вставте її опис. Згадайте приклад, який підтверджує потрібну навичку, і поясніть, що ви зробили та яким був результат.",
            },
            {
              title: "Попрактикуйте робочу англійську",
              body: "Оцініть свій рівень і виберіть коротку вправу на лексику, граматику або усне мовлення.",
            },
            {
              title: "Розберіть технічне запитання",
              body: "Напишіть SQL-запит або дайте відповідь на тренувальне запитання. Звірте хід думок із результатом і розберіть помилки.",
            },
          ],
        },
        {
          key: "modules",
          title: "Вакансії, відгуки й кар’єра",
          items: [
            {
              title: "Робочий простір",
              href: "/dashboard",
              body: "Переглядайте нові вакансії, відгуки, відповіді й активні етапи в одному місці. Якщо для резюме є оцінка ATS, вона також з’явиться тут.",
            },
            {
              title: "Стрічка вакансій",
              href: "/vacancies",
              body: "Шукайте роботу серед оголошень із підключених джерел. Для деяких вакансій доступні лише перегляд деталей і перехід до оригіналу.",
            },
            {
              title: "Джерела й налаштування",
              href: "/settings#sources",
              body: "Перевіряйте доступність джерел і час останніх оновлень. Збережена добірка не охоплює всього ринку вакансій.",
            },
            {
              title: "Сповіщення",
              href: "/notifications",
              body: "Переглядайте непрочитані сповіщення та шукайте попередні повідомлення про вакансії. Сповіщення не означає, що вакансію звірили з вашим резюме.",
            },
            {
              title: "Приховані вакансії",
              href: "/hidden",
              body: "Відновіть приховане оголошення, щоб повернути його до стрічки.",
            },
            {
              title: "Перевірка резюме",
              href: "/resume",
              body: "Завантажте PDF, щоб перевірити його структуру й читабельність для системи відбору кандидатів (ATS). Оцінка не передбачає рішення роботодавця.",
            },
            {
              title: "Конструктор резюме",
              href: "/resume-builder",
              body: "Почніть з нуля або імпортуйте PDF. Перевірте заповнені розділи, уточніть опис досвіду й збережіть оновлену версію у PDF.",
            },
            {
              title: "Відгуки",
              href: "/applications",
              body: "Ведіть облік відгуків зі стрічки й інших джерел. Окремо позначайте розмови з рекрутером і технічні співбесіди, отримані й виконані тестові завдання.",
            },
            {
              title: "HR Agent",
              href: "/hr-agent",
              body: "Виберіть бажану посаду, визначте, яких навичок бракує, й адаптуйте резюме та лист. Перевірте профіль LinkedIn і чернетки повідомлень, проаналізуйте етапи відбору, потренуйте відповіді за методом STAR і порівняйте офери перед переговорами. Частина підказок потребує доступу до ШІ.",
            },
            {
              title: "Контакти роботодавців",
              body: "Для пошуку компаній, перегляду контактів і ведення нотаток про спілкування потрібно ввійти в акаунт і мати окремий доступ. Чернетка повідомлення не надсилається автоматично.",
            },
          ],
        },
        {
          key: "practice",
          title: "Англійська й технічна практика",
          items: [
            {
              title: "Англійська",
              href: "/english-learning",
              body: "Оцініть свій рівень, повторюйте лексику у вправах із вибором відповіді на основі 2 000 слів, вивчайте граматику й повертайтеся до збережених помилок. Перевірка рівня не замінює сертифікації.",
            },
            {
              title: "Розмовна практика",
              href: "/english-learning?tab=speaking",
              body: "У студії дайте відповідь голосом або текстом і повторіть зразок уголос. Для живої розмови з ШІ потрібні вхід в акаунт, налаштований сервіс і доступний ліміт. Щоб говорити в мікрофон, надайте до нього доступ.",
            },
            {
              title: "Тренажер SQL",
              href: "/sql-trainer",
              body: "Виберіть рівень, розгляньте схему таблиць, виконайте запит і перевірте отримані рядки. Умови вправ подано українською.",
            },
            {
              title: "База знань QA",
              href: "/qa-knowledge-base",
              body: "Знайдіть тему для співбесіди або зберіть власні запитання. Переглядайте збережені відповіді та перевіряйте пояснення, які запропонував ШІ.",
            },
            {
              title: "Підготовка до ISTQB CTFL",
              href: "/istqb",
              body: "Перегляньте україномовний банк запитань або пройдіть пробний іспит. Це тренування, а не офіційний сертифікаційний іспит.",
            },
          ],
        },
        {
          key: "guest-account",
          title: "Доступ і збереження прогресу",
          body: "Деякими інструментами можна користуватися як гість. Після входу ви самі вирішуєте, чи переносити доступні гостьові записи в акаунт. Частина навчального прогресу зберігається лише в цьому браузері. Якщо очистити його дані, цей прогрес можна втратити. Коли сховище недоступне, результати вправ можуть бути тимчасовими.",
        },
        {
          key: "best-practices",
          title: "Перед надсиланням відгуку",
          items: [
            {
              title: "Перевірте деталі",
              body: "Звірте локацію, строки й спосіб подання з оригіналом вакансії. Переконайтеся, що дати, цифри та навички в чернетці відповідають вашому досвіду.",
            },
            {
              title: "Надішліть відгук за інструкцією роботодавця",
              body: "Скористайтеся способом зв’язку, указаним в оголошенні. Чернетка листа й позначка про відгук не надсилають заявку.",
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
