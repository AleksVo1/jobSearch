import type { AtsAnalysis, AtsCheckResult, AtsImprovement } from "./types";

type Language = "uk" | "en";

// v12 reports store rendered sentences, not message IDs. Match the rule ID AND
// its exact copy, so an older finding is never inferred from today's thresholds.
// Variable messages capture only engine-supplied counts and tool names.
type Phrase = readonly [source: string | RegExp, en: string, uk: string];
const en = (source: string, uk: string, revised = source): Phrase => [source, revised, uk];
const uk = (source: string, en: string, revised = source): Phrase => [source, en, revised];

function findPhrase(value: string, phrases?: Phrase[]) {
  return phrases?.find(([source]) => typeof source === "string" ? value === source : source.test(value));
}

function translate(value: string, phrases: Phrase[] | undefined, language: Language) {
  const phrase = findPhrase(value, phrases);
  if (!phrase) return value;
  const [source, english, ukrainian] = phrase;
  const copy = language === "uk" ? ukrainian : english;
  return typeof source === "string" ? copy : value.replace(source, copy);
}

const summaries: Phrase[] = [
  // A compact report can also be projected from the resume builder.
  uk("Резюме має сильну ATS-сумісну структуру та добре покриває ключові QA-сигнали.", "The resume has an ATS-friendly structure and covers key QA skills."),
  uk("Резюме має сильну ATS-сумісну структуру та добре покриває ключові сигнали цільової IT-ролі.", "The resume has an ATS-friendly structure and covers key target IT role skills."),
  [/^Резюме загалом сумісне з ATS, але (\d+) пунктів потребують доопрацювання\.$/,
    "The resume is generally ATS-friendly. Items to review: $1.", "Резюме загалом сумісне з ATS. Кількість пунктів, які варто доопрацювати: $1."],
  uk("Резюме сумісне з ATS: критичних структурних проблем не знайдено.", "The resume is ATS-friendly. No critical structural issues were found."),
  uk("Резюме читається ATS, але структура або ключові слова ще знижують його оцінку.", "An ATS can read the resume, but the structure or keywords lower its score."),
  uk("Резюме має високий ATS-ризик: виправте основні проблеми перед експортом або відгуком.", "An ATS may struggle to read this resume. Address the main issues before exporting or applying."),
  uk("Резюме добре читається ATS-системами і вже має сильну базову структуру.",
    "The resume is easy for an ATS to read and has a clear structure.",
    "Система ATS легко розпізнає текст резюме. Його структура зрозуміла."),
  uk("Резюме загалом підходить для ATS, але є кілька моментів, які варто допрацювати.",
    "The resume is generally ATS-friendly, but a few details could be improved."),
  uk("Резюме добре читається ATS-системами та не має критичних проблем.",
    "The resume is easy for an ATS to read. No critical issues were found."),
  uk("Резюме можна прочитати, але структура й ключові слова ще помітно знижують шанси на хороший ATS match.",
    "An ATS can read the resume, but the structure and keywords may weaken its match with a job description.",
    "Система ATS розпізнає текст, але через структуру та ключові слова може недооцінити відповідність резюме вакансії."),
  uk("Резюме має високий ризик для ATS: перед відправкою варто виправити базові проблеми з форматом, структурою або змістом.",
    "An ATS may struggle to read this resume. Review the format, structure and content before applying.",
    "Є високий ризик, що ATS некоректно прочитає резюме. Перед поданням перевірте формат, структуру й зміст."),
];

const strengths = [
  en("Builder data is already structured for ATS-safe PDF export.", "Дані конструктора вже структуровано для експорту в PDF, сумісний з ATS."),
  en("Valid email is present.", "Указано коректну електронну адресу."),
  en("Valid phone number is present.", "Указано коректний номер телефону."),
  en("At least one professional link is present.", "Є принаймні одне посилання на професійний профіль."),
  en("Summary length is within a good ATS-friendly range.", "Обсяг професійного опису відповідає рекомендаціям для ATS."),
  en("Skills section is present.", "Є розділ «Навички»."),
  en("Work experience section is present.", "Є розділ «Досвід роботи»."),
  en("Education section is present.", "Є розділ «Освіта»."),
  en("Manual Testing is present.", "У резюме згадано ручне тестування."),
  en("API Testing is present.", "У резюме згадано тестування API."),
  en("Postman is present.", "У резюме згадано Postman."),
  en("SQL is present.", "У резюме згадано SQL."),
  en("Jira is present.", "У резюме згадано Jira."),
  uk("Файл у підтримуваному форматі та в межах рекомендованого розміру.", "The file format is supported and the size is within the recommended limit."),
  uk("Файл успішно прочитано і текст доступний для ATS-аналізу.", "The text was extracted successfully and is available for ATS analysis."),
  uk("Email знайдено.", "Email address found.", "Знайдено електронну адресу."),
  uk("Телефон знайдено.", "Phone number found.", "Знайдено номер телефону."),
  uk("Секцію Work Experience знайдено.", "Work experience section found.", "Знайдено розділ «Досвід роботи»."),
  uk("Секцію Education знайдено.", "Education section found.", "Знайдено розділ «Освіта»."),
  uk("Є короткий Summary блок.", "A brief professional summary is included.", "Є короткий професійний опис."),
  uk("Є згадки про Manual testing.", "The resume mentions manual testing.", "У резюме згадано ручне тестування."),
  uk("Є досвід API testing.", "The resume mentions API testing.", "У резюме згадано тестування API."),
  uk("Є згадка про Postman.", "The resume mentions Postman.", "У резюме згадано Postman."),
];

const categories = new Map<string, Phrase[]>([
  ["parseability", [uk("Читабельність ATS", "ATS readability", "Читабельність для ATS")]],
  ["contact", [uk("Контактна інформація", "Contact information")]],
  ["structure", [uk("Структура та хронологія", "Structure and chronology")]],
  ["content", [uk("Якість змісту", "Content quality")]],
  ["impact", [uk("Вплив і досягнення", "Impact and achievements")]],
  ["optimization", [uk("Ключові слова та позиціонування", "Keywords and positioning")]],
]);

const checks = new Map<string, Phrase[]>([
  ["supported_file_type", [
    en("Supported file type", "Формат файлу"),
    en("The resume uses an ATS-readable file type.", "Система ATS підтримує цей формат файлу."),
    en("The file type may not be supported consistently by ATS platforms.", "Не всі системи ATS підтримують цей формат файлу."),
    en("Use a text-based PDF or DOCX file.", "Використайте PDF із текстовим шаром або DOCX."),
  ]],
  ["safe_file_size", [
    en("File size", "Розмір файлу"),
    en("The file is below the common 2.5 MB upload limit.", "Розмір файлу не перевищує типового обмеження у 2,5 МБ.", "The file is within the common 2.5 MB upload limit."),
    en("The file is larger than the common ATS upload limit.", "Розмір файлу перевищує типове обмеження для завантаження в ATS."),
    en("Compress images and export a file below 2.5 MB.", "Стисніть зображення й експортуйте файл розміром до 2,5 МБ."),
  ]],
  ["selectable_text", [
    en("Selectable text", "Можливість виділити текст"),
    en("Resume text can be extracted and indexed.", "Текст резюме можна зчитати й проіндексувати."),
    en("Too little text was extracted; the document may be image-based.", "Вдалося зчитати замало тексту. Можливо, документ містить лише зображення."),
    en("Export directly from Word, Google Docs, or the Resume Builder.", "Експортуйте резюме безпосередньо з Word, Google Документів або конструктора резюме."),
  ]],
  ["clean_text_extraction", [
    en("Clean text extraction", "Якість розпізнавання тексту"),
    en("No broken characters or mid-word hyphenation splits were detected.", "Не виявлено пошкоджених символів або розривів слів через переноси."),
    en("The extracted text contains parsing noise or broken characters.", "У розпізнаному тексті є зайві або пошкоджені символи."),
    [/^Detected (\d+) mid-word hyphenated line break\(s\) that can split keywords in ATS parsers\.$/,
      "Word breaks that could split keywords in an ATS: $1.", "Кількість переносів, через які ATS може розділити ключові слова: $1."],
    en("Disable automatic hyphenation when exporting PDF so keywords are not split across lines.", "Вимкніть автоматичне перенесення слів під час експорту в PDF, щоб не розривати ключові слова."),
    en("Remove decorative fonts, text boxes, and unusual bullet symbols.", "Приберіть декоративні шрифти, текстові поля й нестандартні маркери списків."),
  ]],
  ["simple_reading_order", [
    en("Simple reading order", "Порядок читання"),
    en("The content is likely to be read in the expected order.", "Імовірно, ATS прочитає текст у правильному порядку."),
    en("The document shows signs of columns or layout-driven reading order.", "Колонки або складне розташування блоків можуть змінити порядок читання тексту."),
    en("Use single-column ATS Classic layout, including for Certifications.", "Використайте одноколонковий шаблон ATS Classic, зокрема для розділу «Сертифікати»."),
  ]],
  ["candidate_name", [
    en("Candidate name", "Ім’я кандидата"),
    en("A candidate name is present near the top.", "Ім’я кандидата вказано на початку резюме."),
    en("A clear candidate name was not detected.", "Не вдалося розпізнати ім’я кандидата."),
    en("Place your full name at the top as plain text.", "Укажіть ім’я та прізвище звичайним текстом на початку резюме."),
  ]],
  ["email", [
    en("Email address", "Електронна адреса"),
    en("A valid, professional email address is present.", "Електронна адреса має коректний формат і підходить для ділового листування."),
    en("A valid email address was not detected.", "Не знайдено електронної адреси в коректному форматі."),
    en("The email address looks informal or risky for corporate filters.", "Адреса виглядає неформально або може потрапити під корпоративні фільтри."),
    en("Add a professional email address in the header.", "Укажіть робочу електронну адресу у верхній частині резюме."),
    en("Use a clean firstname.lastname@gmail.com address instead of informal handles.", "Замість псевдоніма використайте нейтральну адресу, наприклад firstname.lastname@gmail.com."),
  ]],
  ["phone", [
    en("Phone number", "Номер телефону"),
    en("A readable phone number is present.", "Номер телефону вдалося розпізнати."),
    en("A readable phone number was not detected.", "Не вдалося розпізнати номер телефону."),
    en("Add a phone number with country code as plain text.", "Укажіть номер телефону з кодом країни звичайним текстом."),
  ]],
  ["location", [
    en("Location", "Місце перебування"),
    en("Location information is present.", "Місце перебування вказано."),
    en("Location information was not detected.", "Не вдалося визначити місце перебування."),
    en("Add city and country, or a clear remote-work location.", "Укажіть місто й країну або звідки ви працюєте віддалено."),
  ]],
  ["professional_link", [
    en("Professional profile", "Професійний профіль"),
    en("A LinkedIn, GitHub, or portfolio link is present.", "Є посилання на LinkedIn, GitHub або портфоліо."),
    en("No professional profile link was detected.", "Не знайдено посилання на професійний профіль."),
    en("Add clickable LinkedIn, GitHub, or portfolio links.", "Додайте активні посилання на LinkedIn, GitHub або портфоліо."),
  ]],
  ["summary_section", [
    en("Professional summary", "Професійний опис"),
    en("A professional summary section is present.", "У резюме є короткий професійний опис."),
    en("A professional summary section was not detected.", "Не знайдено короткого професійного опису."),
    en("Add a concise 3-5 line summary tailored to the target role.", "У 3–5 рядках опишіть досвід, який відповідає бажаній посаді."),
  ]],
  ["skills_section", [
    en("Skills section", "Розділ «Навички»"),
    en("A dedicated skills section is present.", "Навички перелічено в окремому розділі."),
    en("A dedicated skills section was not detected.", "Не знайдено окремого розділу з навичками."),
    en("Use a standard Skills heading and list only real skills.", "Використайте стандартний заголовок «Skills» і вкажіть лише навички, якими справді володієте."),
  ]],
  ["experience_section", [
    en("Work experience", "Досвід роботи"),
    en("A work experience section is present.", "Є розділ із досвідом роботи."),
    en("A work experience section was not detected.", "Не знайдено розділу з досвідом роботи."),
    en("Add reverse-chronological work experience with dates.", "Перелічіть місця роботи від найновішого до найдавнішого та вкажіть дати."),
  ]],
  ["education_section", [
    en("Education", "Освіта"),
    en("An education section is present.", "Є розділ з інформацією про освіту."),
    en("An education section was not detected.", "Не знайдено розділу з інформацією про освіту."),
    en("Add education using a standard section heading.", "Додайте інформацію про освіту під стандартним заголовком."),
  ]],
  ["standard_headings", [
    en("Standard section headings", "Стандартні заголовки розділів"),
    en("Core sections use recognizable ATS headings.", "Система ATS розпізнає заголовки основних розділів."),
    en("One or more core sections use missing or non-standard headings.", "В одному чи кількох основних розділах заголовки відсутні або нестандартні."),
    en("Use Summary, Skills, Work Experience, and Education.", "Для англомовного резюме використайте заголовки «Summary», «Skills», «Work Experience» та «Education»."),
  ]],
  ["complete_chronology", [
    en("Complete & ordered chronology", "Повнота й послідовність дат"),
    en("Employment chronology is complete and in reverse-chronological order.", "Періоди роботи вказано повністю, від найновішого до найдавнішого."),
    en("Employment dates appear incomplete or missing.", "Дати роботи вказані не повністю або відсутні."),
    en("Roles are not strictly ordered from newest to oldest.", "Посади перелічено не в порядку від найновішої до найдавнішої."),
    en("Order roles in strict reverse chronological order and move freelance/crowdtesting to a separate block.", "Укажіть посади від найновішої до найдавнішої. Фриланс і краудтестування винесіть в окремий розділ."),
  ]],
  ["consistent_dates", [
    en("ATS-safe date format", "Формат дат для ATS"),
    en("Dates use a consistent ATS-friendly month/year format.", "Усі дати містять місяць і рік в одному форматі, зрозумілому для ATS."),
    en("Dot-numeric dates (MM.YYYY) can be misparsed by Western ATS platforms.", "Деякі системи ATS можуть неправильно зчитати дати у форматі ММ.РРРР."),
    en("Multiple date formats were detected.", "У резюме використано різні формати дат."),
    en("Use `Mon YYYY – Mon YYYY` (e.g. `Jun 2026 – Present`) throughout.", "Усюди вказуйте місяць і рік в одному форматі, наприклад «Jun 2026 – Present».", "Use a consistent month and year format, for example “Jun 2026 – Present”."),
  ]],
  ["concurrent_roles_risk", [
    en("Overlapping roles check", "Перетини періодів роботи"),
    en("No suspicious simultaneous full-time/contract overlaps were detected.", "Не виявлено проблемних перетинів періодів повної зайнятості або роботи за контрактом."),
    [/^Detected (\d+) active current role\(s\) and up to (\d+) overlapping roles simultaneously\.$/,
      "Current roles: $1. Maximum number of roles held at once: $2.", "Поточних посад: $1. Максимум одночасних посад: $2."],
    en("Keep one primary active role in Work Experience and separate freelance/consulting into its own section to avoid overemployment red flags.", "Виділіть основне поточне місце роботи, а фриланс і консультації опишіть окремо, щоб пояснити перетини."),
  ]],
  ["clean_role_titles", [
    en("Clean ATS job titles", "Назви посад"),
    en("Role titles do not mix employment-type slashes into ATS title fields.", "У назвах посад немає позначок типу зайнятості через скісну риску."),
    [/^(\d+) role title\(s\) include "\/ Full time" or "\/ Part time", which can break ATS title normalization\.$/,
      "Job titles with “/ Full time” or “/ Part time”: $1. An ATS may misread these titles.", "Кількість посад із позначками «/ Full time» або «/ Part time»: $1. Система ATS може неправильно розпізнати такі назви."],
    en("Keep job titles clean (e.g. `Senior QA Engineer`) and omit `/ Full time` or `/ Part time` from the title string.", "Укажіть лише назву посади, наприклад «Senior QA Engineer», без «/ Full time» чи «/ Part time».", "Use the job title alone, for example “Senior QA Engineer”, without “/ Full time” or “/ Part time”."),
  ]],
  ["summary_length", [
    en("Summary length", "Обсяг професійного опису"),
    en("No summary is available to evaluate.", "Немає професійного опису для оцінювання."),
    en("The summary is too short to establish role focus and strengths.", "Опис надто короткий, щоб зрозуміти вашу спеціалізацію та сильні сторони."),
    en("The summary is longer than a focused ATS introduction.", "Професійний опис задовгий для короткого вступу в резюме."),
    en("The summary length is focused and scannable.", "Професійний опис стислий і зручний для швидкого перегляду."),
    en("Keep the summary to roughly 3-5 concise lines.", "Викладіть професійний опис у 3–5 коротких рядках."),
  ]],
  ["resume_length", [
    en("Resume length", "Обсяг резюме"),
    en("The resume has too little text to show sufficient evidence.", "У резюме замало тексту, щоб підтвердити досвід."),
    [/^The resume is estimated at (\d+) pages \((\d+) words\), exceeding the 1-2 page standard\.$/,
      "Estimated length: $1 pages ($2 words). This exceeds the usual 1–2 pages.", "Орієнтовний обсяг: $1 стор. ($2 сл.). Це більше за рекомендовані 1–2 сторінки."],
    en("Resume length is within the common 1-2 page target.", "Резюме вкладається у звичний обсяг 1–2 сторінки."),
    en("Trim repetitive bullets and older irrelevant roles so the resume fits cleanly on 1-2 pages.", "Скоротіть повтори й описи давніх посад, які не стосуються вакансії, щоб умістити резюме на 1–2 сторінках."),
  ]],
  ["bullets_per_role", [
    en("Experience detail", "Деталізація досвіду"),
    en("No roles are available to evaluate.", "Не знайдено посад для оцінювання."),
    en("Relevant roles contain enough evidence bullets.", "Досвід на відповідних посадах описано достатньо докладно."),
    en("Some roles need more concrete responsibility or achievement bullets.", "В описі деяких посад бракує конкретних обов’язків або досягнень."),
    en("Use 3-5 concise bullets for recent roles and 1-2 bullets for older roles.", "Опишіть останні посади в 3–5 коротких пунктах, а давніші в 1–2."),
  ]],
  ["bullet_readability", [
    en("Bullet readability", "Читабельність пунктів"),
    en("No experience bullets were detected.", "Не розпізнано жодного пункту в описі досвіду."),
    en("Experience bullets are concise and descriptive.", "Пункти в описі досвіду стислі й змістовні."),
    [/^(\d+) short and (\d+) long bullets may need editing\.$/,
      "Review bullet length. Short: $1. Long: $2.", "Перевірте довжину пунктів. Закоротких: $1. Задовгих: $2."],
    en("Keep each bullet specific, usually between 45 and 220 characters.", "Пишіть конкретно. Орієнтовний обсяг кожного пункту: 45–220 символів."),
  ]],
  ["first_person", [
    en("Professional writing style", "Діловий стиль"),
    en("The resume avoids first-person pronouns.", "У тексті немає займенників першої особи."),
    en("First-person pronouns were detected.", "У тексті є займенники першої особи."),
    en("Remove I, me, and my; begin bullets with direct action verbs.", "Приберіть займенники «I», «me», «my» й починайте пункти з дієслів дії."),
  ]],
  ["duplicate_content", [
    uk("Унікальний зміст", "Unique content", "Відсутність повторів"),
    uk("Повторюваних пунктів у досвіді не знайдено.", "No repeated experience bullets were found."),
    uk("Повторювані пункти в описі різних місць роботи знижують конкретику резюме.", "Repeated bullets make it harder to see what you did in each role.", "Через повтори складніше зрозуміти, що саме ви робили на кожній посаді."),
    uk("Замініть дубльовані фрази на унікальні задачі та результати для кожного проєкту.", "Replace repeated phrases with specific tasks and results for each project.", "Замість повторів наведіть конкретні завдання й результати для кожного проєкту."),
  ]],
  ["typos_and_punctuation", [
    uk("Уважність до деталей (описки та пунктуація)", "Typos and punctuation", "Описки й пунктуація"),
    uk("Описок, подвійної пунктуації та проблем із крапками не виявлено.", "No typos, repeated punctuation or inconsistent periods were detected.", "Не виявлено описок, подвійних розділових знаків або непослідовного вживання крапок."),
    [/^Виявлено (\d+) тип\(ів\) описок або проблем із пунктуацією — критично для QA-ролей\.$/,
      "Types of typos or punctuation issues found: $1. Attention to detail matters for QA roles.", "Кількість типів описок або пунктуаційних помилок: $1. Для посад у QA особливо важлива уважність до деталей."],
    [/^Виявлено (\d+) тип\(ів\) описок або проблем із пунктуацією — критично для IT-ролей\.$/,
      "Types of typos or punctuation issues found: $1. Attention to detail matters for IT roles.", "Кількість типів описок або пунктуаційних помилок: $1. Для посад в IT особливо важлива уважність до деталей."],
    uk("Виправте подвійну пунктуацію (,,), регістр (iOS замість IOS), описки в назвах та уніфікуйте крапки в кінці булітів.", "Check for repeated punctuation, incorrect capitalization (iOS, not IOS), misspelled names and inconsistent periods at the ends of bullets.", "Приберіть подвійні розділові знаки, перевірте написання назв (iOS замість IOS) й однаково оформте закінчення пунктів."),
  ]],
  ["action_verbs", [
    uk("Пункти з дієсловами дії", "Action verbs in bullet points"),
    uk("Немає пунктів досвіду для перевірки.", "There are no experience bullets to review."),
    [/^(\d+) із (\d+) пунктів досвіду починаються з активного дієслова дії\.$/,
      "Experience bullets starting with an action verb: $1 of $2.", "Пункти досвіду, що починаються з дієслова дії: $1 із $2."],
    uk("Починайте пункти з дієслів, наприклад Tested, Validated, Automated, Created або Improved.", "Start bullets with verbs such as Tested, Validated, Automated, Created or Improved.", "Починайте пункти з дієслів дії. Наприклад, англійською: Tested, Validated, Automated, Created або Improved."),
  ]],
  ["quantified_impact", [
    uk("Вимірювані результати", "Measurable results"),
    uk("Немає пунктів досвіду для перевірки.", "There are no experience bullets to review."),
    [/^(\d+) із (\d+) пунктів містять вимірюваний масштаб або результат у цифрах\.$/,
      "Bullets with measurable scope or results: $1 of $2.", "Пункти з кількісними показниками або результатами: $1 із $2."],
    uk("Додавайте лише правдиві кількості, відсотки, частоту релізів, тестове покриття або заощаджений час.", "Use only figures you can verify, such as counts, percentages, release frequency, test coverage or time saved.", "Наводьте лише підтверджені показники: кількість, відсотки, частоту релізів, тестове покриття або заощаджений час."),
  ]],
  ["specific_evidence", [
    en("Specific evidence", "Підтвердження навичок"),
    en("Core tools and skills are backed by concrete experience bullets.", "Для ключових інструментів і навичок наведено конкретні приклади з досвіду."),
    [/^(\d+) claimed technical tool\(s\) \(([^()\n]{0,150})\) are not evidenced in Work Experience\.$/,
      "Tools listed without supporting work experience: $1. Examples: $2.", "Кількість інструментів без прикладів використання в досвіді: $1. Зокрема: $2."],
    en("Few skills are demonstrated inside work experience.", "Опис досвіду підтверджує лише кілька навичок."),
    en("Back every key tool listed in Summary/Skills with at least one concrete bullet in Work Experience, or remove unverified tools.", "Для кожного ключового інструмента з професійного опису й навичок наведіть приклад використання в роботі або приберіть непідтверджені згадки."),
  ]],
  ["limited_buzzwords", [
    en("Evidence over buzzwords", "Факти замість шаблонних фраз"),
    en("The resume relies on specific evidence rather than generic claims.", "У резюме наведено конкретні факти замість загальних тверджень."),
    en("Several generic buzzwords were detected without clear evidence.", "Знайдено кілька загальних фраз без конкретного підтвердження."),
    en("Replace generic claims with a concrete action, tool, and outcome.", "Замість загальних тверджень опишіть, що ви зробили, яким інструментом і з яким результатом."),
  ]],
  ["target_title", [
    en("Target job title & positioning", "Бажана посада та спеціалізація"),
    en("A clear, consistent target job title is present.", "Бажану посаду вказано чітко й послідовно."),
    en("A clear target job title was not detected.", "Не вдалося визначити бажану посаду."),
    en("Job title ('Manual QA') conflicts with automation and Tech Lead experience in the resume.", "Назва «Manual QA» не відображає зазначеного досвіду автоматизації й технічного керівництва."),
    en("Add a truthful role title near the candidate name.", "Поруч з іменем зазначте посаду, яка відповідає вашому досвіду."),
    en("Align the headline with your actual profile (e.g. `Senior QA Engineer (Manual & AI-Assisted Automation)`).", "Узгодьте заголовок із реальним досвідом. Приклад англійською: «Senior QA Engineer (Manual & AI-Assisted Automation)».", "Match the headline to your experience, for example “Senior QA Engineer (Manual & AI-Assisted Automation)”."),
  ]],
  ["keyword_breadth", [
    en("Relevant keyword breadth", "Охоплення ключових слів"),
    [/^(\d+) relevant role keywords were detected\.$/, "Relevant keywords found: $1.", "Знайдено ключових слів для цієї посади: $1."],
    en("Add missing skills only when they accurately reflect your experience.", "Додавайте відсутні навички лише тоді, коли вони відповідають вашому досвіду."),
  ]],
  ["skills_in_context", [
    en("Keywords in context", "Ключові слова в контексті"),
    [/^(\d+) core tool\(s\) appear in Skills\/Summary without experience evidence \(([^()\n]{0,150})\)\.$/,
      "Tools in Skills or Summary without examples in Work Experience: $1. Examples: $2.", "Інструменти з розділів навичок або професійного опису без прикладів у досвіді: $1. Зокрема: $2."],
    en("Important skills also appear in experience context.", "Важливі навички згадано також в описі досвіду."),
    en("Most keywords appear only in the skills list.", "Більшість ключових слів є лише в переліку навичок."),
    en("Reference every key automation/API/CI tool naturally in experience bullets or trim unverified items from Skills.", "Опишіть, як ви використовували інструменти автоматизації, API та CI, або приберіть непідтверджені згадки з розділу навичок."),
  ]],
  ["focused_skills_list", [
    en("Focused skills list", "Доречність переліку навичок"),
    en("Skills section is focused and scannable.", "Розділ навичок стислий і зручний для перегляду."),
    [/^Skills section lists (\d+) items, which dilutes keyword signal and reads like keyword stuffing\.$/,
      "Skills listed: $1. A long list can obscure key skills and look like keyword stuffing.", "Кількість навичок: $1. У довгому переліку важливі навички губляться, а текст може здаватися перевантаженим ключовими словами."],
    en("Trim redundant trackers and generic soft skills down to 25-40 high-signal hard skills.", "Приберіть дублікати й загальні особисті якості. Залиште 25–40 найважливіших технічних навичок."),
  ]],
  ["role_specific_content", [
    en("Role-specific content", "Відповідність змісту посаді"),
    en("The resume communicates a clear role focus.", "З резюме зрозуміло, на яку посаду ви претендуєте."),
    en("The resume is too generic for reliable ATS matching.", "Резюме надто загальне для надійного зіставлення з вакансією в ATS."),
    en("Tailor the title, summary, skills, and strongest experience to each vacancy.", "Адаптуйте назву посади, професійний опис, навички й ключові приклади досвіду до кожної вакансії."),
  ]],
]);

// Uploaded resumes and builder drafts share some issue codes. Keep both
// sources under the same ID; the persisted phrase selects the correct variant.
const issues = new Map<string, Phrase[]>([
  ["missing_profile_links", [
    uk("Не знайдено LinkedIn або GitHub", "No LinkedIn or GitHub link found", "Не знайдено посилань на LinkedIn або GitHub"),
    uk("У контактному блоці немає професійного профілю або технічного посилання.", "The contact section lacks a link to a professional profile or portfolio."),
    uk("Рекрутеру та ATS складніше швидко підтвердити профіль кандидата і релевантний стек.", "This makes it harder for recruiters and ATS tools to verify your profile and relevant technologies."),
    uk("Додайте професійні посилання", "Add links to professional profiles", "Додайте посилання на професійні профілі"),
    uk("Розмістіть LinkedIn або GitHub у верхній частині резюме поруч з email і телефоном.", "Add a LinkedIn or GitHub link next to your email address and phone number at the top of the resume.", "На початку резюме додайте посилання на LinkedIn або GitHub поруч з електронною адресою та телефоном."),
  ]],
  ["missing_skills_block", [
    uk("Слабкий або відсутній блок Skills", "Skills section missing or unclear", "Розділ «Навички» відсутній або недостатньо чіткий"),
    uk("ATS не бачить окремого блоку з інструментами та видами тестування.", "The ATS could not identify a separate section for tools and types of testing."),
    uk("Ключові слова для QA можуть не збігтися з вимогами вакансії, навіть якщо досвід реально є.", "An ATS may miss relevant QA keywords even when you have the required experience."),
    uk("Створіть окремий Skills block", "Create a separate skills section", "Створіть окремий розділ «Навички»"),
    uk("Винесіть типи тестування, інструменти, бази даних і automation basics в один короткий блок.", "Group testing methods, tools, databases and automation basics in one concise section.", "Об’єднайте види тестування, інструменти, бази даних і основи автоматизації в одному короткому розділі."),
    en("Skills:\n- Testing: Functional, Regression, Smoke, API, Web, Mobile\n- Tools: Postman, Jira, TestRail, DevTools\n- Database: SQL", "Навички:\n- Тестування: функціональне, регресійне, димове, API, вебсайтів і мобільних застосунків\n- Інструменти: Postman, Jira, TestRail, DevTools\n- Бази даних: SQL"),
  ]],
  ["missing_summary", [
    uk("Не знайдено короткий Summary", "Professional summary missing", "Не знайдено короткого професійного опису"),
    uk("У резюме немає короткого вступу з позиціонуванням під QA Engineer.", "The resume lacks a brief introduction focused on a QA engineer role.", "У резюме немає короткого вступу про досвід інженера з якості."),
    uk("ATS і рекрутер не одразу розуміють фокус кандидата, тип ролі та сильні сторони.", "Recruiters and ATS tools may have trouble identifying your focus, target role and strengths."),
    uk("Додайте короткий QA Summary", "Add a brief QA summary", "Коротко опишіть досвід у QA"),
    uk("Напишіть 3-4 рядки з фокусом на Manual QA, web/mobile testing, API testing і документацію.", "Use 3–4 lines to describe your experience with manual, web, mobile and API testing and test documentation.", "У 3–4 рядках опишіть досвід ручного тестування вебсайтів, мобільних застосунків та API, а також роботи з тестовою документацією."),
    en("Manual QA Engineer with hands-on experience in web and mobile testing, test documentation, bug reporting, regression testing and API validation with Postman.", "Інженер із ручного тестування з досвідом перевірки вебсайтів і мобільних застосунків, підготовки тестової документації та звітів про помилки, регресійного тестування й перевірки API в Postman."),
    en("Missing professional summary", "Немає професійного опису"),
    en("The Summary section is empty.", "Розділ із професійним описом порожній."),
    en("The resume loses an important keyword-rich ATS block near the top.", "На початку резюме бракує важливих для ATS ключових слів."),
    en("Add a short QA summary", "Коротко опишіть досвід у QA"),
    en("Write a concise summary based on real QA experience, tools, and domains.", "Стисло опишіть свій досвід у QA, галузі та інструменти, з якими ви працювали."),
    en("Manual QA Engineer with experience in web testing, API testing, regression testing, and test documentation.", "Інженер із ручного тестування з досвідом перевірки вебсайтів та API, регресійного тестування й підготовки тестової документації."),
  ]],
  ["mixed_date_formats", [
    uk("Дати в досвіді мають різний формат", "Inconsistent employment date formats", "Різні формати дат в описі досвіду"),
    uk("У різних частинах резюме дати оформлені не однаково.", "Dates are formatted differently across the resume.", "У різних частинах резюме дати оформлено по-різному."),
    uk("ATS може гірше визначати тривалість досвіду та послідовність кар’єрного шляху.", "An ATS may misread the duration or sequence of your roles."),
    uk("Уніфікуйте формат дат", "Use a consistent date format"),
    uk("Використовуйте один формат у всьому резюме, бажано `Jan 2022 — Mar 2024` або `Apr 2024 — Present`.", "Use one format throughout, such as “Jan 2022 – Mar 2024” or “Apr 2024 – Present”.", "Використовуйте один формат у всьому резюме, наприклад «Jan 2022 – Mar 2024» або «Apr 2024 – Present»."),
  ]],
  ["weak_qa_keywords", [
    uk("Недостатньо QA keywords", "Too few QA keywords", "Замало ключових слів для QA"),
    uk("У резюме знайдено мало явних згадок про QA practice, tools або test artifacts.", "The resume mentions few QA practices, tools or test artifacts.", "У резюме мало згадок про практики QA, інструменти й тестову документацію."),
    uk("ATS нижче оцінює релевантність резюме до QA вакансій навіть при реальному досвіді.", "An ATS may underestimate your fit for QA roles even when you have relevant experience."),
    uk("Додайте релевантні QA keywords", "Add relevant QA keywords", "Додайте доречні ключові слова для QA"),
    uk("Підсиліть Summary, Skills та Experience реальними інструментами і видами тестування, які у вас справді були.", "Mention the tools and testing methods you actually used in your summary, skills and work experience.", "У професійному описі, навичках і досвіді вкажіть інструменти й види тестування, які ви справді використовували."),
    en("Manual testing, Regression testing, API testing, Postman, SQL, Jira, TestRail, Bug reports, Test cases", "Ручне тестування, регресійне тестування, тестування API, Postman, SQL, Jira, TestRail, звіти про помилки, тестові сценарії"),
  ]],
  ["multi_column_layout_risk", [
    uk("Є ознаки складного layout", "Possible layout issues", "Ознаки складної верстки"),
    uk("Текст виглядає так, ніби секції могли бути розташовані у двох колонках або з великими візуальними відступами.", "The text suggests that sections may be in two columns or separated by wide gaps."),
    uk("ATS може прочитати текст у неправильному порядку або пропустити частину змісту.", "An ATS may read sections in the wrong order or miss part of the content."),
    uk("Спростіть layout резюме", "Simplify the resume layout", "Спростіть верстку резюме"),
    uk("Перейдіть на одноколонкову структуру без складних таблиць, текстових блоків збоку та графічних елементів.", "Use a single column without complex tables, sidebars or graphics."),
    en("Contact\nSummary\nSkills\nWork Experience\nEducation", "Контакти\nПрофесійний опис\nНавички\nДосвід роботи\nОсвіта"),
  ]],
  ["parseability_noise", [
    uk("Текст витягнуто неідеально", "Text extraction issues", "Помилки розпізнавання тексту"),
    uk("У тексті є зламані символи, неприродні пробіли або ознаки проблемного парсингу.", "The extracted text contains broken characters, unusual spacing or other signs of parsing errors.", "У тексті є пошкоджені символи, зайві пробіли або інші ознаки помилок розпізнавання."),
    uk("ATS може втратити частину ключових слів або некоректно інтерпретувати зміст резюме.", "An ATS may miss keywords or misinterpret the resume."),
    uk("Перезбережіть файл у простішому форматі", "Save the file in a simpler format"),
    uk("Спробуйте експортувати резюме ще раз у текстовий PDF або DOCX без складної візуальної верстки.", "Try exporting the resume again as a text-based PDF or DOCX with a simple layout."),
    uk("Використайте стандартний одноколонковий шаблон без іконок і декоративних колонок.", "Use a standard single-column template without icons or decorative columns."),
  ]],
  ["concurrent_roles_overlap", [
    uk("Кілька паралельних робіт одночасно (ризик overemployment)", "Overlapping roles", "Перетин періодів роботи"),
    [/^Виявлено (\d+) активні поточні ролі та до (\d+) одночасних перетинів\.$/,
      "Current roles: $1. Maximum number of roles held at once: $2.", "Поточних посад: $1. Максимум одночасних посад: $2."],
    uk("Рекрутери часто відсіюють резюме з кількома активними фултайм/контракт ролями через ризик конфлікту інтересів.", "Several simultaneous full-time or contract roles may raise concerns about conflicts of interest.", "Кілька одночасних посад із повною зайнятістю або роботою за контрактом можуть викликати запитання про конфлікт інтересів."),
    uk("Розділіть основну роботу та фріланс", "Separate your main job from freelance work", "Розділіть основну роботу та фриланс"),
    uk("Залиште в Work Experience одну активну роль Present, а фріланс і crowdtesting винесіть в окремий блок.", "List your primary current job in Work Experience and put freelance work and crowdtesting in a separate section.", "У розділі «Досвід роботи» виділіть основну поточну посаду, а фриланс і краудтестування винесіть окремо."),
    uk("Перетин паралельних робіт (ризик overemployment)", "Overlapping roles", "Перетин періодів роботи"),
    [/^Знайдено (\d+) активні поточні ролі та до (\d+) одночасних перетинів у досвіді\.$/,
      "Current roles: $1. Maximum number of roles held at once: $2.", "Поточних посад: $1. Максимум одночасних посад: $2."],
    uk("Для рекрутерів кілька активних Full-time/Contract робіт одночасно — головний стоп-фактор через ризик конфлікту інтересів і недоступності.", "Several active full-time or contract roles can raise concerns about availability and conflicts of interest.", "Кілька одночасних посад можуть викликати в рекрутерів запитання про вашу доступність і конфлікт інтересів."),
    uk("Розділіть основну роботу та фріланс/консалтинг", "Separate your main job from freelance or consulting work", "Відокремте основну роботу від фрилансу й консультацій"),
    uk("Залиште в Work Experience одну актуальну роль Present, а фріланс або разові проєкти винесіть в окрему секцію або закрийте завершені контракти датами.", "Show your main current role in Work Experience. List freelance work separately and add end dates for completed contracts.", "Виділіть основне поточне місце роботи. Фриланс і разові проєкти винесіть в окремий розділ, а для завершених контрактів укажіть дати закінчення."),
    uk("Work Experience: Jun 2026 – Present | Freelance: окрема секція", "Work experience: Jun 2026 – Present | Freelance work: separate section", "Досвід роботи: Jun 2026 – Present | Фриланс: окремий розділ"),
  ]],
  ["chronology_out_of_order", [
    uk("Порушено зворотний хронологічний порядок ролей", "Roles are not in reverse chronological order", "Посади вказано не у зворотному хронологічному порядку"),
    uk("Деякі позиції у Work Experience розташовані не за спаданням дати завершення.", "Some roles are not listed in descending order by end date.", "В описі досвіду деякі посади розташовано не за спаданням дати завершення роботи."),
    uk("Погіршує читання кар'єрного шляху в ATS і на скринінгу.", "This makes your career history harder for recruiters and ATS tools to follow.", "Рекрутеру й системі ATS складніше відстежити послідовність місць роботи."),
    uk("Відсортуйте ролі від новіших до старіших", "List roles from newest to oldest", "Укажіть посади від найновішої до найдавнішої"),
    uk("Розташуйте досвід у суворому зворотному хронологічному порядку.", "Use reverse chronological order throughout the work experience section."),
    uk("Порушено зворотний хронологічний порядок", "Roles are not in reverse chronological order"),
    uk("Одна або кілька ролей у Work Experience стоять не в порядку від новіших до старіших.", "One or more jobs are out of sequence in Work Experience.", "Не всі посади в описі досвіду вказано від найновішої до найдавнішої."),
    uk("ATS і рекрутери очікують сувору зворотну хронологію за датою завершення ролі.", "ATS tools and recruiters expect jobs to be listed by end date, most recent first."),
    uk("Відсортуйте ролі від найновішої до найстарішої", "List roles from newest to oldest", "Перелічіть посади від найновішої до найдавнішої"),
    uk("Розташуйте досвід за спаданням дати завершення (Present — зверху).", "Put current roles first, followed by past roles in descending order by end date.", "Спочатку вкажіть поточні посади, потім попередні за спаданням дати завершення."),
    en("Jun 2026 – Present → Sep 2024 – Jul 2026 → Sep 2024 – Dec 2025", "Jun 2026 – Present → Sep 2024 – Jul 2026 → Sep 2024 – Dec 2025"),
  ]],
  ["unprofessional_email", [
    uk("Непрофесійна email-адреса", "Informal email address", "Неформальна електронна адреса"),
    uk("Email містить неформальний фрагмент, що може знизити довіру або потрапити під спам-фільтри.", "Part of the address may appear informal or trigger spam filters.", "Частина адреси може виглядати неформально або спрацювати як сигнал для спам-фільтрів."),
    uk("Негативне перше враження на етапі скринінгу.", "This may affect a recruiter’s first impression."),
    uk("Замініть email на нейтральний", "Use a professional email address", "Використайте нейтральну електронну адресу"),
    uk("Використайте формат firstname.lastname@gmail.com.", "Use a format such as firstname.lastname@example.com.", "Використайте формат firstname.lastname@example.com."),
    uk("Неформальна email-адреса", "Informal email address", "Неформальна електронна адреса"),
    uk("Поточний email містить неформальний фрагмент, що може викликати недовіру або спрацювати на спам-фільтрах.", "Part of this email address may appear informal or trigger spam filters.", "Частина електронної адреси може викликати недовіру або привернути увагу спам-фільтрів."),
    uk("Перше враження рекрутера погіршується ще до читання досвіду.", "This may affect a recruiter’s first impression before they read your work experience."),
    uk("Використайте нейтральний професійний email", "Use a professional email address", "Використайте нейтральну електронну адресу"),
    uk("Замініть адресу на формат firstname.lastname@gmail.com.", "Use a format such as firstname.lastname@example.com.", "Використайте формат firstname.lastname@example.com."),
  ]],
  ["unverified_core_skills", [
    uk("Ключові інструменти в Skills не підтверджені в досвіді", "Key tools lack supporting work experience", "Для ключових інструментів бракує прикладів із досвіду"),
    [/^Інструменти \(([^()\n]{1,150})\) вказані в Summary\/Skills, але відсутні в Work Experience\.$/,
      "These tools appear in the summary or skills list but not in work experience: $1.", "У професійному описі або навичках вказано інструменти, яких немає в описі досвіду: $1."],
    uk("Сприймається ATS і техрекрутерами як keyword stuffing без реального підтвердження.", "Recruiters and ATS tools may interpret this as keyword stuffing.", "Рекрутери й ATS можуть сприйняти це як надмірне використання ключових слів без підтвердження."),
    uk("Додайте контекст у досвід або приберіть непідтверджені інструменти", "Show how you used these tools or remove unsupported items", "Наведіть приклади використання інструментів або приберіть непідтверджені згадки"),
    uk("Опишіть реальне використання цих технологій у булітах або видаліть їх із Skills.", "Describe how you used these technologies in your work or remove them from the skills list.", "Опишіть, як ви використовували ці технології в роботі, або видаліть їх із переліку навичок."),
    uk("Інструменти в Skills не підтверджені в досвіді", "Listed tools lack supporting work experience", "Для вказаних інструментів бракує прикладів із досвіду"),
    [/^Заявлені в Summary\/Skills інструменти \(([^()\n]{1,150})\) жодного разу не згадуються у Work Experience\.$/,
      "These tools appear in the summary or skills list but not in work experience: $1.", "У професійному описі або навичках вказано інструменти, яких немає в описі досвіду: $1."],
    uk("ATS і техрекрутери сприймають непідтверджені технології як keyword stuffing.", "Recruiters and ATS tools may interpret unsupported technologies as keyword stuffing.", "Рекрутери й ATS можуть сприйняти непідтверджені згадки технологій як надмірне використання ключових слів."),
    uk("Підтвердіть інструменти в досвіді або приберіть зайві", "Show how you used the tools or remove unsupported items"),
    uk("Додайте конкретні буліти з використанням цих інструментів у досвіді чи проєктах, або видаліть їх із Skills.", "Describe how you used the tools at work or on projects, or remove them from the skills list.", "Опишіть, як ви використовували ці інструменти на роботі чи в проєктах, або приберіть їх із переліку навичок."),
  ]],
  ["hyphenated_word_breaks", [
    uk("Жорсткі переноси слів із дефісами в PDF", "Hyphenated word breaks in the PDF", "Розриви слів через переноси в PDF"),
    [/^Знайдено (\d+) перенос\(ів\) слів через дефіс, що розривають ключові слова при парсингу\.$/,
      "Hyphenated breaks that may split keywords during parsing: $1.", "Кількість переносів, які можуть розірвати ключові слова під час розпізнавання: $1."],
    uk("ATS може не проіндексувати розірвані слова.", "An ATS may fail to index words split across lines."),
    uk("Вимкніть автоматичні переноси при експорті PDF", "Turn off automatic hyphenation when exporting to PDF", "Вимкніть автоматичні переноси під час експорту в PDF"),
    uk("Експортуйте PDF без hyphenation (у Resume Builder це вже виправлено).", "Export the PDF without automatic hyphenation. The resume builder already does this.", "Експортуйте PDF без автоматичних переносів. У конструкторі резюме це вже налаштовано."),
  ]],
  ["typos_and_punctuation", [
    uk("Описки або непослідовна пунктуація", "Typos or inconsistent punctuation"),
    uk("Для QA-резюме описки знижують довіру до уважності кандидата.", "Typos in a QA resume may raise doubts about attention to detail."),
    uk("Виправте описки та пунктуацію", "Correct typos and punctuation"),
    uk("Приберіть подвійні коми, виправте регістр iOS та уніфікуйте крапки в кінці булітів.", "Remove doubled commas, check the capitalization of iOS and use periods consistently at the ends of bullets.", "Приберіть подвійні коми, перевірте написання iOS й однаково оформте закінчення пунктів."),
    uk("Для QA-інженера будь-які описки прямо суперечать уважності до деталей.", "Typos can raise doubts about the attention to detail expected of QA engineers."),
  ]],
  ["image_only_pdf_risk", [
    uk("Файл схожий на скан або image-only документ", "The file may be a scan or image", "Файл схожий на скан або зображення без текстового шару"),
    uk("З файлу витягнуто занадто мало тексту для повноцінного ATS аналізу.", "Too little text could be extracted for a full ATS check.", "Удалося зчитати замало тексту для повної перевірки ATS."),
    uk("ATS може взагалі не прочитати резюме або пропустити більшість секцій і ключових слів.", "An ATS may fail to read the resume or miss most sections and keywords."),
    uk("Завантажте текстовий PDF, DOCX або TXT", "Upload a text-based PDF, DOCX or TXT file", "Завантажте PDF із текстовим шаром, DOCX або TXT"),
    uk("Експортуйте резюме з редактора документів, а не з картинки або скану.", "Export the resume from a document editor rather than an image or a scan."),
    uk("Збережіть файл з Google Docs, Word або Notion у PDF/DOCX.", "Save the file as a PDF or DOCX from Google Docs, Word or Notion."),
  ]],
  ["missing_name", [
    en("Missing candidate name", "Не вказано ім’я або прізвище"),
    en("First name or last name is empty in Personal Information.", "В особистих даних не заповнено поле імені або прізвища."),
    en("ATS and recruiters need a clear candidate identity at the top of the resume.", "Щоб ATS і рекрутери могли визначити, кому належить резюме, укажіть ім’я та прізвище на початку."),
    en("Fill in first and last name", "Заповніть ім’я та прізвище"),
    en("Add complete first and last name in Personal Information.", "В особистих даних укажіть повне ім’я та прізвище."),
  ]],
  ["missing_job_title", [
    en("Missing main job title", "Не вказано бажану посаду"),
    en("The target QA title is not set.", "Не вказано, на яку посаду в QA ви претендуєте."),
    en("ATS has less context about the role this resume targets.", "Системі ATS складніше визначити, для якої посади підготовлено резюме."),
    en("Add a target QA title", "Укажіть бажану посаду в QA"),
    en("Set the main role under the candidate name.", "Під іменем і прізвищем укажіть бажану посаду."),
    en("Manual QA Engineer", "Інженер із ручного тестування"),
  ]],
  ["missing_email", [
    en("Missing valid email", "Не вказано коректну електронну адресу"),
    en("Email is empty or not in a valid format.", "Електронну адресу не вказано або її формат некоректний."),
    en("Recruiters cannot contact the candidate directly.", "Рекрутери не зможуть зв’язатися з вами електронною поштою."),
    en("Add a valid email", "Укажіть коректну електронну адресу"),
    en("Use a standard email address format in Personal Information.", "В особистих даних укажіть електронну адресу у стандартному форматі."),
    en("email@example.com", "email@example.com"),
  ]],
  ["missing_phone", [
    en("Missing valid phone", "Не вказано коректний номер телефону"),
    en("Phone number is empty or not in a readable format.", "Номер телефону відсутній або його не вдалося розпізнати."),
    en("ATS and recruiters may treat the contact block as incomplete.", "Система ATS і рекрутери можуть вважати контактні дані неповними."),
    en("Add a readable phone number", "Укажіть номер телефону у стандартному форматі"),
    en("Use a phone number with country code or standard formatting.", "Укажіть номер телефону з кодом країни або скористайтеся стандартним форматом."),
    en("+380 XX XXX XX XX", "+380 XX XXX XX XX"),
  ]],
  ["missing_location", [
    en("Missing location", "Не вказано місце перебування"),
    en("Location field is empty.", "Поле місця перебування порожнє."),
    en("Many job boards and ATS filters use location as a relevance signal.", "Сайти вакансій та ATS часто враховують місце перебування під час добору кандидатів."),
    en("Add current location", "Укажіть поточне місце перебування"),
    en("Fill in city and country or another recruiter-friendly location.", "Укажіть місто й країну або іншу зрозумілу рекрутеру назву місцевості."),
    en("Odesa, Ukraine", "Одеса, Україна"),
  ]],
  ["summary_too_short", [
    en("Summary is too short", "Професійний опис закороткий"),
    en("The summary does not yet provide enough ATS context.", "У професійному описі замало інформації для ATS."),
    en("Too little domain and keyword coverage reduces match quality.", "Брак галузевих термінів і ключових слів може знизити точність зіставлення з вакансією."),
    en("Expand the summary slightly", "Доповніть професійний опис"),
    en("Add testing domains, tools, and collaboration context without generic filler.", "Конкретизуйте, що ви тестували, якими інструментами користувалися та з ким співпрацювали."),
    en("Manual QA Engineer with experience in web and API testing, bug reporting, regression testing, and team collaboration.", "Інженер із ручного тестування з досвідом перевірки вебсайтів та API, підготовки звітів про помилки, регресійного тестування й командної роботи."),
  ]],
  ["summary_too_long", [
    en("Summary is too long", "Професійний опис задовгий"),
    en("The summary is longer than a compact ATS-friendly intro.", "Вступ до резюме довший за рекомендований для ATS."),
    en("An oversized summary pushes more relevant sections lower in the document.", "Через задовгий вступ важливіші розділи опиняються нижче в документі."),
    en("Trim the summary", "Скоротіть професійний опис"),
    en("Keep the summary focused on real QA experience and major tools.", "Зосередьтеся на фактичному досвіді в QA й основних інструментах."),
  ]],
  ["missing_skills", [
    en("Missing skills section", "Немає розділу «Навички»"),
    en("No grouped skills are present in the builder data.", "У конструкторі не заповнено жодної групи навичок."),
    en("ATS loses direct keyword coverage for tools, testing types, and processes.", "Системі ATS бракує ключових слів про інструменти, види тестування й процеси."),
    en("Add grouped QA skills", "Згрупуйте навички з QA"),
    en("Populate Testing, Tools, Databases, Automation, Mobile, or Processes with real skills only.", "Укажіть лише реальні навички за напрямами: тестування, інструменти, бази даних, автоматизація, мобільні застосунки та процеси."),
    en("Testing: Functional Testing, Regression Testing, API Testing", "Тестування: функціональне, регресійне, тестування API"),
  ]],
  ["missing_experience", [
    en("Missing work experience", "Не вказано досвід роботи"),
    en("No work experience entries are present.", "Немає жодного запису про досвід роботи."),
    en("ATS cannot evaluate relevance without role history.", "Без інформації про попередні посади ATS не може оцінити відповідність вакансії."),
    en("Add at least one role", "Укажіть хоча б одну посаду"),
    en("Create at least one work experience block with dates and bullets.", "Додайте хоча б одне місце роботи, укажіть дати й опишіть досвід за пунктами."),
  ]],
  ["not_enough_bullets", [
    en("Work experience needs more bullets", "В описі досвіду замало пунктів"),
    en("Some roles have too few outcome or responsibility bullets.", "Для деяких посад бракує прикладів обов’язків або результатів."),
    en("ATS gets less evidence for tools, tasks, and QA scope.", "Системі ATS бракує прикладів використання інструментів, виконаних завдань та обсягу роботи в QA."),
    en("Add more concrete bullets", "Додайте конкретні приклади"),
    en("Aim for at least 2 to 4 concise bullets per relevant QA role.", "Опишіть кожну доречну посаду в QA у 2–4 коротких пунктах.", "Aim for 2–4 concise bullets per relevant QA role."),
    en("Executed regression testing for web releases and reported defects in Jira.", "Проводив регресійне тестування вебзастосунку перед релізами та реєстрував дефекти в Jira."),
  ]],
  ["bullets_too_short", [
    en("Some bullets are too short", "Деякі пункти закороткі"),
    en("Several experience bullets are too short to communicate meaningful QA work.", "Кілька пунктів не дають змоги зрозуміти, що саме ви робили в QA."),
    en("Short bullets often miss keywords, tools, or outcomes.", "У коротких пунктах часто бракує ключових слів, назв інструментів або результатів."),
    en("Expand short bullets", "Доповніть короткі пункти"),
    en("Mention the testing type, tool, and action taken in each bullet.", "У кожному пункті назвіть вид тестування, інструмент і виконану дію."),
    en("Validated API responses in Postman and documented issues with clear reproduction steps.", "Перевіряв відповіді API в Postman і документував помилки з чіткими кроками відтворення."),
  ]],
  ["missing_experience_dates", [
    en("Missing work experience dates", "Не вказано дати роботи"),
    en("One or more experience entries have incomplete dates.", "Дати для одного або кількох місць роботи вказано не повністю."),
    en("ATS and recruiters rely on readable chronology.", "Системі ATS і рекрутерам важлива зрозуміла послідовність місць роботи."),
    en("Complete role dates", "Заповніть дати роботи"),
    en("Add at least a start date and either an end date or Current role flag.", "Укажіть дату початку та дату завершення або позначте, що працюєте тут досі."),
    // Keep the date literals accepted by the ATS parser, even in Ukrainian UI.
    en("Jan 2024 - Present", "Jan 2024 – Present"),
  ]],
  ["missing_education", [
    en("Missing education section", "Немає розділу «Освіта»"),
    en("No education entries are present.", "Немає жодного запису про освіту."),
    en("The resume misses one of the ATS-expected core sections.", "У резюме бракує одного з основних розділів, які шукає ATS."),
    en("Add education", "Додайте інформацію про освіту"),
    en("Create at least one education record with institution and years if available.", "Додайте хоча б один запис про навчальний заклад і, якщо можливо, укажіть роки навчання."),
  ]],
  ["missing_education_years", [
    en("Education years are incomplete", "Роки навчання вказано не повністю"),
    en("Some education entries do not include any year context.", "У деяких записах про освіту немає років навчання."),
    en("Chronology becomes less clear.", "Складніше зрозуміти послідовність навчання."),
    en("Add study years", "Додайте роки навчання"),
    en("Fill at least one year field where possible.", "Якщо можливо, укажіть хоча б рік початку або завершення навчання."),
    en("2020 - 2024", "2020 – 2024"),
  ]],
  ["title_positioning_conflict", [
    uk("Конфлікт заголовка посади та реального профілю", "The job title does not reflect your experience", "Назва посади не відображає досвід"),
    uk("У заголовку вказано Manual QA, хоча досвід містить автоматизацію та роль QA Tech Lead.", "The headline says Manual QA, but the resume also includes automation and QA Tech Lead experience."),
    uk("ATS-фільтри на автоматизацію або Senior Full-Stack QA можуть відсіяти резюме.", "The resume may not pass filters for automation or senior full-stack QA roles."),
    uk("Узгодьте заголовок із цільовою роллю", "Align the headline with your target role"),
    uk("Оновіть тайтл так, щоб він відображав і мануальний, і automation/AI досвід.", "Include manual testing and automation in the title. Mention AI only if it reflects your experience.", "Відобразіть у заголовку досвід ручного тестування й автоматизації. Згадуйте ШІ, лише якщо справді працювали з ним."),
    en("Senior QA Engineer (Manual & AI-Assisted Automation)", "Старший інженер з якості (ручне тестування й автоматизація за допомогою ШІ)"),
  ]],
  ["dot_numeric_dates", [
    uk("Формат дат MM.YYYY погіршує парсинг ATS", "An ATS may misread dates in MM.YYYY format", "Система ATS може неправильно розпізнати дати у форматі ММ.РРРР"),
    uk("Використання дат із крапкою (наприклад 06.2026) погано розпізнається західними ATS-парсерами.", "Some ATS tools may misread dates with a period, such as 06.2026.", "Деякі системи ATS можуть неправильно зчитати дати з крапкою, наприклад 06.2026."),
    uk("ATS може некоректно порахувати тривалість комерційного стажу.", "An ATS may calculate your professional experience incorrectly."),
    uk("Перейдіть на формат Mon YYYY – Mon YYYY", "Use month names and years", "Указуйте назву місяця й рік"),
    uk("Замініть числові дати з крапкою на стандартний текстовий місяць і рік.", "Replace numeric dates with a month name and year.", "Замість числової дати з крапкою вкажіть назву місяця та рік."),
    en("Jun 2026 – Present", "Jun 2026 – Present"),
  ]],
  ["employment_type_in_title", [
    uk("Тип зайнятості (/ Full time, / Part time) у назві посади", "Employment type included in a job title", "Тип зайнятості в назві посади"),
    uk("Символ «/» та тип зайнятості всередині поля Position заважають ATS нормалізувати назву ролі.", "A slash and an employment type in the job title can make it harder for an ATS to recognize the role.", "Скісна риска й тип зайнятості в полі посади заважають ATS розпізнати її назву."),
    uk("Знижується точність співставлення тайтлу з вакансіями.", "This can reduce the accuracy of job title matching.", "Знижується точність зіставлення назви посади з вакансіями."),
    uk("Очистьте назви посад", "Simplify job titles", "Спростіть назви посад"),
    uk("Пишіть чистий тайтл (Senior QA Engineer) без `/ Full time` чи `/ Part time`.", "Use the job title alone, for example “Senior QA Engineer”, without “/ Full time” or “/ Part time”.", "Укажіть лише назву посади, наприклад «Senior QA Engineer», без «/ Full time» чи «/ Part time»."),
    en("Senior QA Engineer", "Старший інженер з якості"),
  ]],
  ["bloated_skills_list", [
    uk("Перевантажена секція Skills", "The skills list is too long", "Задовгий перелік навичок"),
    [/^У секції Skills вказано (\d+) пунктів — це розмиває фокус резюме\.$/,
      "Skills listed: $1. A long list makes it harder to spot your strongest skills.", "Кількість навичок: $1. У довгому переліку складніше помітити найсильніші навички."],
    uk("Рекрутеру важко швидко виділити ваш ключовий стек.", "Recruiters may struggle to identify your core technologies."),
    uk("Скоротіть Skills до 25–40 ключових хард-скілів", "Keep 25–40 key technical skills", "Залиште 25–40 ключових технічних навичок"),
    uk("Приберіть загальні софт-скіли та зайві таск-трекери, залиште релевантні інструменти.", "Remove generic soft skills and unnecessary task trackers. Keep the tools relevant to the role.", "Приберіть загальні особисті якості й зайві системи керування завданнями. Залиште інструменти, доречні для посади."),
  ]],
  ["low_keyword_coverage", [
    en("Low QA keyword coverage", "Замало ключових слів для QA"),
    en("The builder data currently contains too few common QA ATS keywords.", "У конструкторі вказано замало ключових слів, які ATS шукає в резюме фахівців із QA."),
    en("The resume may underperform for QA vacancy matching.", "Оцінка відповідності резюме вакансіям у QA може бути заниженою."),
    en("Add true QA keywords", "Додайте ключові слова з власного досвіду в QA"),
    en("Expand skills, summary, and experience only with technologies and testing types you actually used.", "Доповніть навички, професійний опис і досвід лише технологіями й видами тестування, які ви справді використовували."),
    en("API Testing, Postman, SQL, Regression Testing, Jira", "Тестування API, Postman, SQL, регресійне тестування, Jira"),
  ]],
]);

const typoSamples: Phrase[] = [
  [/^Повторювана пунктуація \((,,|;;|\.\.)\)$/, "Repeated punctuation ($1)", "Подвійні розділові знаки ($1)"],
  uk("Регістр «IOS» замість «iOS»", "Capitalization: “IOS” instead of “iOS”"),
  uk("Описка «Freelanshunt» замість «Freelancehunt»", "Typo: “Freelanshunt” instead of “Freelancehunt”"),
  [/^Непослідовні крапки в кінці булітів \((\d+) без крапки із (\d+)\)$/,
    "Inconsistent bullet punctuation ($1 of $2 without a final period)", "Різне оформлення пунктів ($1 із $2 без крапки в кінці)"],
];

function knownTypoSamples(value: string) {
  if (!value?.endsWith(".")) return null;
  const parts = value.slice(0, -1).split("; ");
  return parts.every(part => findPhrase(part, typoSamples)) ? parts : null;
}

function localizeTypoDescription(value: string, language: Language) {
  const parts = knownTypoSamples(value);
  if (!parts) return value;
  return parts.map(part => translate(part, typoSamples, language)).join("; ") + ".";
}

function localizeAnalysis(analysis: AtsAnalysis, language: Language): AtsAnalysis {
  return {
    ...analysis,
    categories: analysis.categories.map(category => ({
      ...category,
      label: translate(category.label, categories.get(category.id), language),
    })),
    checks: analysis.checks.map(check => {
      const phrases = checks.get(check.id);
      return {
        ...check,
        label: translate(check.label, phrases, language),
        message: translate(check.message, phrases, language),
        recommendation: check.recommendation
          ? translate(check.recommendation, phrases, language)
          : check.recommendation,
      };
    }),
  };
}

// Never ship a personal-looking sample address as client copy. Match only the
// system-generated example for this rule, never an email extracted from a CV.
function isSampleEmail(item: AtsImprovement) {
  return item.issueCode === "unprofessional_email" && item.example
    && findPhrase(item.howToFix, issues.get(item.issueCode))
    && /^[^\s@]+@[^\s@]+$/.test(item.example);
}

function hasOriginalBuilderFeedback(saved: AtsCheckResult) {
  return saved.improvements.some(item => {
    const phrases = issues.get(item.issueCode);
    const issue = saved.issues.find(candidate => candidate.code === item.issueCode);
    if (!findPhrase(issue?.title ?? item.title, phrases) || !findPhrase(item.howToFix, phrases)) return true;
    if (issue?.description && !findPhrase(issue.description, phrases)
      && !(issue.code === "typos_and_punctuation" && knownTypoSamples(issue.description))) return true;
    // A demonstrated name is a name, not translatable prose.
    return Boolean(item.example && item.issueCode !== "missing_name"
      && !isSampleEmail(item) && !findPhrase(item.example, phrases));
  });
}

// Only displayed feedback is relevant to the fallback notice. Never inspect
// raw resume text, AI suggestions, file names, skills, or personal details.
export function hasOriginalAtsFeedback(
  saved: AtsCheckResult,
  { mode = "upload" }: { mode?: "upload" | "builder" } = {},
): boolean {
  const originalIssues = mode === "builder"
    ? hasOriginalBuilderFeedback(saved)
    : saved.issues.slice(0, 4).some(item => !findPhrase(item.title, issues.get(item.code)))
      || saved.improvements.slice(0, 3).some(item => !findPhrase(item.title, issues.get(item.issueCode)));
  return originalIssues || !findPhrase(saved.summary, summaries)
    || saved.goodPoints.some(item => !findPhrase(item, strengths))
    || saved.analysis.checks.some(item => {
      const phrases = checks.get(item.id);
      return !findPhrase(item.label, phrases) || !findPhrase(item.message, phrases)
        || Boolean(item.recommendation && !findPhrase(item.recommendation, phrases));
    });
}

// Always project from the unmodified result, including after a language switch.
// This view is for display only. It must not become a new cache entry or AI input.
export function localizeAtsFeedback(saved: AtsCheckResult, language: Language): AtsCheckResult {
  const analysis = localizeAnalysis(saved.analysis, language);
  const preview = saved.parsedDataPreview;
  return {
    ...saved,
    summary: translate(saved.summary, summaries, language),
    goodPoints: saved.goodPoints.map(item => translate(item, strengths, language)),
    issues: saved.issues.map(item => {
      const phrases = issues.get(item.code);
      return {
        ...item,
        title: translate(item.title, phrases, language),
        description: item.code === "typos_and_punctuation"
          ? localizeTypoDescription(item.description, language)
          : translate(item.description, phrases, language),
        impact: translate(item.impact, phrases, language),
      };
    }),
    improvements: saved.improvements.map(item => {
      const phrases = issues.get(item.issueCode);
      return {
        ...item,
        title: translate(item.title, phrases, language),
        howToFix: translate(item.howToFix, phrases, language),
        example: isSampleEmail(item)
          ? "firstname.lastname@example.com"
          : item.example ? translate(item.example, phrases, language) : item.example,
      };
    }),
    analysis,
    parsedDataPreview: preview.analysis ? {
      ...preview,
      analysis: preview.analysis === saved.analysis ? analysis : localizeAnalysis(preview.analysis, language),
    } : preview,
  };
}
