import type { HrUserCase } from "./cases";
import { routeHrSkills, type HrActiveSkill, type HrSeniorityLevel } from "./hr-skills";
import { sqlTrainerExercises } from "../sql-trainer/exercises";

export interface HrInterviewPrep {
  version: string;
  topics: { key: string; label: string; jobEvidence: string; knowledgeHref: string }[];
  sqlExercises: { id: string; title: string; href: string; reason: string }[];
  technicalQuestions: { question: string; jobEvidence: string }[];
  behavioralQuestions: { question: string; caseHints: { id: string; title: string; action: string; result: string }[] }[];
  checklist: string[];
  activeSkills?: HrActiveSkill[];
  detectedSeniority?: HrSeniorityLevel;
  followUpProbes?: string[];
  warnings: string[];
}
const VERSION = "hr-interview-prep-v2";
type Text = [string, string];
type Topic = { key: string; label: Text; pattern: RegExp; category: string; questions: Text[] };
const topics: Topic[] = [
  { key: "api", label: ["Тестування API", "API testing"], pattern: /\b(?:apis?|postman|graphql|swagger)\b|тестування інтерфейсів/iu, category: "api_testing", questions: [
    ["Як ви визначите очікуваний результат перевірки API, якщо документація неповна?", "How would you establish the expected API response when documentation is incomplete?"],
    ["Як відтворити розбіжність у відповіді API та передати розробнику достатньо даних?", "How would you reproduce an API response mismatch and give a developer enough evidence?"],
    ["Які негативні сценарії ви перевірите для вхідних даних API?", "Which negative scenarios would you test for API input data?"],
    ["Як повторно перевірити виправлення API, не пропустивши пов’язані сценарії?", "How would you retest an API fix without missing related scenarios?"],
    ["Як відокремити проблему тестових даних від дефекту логіки API?", "How would you distinguish a test-data issue from an API logic defect?"],
  ] },
  { key: "http", label: ["HTTP та протоколи", "HTTP and protocols"], pattern: /\b(?:https?|rest(?:ful)?|status codes?|cookies?|sessions?)\b|коди відповід|статус.код|сесій|автентифікац/iu, category: "http_rest", questions: [
    ["Як перевірити відповідність коду HTTP та фактичного результату операції?", "How would you check that an HTTP status code matches the actual operation result?"],
    ["Як дослідити запит і відповідь, коли клієнт та сервер показують різні результати?", "How would you inspect a request and response when client and server results differ?"],
    ["Що потрібно уточнити про повторні запити, перш ніж перевіряти їхню безпечність?", "What would you clarify about repeated requests before testing their safety?"],
    ["Як перевірити поведінку системи після завершення сесії користувача?", "How would you test system behavior after a user session expires?"],
    ["Як відрізнити мережеву помилку від помилки серверної логіки?", "How would you distinguish a network failure from a server logic defect?"],
  ] },
  { key: "sql", label: ["SQL та дані", "SQL and data"], pattern: /\bsql\b|\b(?:postgres(?:ql)?|mysql|sqlite|rdbms|relational databases?|databases?|db)\b|баз(?:а|и|у|ою|ами|ах)? даних|\bбд\b/iu, category: "sql", questions: [
    ["Як ви перевірите, що збережені дані відповідають результату операції в застосунку?", "How would you verify that stored data matches an operation result in the application?"],
    ["Як перевірити зв’язки між записами й знайти відсутні пов’язані дані?", "How would you check record relationships and find missing related data?"],
    ["Як перевірити підсумковий показник і не врахувати дублікати двічі?", "How would you verify an aggregate result without counting duplicates twice?"],
    ["Як ви підготуєте тестові дані для перевірки порожніх та граничних значень?", "How would you prepare test data for empty values and boundary cases?"],
    ["Як безпечно перевірити дані, не змінюючи робочу базу?", "How would you inspect data safely without changing the production database?"],
  ] },
  { key: "mobile", label: ["Мобільне тестування", "Mobile testing"], pattern: /\b(?:mobile|android|ios|flutter|appium)\b|мобільн/iu, category: "mobile_testing", questions: [
    ["Як ви оберете пристрої та версії системи для перевірки мобільного застосунку?", "How would you select devices and OS versions for testing a mobile application?"],
    ["Які сценарії перевірите після втрати мережі та відновлення з’єднання?", "Which scenarios would you test after losing and restoring connectivity?"],
    ["Як ви перевірите повернення застосунку з фонового режиму?", "How would you test an application returning from the background?"],
    ["Які дані додасте до мобільного дефекту для стабільного відтворення?", "What evidence would you include to make a mobile defect reproducible?"],
    ["Як відокремите проблему клієнта від проблеми серверної частини?", "How would you distinguish a client issue from a backend issue?"],
  ] },
  { key: "web", label: ["Вебтестування", "Web testing"], pattern: /\b(?:web|browser|html|css|javascript|devtools|cross.browser)\b|веб|браузер/iu, category: "web_testing", questions: [
    ["Як ви побудуєте перевірку критичного сценарію у різних браузерах?", "How would you test a critical workflow across browsers?"],
    ["Які дані з інструментів браузера допоможуть локалізувати дефект?", "Which browser developer-tool evidence would help localize a defect?"],
    ["Як перевірите форму на помилки введення й обробку відповіді сервера?", "How would you test form validation and server-response handling?"],
    ["Як перевірите відображення та доступність ключових елементів інтерфейсу?", "How would you check the rendering and accessibility of key UI elements?"],
    ["Як перевірите поведінку після оновлення сторінки або повернення назад?", "How would you test behavior after refreshing a page or navigating back?"],
  ] },
  { key: "automation", label: ["Автоматизація та інструменти", "Automation and tools"], pattern: /\b(?:automat\w*|selenium|playwright|cypress|ci[ /-]?cd|jenkins|pipeline)\b|автоматиз/iu, category: "automation_basics", questions: [
    ["Які перевірки ви автоматизуєте першими та як обґрунтуєте вибір?", "Which checks would you automate first, and how would you justify the choice?"],
    ["Як дослідите нестабільний автотест, перш ніж змінювати очікуваний результат?", "How would you investigate a flaky test before changing its expected result?"],
    ["Як відокремите дефект продукту від проблеми тестового середовища?", "How would you distinguish a product defect from a test-environment problem?"],
    ["Як оберете перевірки для швидкого зворотного зв’язку після зміни коду?", "How would you select checks that provide fast feedback after a code change?"],
    ["Яку інформацію повинен містити звіт про падіння автоматичної перевірки?", "What information should a failed automated-check report contain?"],
  ] },
  { key: "design", label: ["Тест-дизайн і документація", "Test design and documentation"], pattern: /\b(?:test cases?|test design|regression|functional testing|requirements? analysis|analy[sz](?:e|ing) requirements?|clarify requirements?|bug reports?|documentation|exploratory)\b|тест.кейс|тест.дизайн|регрес|аналіз\p{L}* вимог|уточн\p{L}* вимог|робот\p{L}* з вимог|документац|звіт\p{L}* про помил/iu, category: "manual_qa", questions: [
    ["Як ви перетворите вимогу на перевірювані сценарії та очікувані результати?", "How would you turn a requirement into testable scenarios and expected results?"],
    ["Як оберете регресійні перевірки, якщо часу на весь набір недостатньо?", "How would you choose regression checks when there is not enough time for the full suite?"],
    ["Як визначите граничні значення й негативні сценарії для нової функції?", "How would you identify boundary values and negative scenarios for a new feature?"],
    ["Що має бути у звіті про дефект, щоб інша людина могла його відтворити?", "What must a defect report contain so another person can reproduce the problem?"],
    ["Як ви перевірите неоднозначну вимогу перед початком тестування?", "How would you clarify an ambiguous requirement before starting testing?"],
  ] },
  { key: "process", label: ["Процеси та взаємодія", "Process and collaboration"], pattern: /\b(?:ownership|follow.up|proactiv\w*|autonom\w*|stakeholder|scrum|agile|prioriti\w*)\b|самостійн|проактив|взаємоді|комунікац|пріоритет|доведен/iu, category: "documentation", questions: [
    ["Як організуєте супровід дефекту від виявлення до перевірки виправлення?", "How would you follow a defect from discovery through fix verification?"],
    ["Як повідомите команді про ризик, коли даних ще недостатньо для остаточного висновку?", "How would you communicate a risk when the evidence is not yet conclusive?"],
    ["Як узгодите пріоритети перевірок із розробниками та відповідальним за продукт?", "How would you align testing priorities with developers and the product owner?"],
    ["Що уточните, якщо відповідальність за наступний крок не визначена?", "What would you clarify when ownership of the next step is unclear?"],
    ["Як поясните різницю між фактом дефекту та припущенням про його причину?", "How would you explain the difference between an observed defect and a suspected cause?"],
  ] },
  { key: "performance", label: ["Продуктивність і навантаження", "Performance and load testing"], pattern: /\b(?:jmeter|k6|gatling|locust|load testing|performance testing|stress testing|latency|throughput)\b|навантажувальн|продуктивн\p{L}* тестув/iu, category: "general", questions: [
    ["Як ви визначаєте профіль навантаження та цільові SLA перед запуском performance-тестів?", "How do you define a load profile and target SLAs before running performance tests?"],
    ["Як відрізните деградацію бази даних від вузького місця на рівні API або інфраструктури?", "How do you distinguish a database bottleneck from an API or infrastructure bottleneck under load?"],
    ["Які метрики (p95/p99, error rate, throughput) ви включаєте у звіт після навантажувального тестування?", "Which metrics (p95/p99, error rate, throughput) do you include in a load-testing report?"],
    ["Чим відрізняються load, stress та soak тести і коли кожен із них доцільний?", "How do load, stress, and soak tests differ, and when is each one appropriate?"],
    ["Як підготувати реалістичні тестові дані, щоб результати навантажувального тесту не спотворювалися кешем?", "How do you prepare realistic test data so load-test results are not skewed by caching?"],
  ] },
  { key: "ai_qa", label: ["AI-тестування та LLM", "AI-assisted QA and LLM testing"], pattern: /\b(?:llm|genai|generative ai|ai testing|ai-assisted|ai automation|rag|prompt|agentic|codex|mcp)\b|тестування ai|штучн\p{L}* інтелект/iu, category: "automation_basics", questions: [
    ["Як ви перевіряєте якість AI/LLM-функціональності, якщо відповіді моделі недетерміновані?", "How do you test AI/LLM functionality when model outputs are non-deterministic?"],
    ["Як ви використовуєте AI-інструменти в QA без ризику витоку конфіденційних даних чи вигаданих тест-кейсів?", "How do you use AI tools in QA without leaking sensitive data or introducing hallucinated test cases?"],
    ["Які критерії (evals) ви закладете для перевірки регресії після оновлення промпту або моделі?", "What evaluation criteria (evals) would you define to catch regressions after a prompt or model change?"],
    ["Як перевірити коректність обробки галюцинацій, таймаутів і fallback-сценаріїв у AI-фічі?", "How would you verify hallucination guardrails, timeouts, and fallback flows in an AI feature?"],
    ["Які задачі QA доцільно прискорювати через AI, а де потрібна сувора ручна верифікація?", "Which QA tasks benefit most from AI acceleration, and where is strict human verification required?"],
  ] },
  { key: "security", label: ["Безпека та права доступу", "Security and access testing"], pattern: /\b(?:owasp|security testing|rbac|oauth|jwt|xss|csrf|sql injection|appsec|gdpr)\b|тестування безпек|прав\p{L}* доступ/iu, category: "general", questions: [
    ["Як ви перевіряєте коректність прав доступу (RBAC) та ізоляцію даних між ролями чи акаунтами?", "How do you test role-based access control (RBAC) and data isolation across accounts?"],
    ["Які базові перевірки безпеки вхідних даних та автентифікації ви проводите перед релізом?", "What baseline input-validation and authentication security checks do you run before release?"],
    ["Як перевірити, що чутливі дані не потрапляють у логи, URL або клієнтську відповідь API?", "How do you verify that sensitive data does not leak into logs, URLs, or client API responses?"],
    ["Як ви протестуєте завершення сесії, оновлення токенів та захист від повторного використання запиту?", "How would you test session expiration, token refresh, and replay protection?"],
    ["Як оцінити пріоритет і задокументувати виявлену вразливість для розробників?", "How do you assess severity and report a discovered security issue to developers?"],
  ] },
];
function evidenceFor(text: string, pattern: RegExp) {
  for (const line of text.split(/\r?\n/).map(line => line.trim()).filter(Boolean)) {
    if (/^(?:[#*_ ]*)(?:requirements|responsibilities|qualifications|skills|experience|nice to have|вимоги|обов['’]язки|навички|досвід)(?:[*_ ]*)(?::)?$/iu.test(line)) continue;
    const flags = pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`;
    for (const match of line.matchAll(new RegExp(pattern.source, flags))) {
      const before = line.slice(Math.max(0, match.index! - 60), match.index).split(/[.;!?]/).at(-1) ?? "";
      const after = line.slice(match.index! + match[0].length, match.index! + match[0].length + 35);
      if (/(?:\b(?:no|without|not|never|don.t|doesn.t)\b|(?:^|\s)(?:без|не))\s+(?!(?:only|лише)\b)(?:[\p{L}-]+\s+){0,4}$/iu.test(before) || /^\s+(?:is |are )?(?:not required|not needed|не (?:є )?(?:потріб|вимага|обов))/iu.test(after)) continue;
      return line.slice(Math.max(0, match.index! - 70), Math.min(line.length, match.index! + match[0].length + 240));
    }
  }
  return null;
}
function caseHints(cases: HrUserCase[], patterns: RegExp[]) {
  return cases.map(item => ({ item, score: patterns.reduce((score, pattern) => score + (evidenceFor(`${item.action}\n${item.result}`, pattern) ? 1 : 0), 0) }))
    .filter(item => item.score > 0).sort((a, b) => b.score - a.score || a.item.id.localeCompare(b.item.id)).slice(0, 2)
    .map(({ item }) => ({ id: item.id, title: item.title, action: item.action, result: item.result }));
}
const exerciseLabels: Record<string, Text> = {
  "select-active-employees": ["Активні працівники", "Active employees"],
  "employees-with-departments": ["Працівники та відділи", "Employees and departments"],
  "employees-without-projects": ["Працівники без проєктів", "Employees without projects"],
  "employee-count-by-department": ["Кількість працівників за відділами", "Employee count by department"],
  "projects-with-member-count": ["Розміри команд проєктів", "Project team sizes"],
};
export function buildHrInterviewPrep(input: { description: string; title: string; language: "uk" | "en"; cases: HrUserCase[] }): HrInterviewPrep {
  const t = (value: Text) => value[input.language === "en" ? 1 : 0];
  const matched = topics.flatMap(topic => { const evidence = evidenceFor(input.description, topic.pattern); return evidence ? [{ topic, evidence }] : []; });
  const warnings = [t(["Це план практики за текстом вакансії, а не відома програма співбесіди чи прогноз запитань роботодавця.", "This is a practice plan based on the job text, not a known interview agenda or a prediction of employer questions."])];
  const sqlEvidence = matched.find(item => item.topic.key === "sql");
  const explicitSql = evidenceFor(input.description, /\bsql\b|\b(?:postgres(?:ql)?|mysql|sqlite|rdbms|relational databases?)\b|реляційн\p{L}* баз/iu);
  const noSqlOnly = /\b(?:nosql|mongodb|redis|dynamodb)\b/i.test(input.description) && !explicitSql;
  const sqlExercises: HrInterviewPrep["sqlExercises"] = [];
  if (sqlEvidence && !noSqlOnly) {
    const joins = evidenceFor(input.description, /\b(?:joins?|inner join|left join)\b|об['’]єднан\p{L}* таблиц/iu);
    const groups = evidenceFor(input.description, /\b(?:group by|aggregat\w*|having)\b|агрегац|групуван/iu);
    const ids = joins && groups ? ["projects-with-member-count", "employees-without-projects", "employee-count-by-department"] : joins ? ["employees-with-departments", "employees-without-projects", "select-active-employees"] : groups ? ["employee-count-by-department", "projects-with-member-count", "select-active-employees"] : ["select-active-employees", "employees-with-departments", "employee-count-by-department"];
    for (const id of ids) {
      const actual = sqlTrainerExercises.find(item => item.id === id);
      if (!actual) continue;
      sqlExercises.push({ id: actual.id, title: t(exerciseLabels[actual.id]), href: `/sql-trainer?exercise=${encodeURIComponent(actual.id)}`, reason: t(/\bJOIN\b/i.test(actual.expectedQuery) && /\bGROUP BY\b/i.test(actual.expectedQuery) ? ["Практика з’єднання таблиць і підрахунку груп на навчальних даних.", "Practice table joins and grouped counts on training data."] : /\bJOIN\b/i.test(actual.expectedQuery) ? ["Практика зв’язків між записами на навчальних даних.", "Practice relationships between records on training data."] : /\bGROUP BY\b/i.test(actual.expectedQuery) ? ["Практика групування й підрахунків на навчальних даних.", "Practice grouping and counts on training data."] : ["Повторіть вибір колонок і фільтрацію перед складнішими запитами.", "Review selecting columns and filtering before more complex queries."]) });
    }
    if (!explicitSql) warnings.push(t(["Робота з базою даних не підтверджує використання SQL. Уточніть тип бази; задачі SQL тут — додаткова практика реляційних запитів.", "Database work does not establish that SQL is used. Clarify the database type; these SQL tasks are optional relational-query practice."]));
  }
  if (noSqlOnly && sqlEvidence) warnings.push(t(["Згадка нереляційної бази не означає вимогу SQL; задачі SQL не додано.", "A nonrelational database mention does not establish an SQL requirement; no SQL exercises were added."]));
  const fallbackEvidence = input.description.split(/\r?\n/).find(line => line.trim())?.trim().slice(0, 310) || input.title.trim().slice(0, 310);
  const generic: Text[] = [
    ["Які основні результати роботи очікуються від цієї ролі? Підготуйте уточнення для роботодавця.", "What outcomes are expected from this role? Prepare clarifying questions for the employer."],
    ["Які критичні сценарії продукту та критерії готовності потрібно уточнити?", "Which critical product workflows and acceptance criteria need clarification?"],
    ["Які інструменти й середовища команда використовує на практиці? Не припускайте стек без підтвердження.", "Which tools and environments does the team actually use? Do not assume an unconfirmed stack."],
    ["Як узгоджується очікуваний результат перевірки, якщо опис вимоги неоднозначний?", "How is an expected test result agreed when a requirement is ambiguous?"],
    ["Як команда фіксує ризики та перевіряє виправлення? Уточніть фактичний процес.", "How does the team record risks and verify fixes? Clarify the actual process."],
  ];
  const technicalQuestions: HrInterviewPrep["technicalQuestions"] = [];
  if (matched.length) {
    for (let round = 0; technicalQuestions.length < 5; round++) {
      for (const item of matched) { technicalQuestions.push({ question: t(item.topic.questions[round]), jobEvidence: item.evidence }); if (technicalQuestions.length === 5) break; }
    }
  } else {
    warnings.push(t(["У тексті не розпізнано технічного стеку. Спершу уточніть вимоги; наведені питання є загальними.", "No technical stack was recognized in the text. Clarify requirements first; the questions below are general."]));
    technicalQuestions.push(...generic.map(question => ({ question: t(question), jobEvidence: fallbackEvidence })));
  }
  const topicPattern = matched.map(item => item.topic.pattern);
  const behavioralQuestions = [
    { question: t(["Підготуйте реальний приклад роботи з неповною вимогою: що саме уточнили, зробили особисто й отримали в результаті?", "Prepare a real example of an incomplete requirement: what did you clarify, personally do, and observe afterward?"]), patterns: [...topicPattern, /вимог|уточн|requirements?|clarif|expected/iu] },
    { question: t(["Підготуйте реальний приклад супроводу проблеми до перевірки результату. Де завершувалася саме ваша відповідальність?", "Prepare a real example of following a problem through verification. Where did your own responsibility end?"]), patterns: [...topicPattern, /retest|follow.up|verified|corrected|повторн|виправ|перевір/iu] },
    { question: t(["Підготуйте реальний приклад розбіжності щодо пріоритету або рішення. Як ви пояснили факти й узгодили наступний крок?", "Prepare a real disagreement about a priority or decision. How did you explain the evidence and agree the next step?"]), patterns: [/prioriti|disagree|communicat|discuss|пріоритет|незгод|узгод|комунікац|обговор/iu] },
  ].map(item => ({ question: item.question, caseHints: caseHints(input.cases, item.patterns) }));
  const checklist = [
    t(["Перечитайте опис вакансії та випишіть дві вимоги, які потрібно уточнити.", "Reread the job description and note two requirements that need clarification."]),
    t(["Дайте вголос короткі відповіді на п’ять питань нижче; відділяйте факти від припущень.", "Practice short spoken answers to the five questions below; separate evidence from assumptions."]),
    t(["Перегляньте знімок надісланого резюме й відповідей, якщо він є у картці відгуку.", "Review the submitted resume and answer snapshot if one is attached to this application."]),
    ...(sqlExercises.length ? [t(["Виконайте вибрані задачі SQL та поясніть, як перевірили результат запиту.", "Complete the selected SQL exercises and explain how you verified each query result."])] : []),
  ];
  if (!behavioralQuestions.some(item => item.caseHints.length)) checklist.push(t(["Додайте релевантний реальний кейс у Банк кейсів; приклад за вас не вигадується.", "Add a relevant real story to the case bank; an example will not be invented for you."]));
  else checklist.push(t(["Перевірте факти вибраних кейсів і підготуйте власну усну розповідь без доданих цифр чи обов’язків.", "Check the selected case facts and prepare your own spoken account without adding numbers or responsibilities."]));
  const routedSkills = routeHrSkills({ text: `${input.title}\n${input.description}`, workflow: "interview_prep", language: input.language, targetTitle: input.title });
  return { version: VERSION, topics: matched.map(({ topic, evidence }) => ({ key: topic.key, label: t(topic.key === "sql" && !explicitSql ? ["Робота з даними", "Data work"] : topic.label), jobEvidence: evidence, knowledgeHref: `/qa-knowledge-base?category=${encodeURIComponent(topic.key === "sql" && noSqlOnly ? "general" : topic.category)}` })), sqlExercises, technicalQuestions, behavioralQuestions, checklist, activeSkills: routedSkills.activeSkills, detectedSeniority: routedSkills.seniority, followUpProbes: routedSkills.interviewProbes, warnings };
}
