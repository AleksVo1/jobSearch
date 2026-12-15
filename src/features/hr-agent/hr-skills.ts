import type { HrAgentLanguage } from "./i18n";

export const HR_SKILLS_SOURCE = "tuanductran/hr-skills@1.0.1";

export type HrSkillCategory = "workflow" | "role";
export type HrSkillWorkflow = "xray" | "prescreen" | "tailor" | "resume_audit" | "interview_prep" | "general";
export type HrSeniorityLevel = "junior" | "middle" | "senior" | "lead_staff" | "unspecified";

export interface HrSkillDefinition {
  id: string;
  category: HrSkillCategory;
  titleUk: string;
  titleEn: string;
  summaryUk: string;
  summaryEn: string;
  triggers: RegExp[];
  promptGuidance: string;
  interviewProbes: { uk: string[]; en: string[] };
}

export interface HrActiveSkill {
  id: string;
  category: HrSkillCategory;
  title: string;
  reason: string;
}

export interface HrRoutedSkillsResult {
  source: string;
  seniority: HrSeniorityLevel;
  activeSkills: HrActiveSkill[];
  promptBlock: string;
  interviewProbes: string[];
}

export const HR_SKILLS_REGISTRY: readonly HrSkillDefinition[] = [
  {
    id: "hr-recruiting",
    category: "workflow",
    titleUk: "Рекрутинг і скринінг",
    titleEn: "Recruiting & Screening",
    summaryUk: "Оцінка реальних вимог, ризиків відсіву та якості позиціонування кандидата.",
    summaryEn: "Evaluates real hiring requirements, screening risks, and candidate positioning.",
    triggers: [/\brecruit|screening|hiring|candidate|pipeline|vacancy|вакансі|рекрут/iu],
    promptGuidance:
      "[hr-recruiting] Distinguish genuine role-critical competencies from generic boilerplate. Flag credential inflation (unnecessary years/degrees), separate observable candidate evidence from unverified assumptions, and focus positioning on concrete problem-solving relevant to the hiring team.",
    interviewProbes: {
      uk: [
        "Який саме результат цієї ролі очікує команда у перші 90 днів?",
        "Які навички є критичними з першого дня, а які можна добрати під час онбордингу?",
      ],
      en: [
        "What concrete outcomes does the team expect from this role in the first 90 days?",
        "Which requirements are day-one essentials versus skills that can be ramped up during onboarding?",
      ],
    },
  },
  {
    id: "hr-job-description",
    category: "workflow",
    titleUk: "Аналіз опису вакансії",
    titleEn: "Job Description Analysis",
    summaryUk: "Розділення must-have і nice-to-have, виявлення розмитих очікувань та прихованих потреб.",
    summaryEn: "Separates must-have from nice-to-have criteria and surfaces hidden role expectations.",
    triggers: [/\bjob description|requirements|responsibilities|nice to have|must have|вимоги|обов['’]язки/iu],
    promptGuidance:
      "[hr-job-description] Strictly separate must-have qualifications from preferred/nice-to-have items and routine responsibilities. Spot vague or overloaded requirements ('wear many hats', unrealistic tool lists) and turn them into concrete verification questions for the hiring manager.",
    interviewProbes: {
      uk: [
        "Як розподіляється час у ролі між основними задачами та суміжними обов’язками з опису?",
        "За якими вимірюваними критеріями оцінюватиметься успішне проходження випробувального терміну?",
      ],
      en: [
        "How is day-to-day time split between the core responsibilities listed in the job description?",
        "What measurable criteria define a successful probation period for this role?",
      ],
    },
  },
  {
    id: "hr-interviewing",
    category: "workflow",
    titleUk: "Структуроване інтерв’ю (STAR)",
    titleEn: "Structured Interviewing (STAR)",
    summaryUk: "Поведінкова структура STAR, особиста відповідальність, вимірюваний результат і уточнюючі питання.",
    summaryEn: "STAR behavioral structure, personal ownership, measurable outcomes, and follow-up probes.",
    triggers: [/\binterview|star|behavioral|behavioural|prescreen|співбесід|інтерв['’]ю|пре-скринінг/iu],
    promptGuidance:
      "[hr-interviewing] Structure behavioral answers with clear Situation, personal Action (distinguish 'I' from 'we'), and verifiable Result. Prioritize observable evidence, decision-making rationale, trade-offs, and lessons learned over vague claims or buzzwords.",
    interviewProbes: {
      uk: [
        "Яка частина рішення належала особисто вам, а що робила команда?",
        "Які альтернативи ви розглядали і чому обрали саме цей підхід?",
        "Що б ви зробили інакше, якби зіткнулися з цією ситуацією повторно?",
      ],
      en: [
        "Which part of the decision and execution was personally yours versus the wider team's?",
        "What alternatives did you consider, and why did you choose this approach?",
        "What would you do differently if you faced the same situation again?",
      ],
    },
  },
  {
    id: "hr-candidate-assessment",
    category: "workflow",
    titleUk: "Оцінка компетенцій і рубрики",
    titleEn: "Candidate Assessment & Rubrics",
    summaryUk: "Перевірка практичних доказів, робочих кейсів та поведінкових маркерів замість формальних ключових слів.",
    summaryEn: "Validates hands-on work evidence and behavioral anchors rather than keyword stuffing.",
    triggers: [/\bassessment|rubric|work sample|scorecard|test task|тестове|оцінка|компетенц/iu],
    promptGuidance:
      "[hr-candidate-assessment] Anchor evaluation to real on-the-job tasks and observable proof of execution. A bare tool keyword in a Skills list without action/context is weak evidence compared to a concrete work example.",
    interviewProbes: {
      uk: [
        "Наведіть конкретний приклад робочої задачі, де ця навичка безпосередньо вплинула на якість чи результат.",
        "Як ви перевіряєте, що обране рішення справді спрацювало в продакшені або перед релізом?",
      ],
      en: [
        "Walk through a real work task where this skill directly changed the quality or delivery outcome.",
        "How do you verify that your solution actually held up before release or in production?",
      ],
    },
  },
  {
    id: "hr-qa",
    category: "role",
    titleUk: "QA та інженерія якості",
    titleEn: "QA & Quality Engineering",
    summaryUk: "Сучасна QA-експертиза (2026): тест-дизайн, API/SQL, автоматизація, performance, CI/CD, AI-assisted QA та грейди.",
    summaryEn: "Modern QA (2026): test design, API/SQL, automation, performance, CI/CD, AI-assisted QA, and seniority bars.",
    triggers: [
      /\b(?:qa|sdet|quality assurance|quality engineer|manual qa|automation qa|test engineer|testing|playwright|cypress|selenium|selenide|appium|postman|swagger|restassured|testng|junit|qase|testrail|jmeter|k6|charles proxy|bug report|regression|exploratory|smoke testing|testRail|test cases|тестувальн|тестування|якост)\b/iu,
    ],
    promptGuidance:
      "[hr-qa] Apply 2026 Quality Engineering standards: evaluate risk-based test design (EP/BVA/pairwise/exploratory), API/contract & SQL data verification, defect prevention (shift-left), CI/CD quality gates, automation reliability (Playwright/Cypress/Selenium/Appium/RestAssured), performance/load testing (JMeter/k6), and AI-assisted QA workflows. Distinguish execution-level QA (Junior/Mid) from quality strategy, release confidence, cross-team ownership, and mentoring (Senior/Lead).",
    interviewProbes: {
      uk: [
        "Як ви визначаєте пріоритетність регресії, коли до релізу залишилося обмаль часу?",
        "Як ви локалізуєте причину дефекту між UI, API та базою даних перед створенням баг-репорту?",
        "Як ви зменшуєте нестабільність (flakiness) тестів або запобігаєте повторенню критичних дефектів?",
      ],
      en: [
        "How do you prioritize regression scope when release time is tight?",
        "How do you isolate whether a defect originates in the UI, API layer, or database before filing a bug report?",
        "How do you reduce test flakiness or prevent recurring critical defects from escaping to production?",
      ],
    },
  },
  {
    id: "hr-backend",
    category: "role",
    titleUk: "Backend-інженерія",
    titleEn: "Backend Engineering",
    summaryUk: "API-архітектура, бази даних, масштабованість, надійність і серверні системи.",
    summaryEn: "API design, databases, scalability, reliability, and server-side architecture.",
    triggers: [/\b(?:backend|back-end|microservices|nestjs|express|spring boot|django|fastapi|golang|golang|rust|postgresql|mysql|redis|kafka|rabbitmq|grpc|distributed systems|бекенд)\b/iu],
    promptGuidance:
      "[hr-backend] Evaluate API design (REST/GraphQL/gRPC), database modeling and query performance, error handling, idempotency, observability, and trade-offs in scalability and maintainability.",
    interviewProbes: {
      uk: [
        "Як ви діагностуєте вузькі місця у запитах до БД або повільних API-ендпоінтах?",
        "Як забезпечуєте зворотну сумісність контрактів API під час змін?",
      ],
      en: [
        "How do you diagnose bottlenecks in database queries or slow API endpoints?",
        "How do you maintain backward compatibility when evolving API contracts?",
      ],
    },
  },
  {
    id: "hr-frontend",
    category: "role",
    titleUk: "Frontend-інженерія",
    titleEn: "Frontend Engineering",
    summaryUk: "React/Next.js/Vue/Angular, TypeScript, продуктивність, доступність (a11y) і клієнтська архітектура.",
    summaryEn: "React/Next.js/Vue/Angular, TypeScript, web performance, accessibility, and UI architecture.",
    triggers: [/\b(?:frontend|front-end|react|next\.?js|vue|nuxt|angular|svelte|tailwind|webpack|vite|accessibility|wcag|web vitals|фронтенд)\b/iu],
    promptGuidance:
      "[hr-frontend] Evaluate component architecture, state management, TypeScript safety, browser performance (Core Web Vitals), accessibility (WCAG), and collaboration with design and backend APIs.",
    interviewProbes: {
      uk: [
        "Як ви виявляєте та усуваєте проблеми продуктивності рендерингу або доступності інтерфейсу?",
      ],
      en: [
        "How do you identify and resolve rendering performance or accessibility issues in production?",
      ],
    },
  },
  {
    id: "hr-mobile",
    category: "role",
    titleUk: "Мобільна розробка та тестування",
    titleEn: "Mobile Engineering & QA",
    summaryUk: "iOS/Android/Flutter/React Native, фрагментація пристроїв, мережеві умови та релізні цикли.",
    summaryEn: "iOS/Android/Flutter/React Native, device fragmentation, network conditions, and store releases.",
    triggers: [/\b(?:mobile|ios|android|flutter|react native|swift|kotlin|xcode|adb|testflight|firebase|appium|мобільн)\b/iu],
    promptGuidance:
      "[hr-mobile] Evaluate device/OS fragmentation strategy, offline/poor-network behavior, crash diagnostics (Firebase/Crashlytics, ADB/Xcode logs), app store release constraints, and native vs cross-platform trade-offs.",
    interviewProbes: {
      uk: [
        "Як ви формуєте матрицю пристроїв та ОС і перевіряєте поведінку при нестабільній мережі або перериваннях?",
      ],
      en: [
        "How do you choose your device/OS test matrix and handle poor network conditions or app interruptions?",
      ],
    },
  },
  {
    id: "hr-devops",
    category: "role",
    titleUk: "DevOps, CI/CD і хмарна інфраструктура",
    titleEn: "DevOps, CI/CD & Cloud",
    summaryUk: "Конвеєри CI/CD, Docker/Kubernetes, надійність, спостережуваність і IaC.",
    summaryEn: "CI/CD pipelines, Docker/Kubernetes, reliability, observability, and Infrastructure as Code.",
    triggers: [/\b(?:devops|sre|platform engineer|ci\/cd|github actions|gitlab ci|jenkins|docker|kubernetes|k8s|terraform|aws|gcp|azure|prometheus|grafana|observability)\b/iu],
    promptGuidance:
      "[hr-devops] Evaluate CI/CD pipeline reliability, containerization, infrastructure automation, deployment safety (rollback/canary), and observability (logs, metrics, traces).",
    interviewProbes: {
      uk: [
        "Як ви будуєте надійні quality gates та безпечний відкат (rollback) у CI/CD пайплайнах?",
      ],
      en: [
        "How do you design reliable quality gates and safe rollback paths in CI/CD pipelines?",
      ],
    },
  },
  {
    id: "hr-ai",
    category: "role",
    titleUk: "AI / LLM інженерія та тестування",
    titleEn: "AI / LLM Engineering & Evaluation",
    summaryUk: "LLM-системи, RAG, агентні пайплайни, оцінка якості (evals) і контроль галюцинацій.",
    summaryEn: "LLM apps, RAG, agentic workflows, systematic evals, and hallucination control.",
    triggers: [/\b(?:llm|generative ai|genai|rag|prompt engineering|ai agent|agentic|openai|anthropic|langchain|mcp|codex|ai-assisted|ai automation|machine learning|mlops|штучн\w+ інтелект)\b/iu],
    promptGuidance:
      "[hr-ai] Evaluate practical LLM/AI delivery beyond basic prompting: deterministic guardrails, evaluation datasets (evals), latency/cost trade-offs, hallucination mitigation, and human-in-the-loop quality checks.",
    interviewProbes: {
      uk: [
        "Як ви вимірюєте якість і стабільність AI/LLM-фіч, коли відповіді моделі недетерміновані?",
      ],
      en: [
        "How do you evaluate quality and prevent regressions in non-deterministic AI/LLM features?",
      ],
    },
  },
  {
    id: "hr-data",
    category: "role",
    titleUk: "Дані та аналітика",
    titleEn: "Data & Analytics",
    summaryUk: "SQL, якість даних, ETL/ELT пайплайни, метрики та валідація цілісності.",
    summaryEn: "SQL, data quality, ETL/ELT pipelines, metrics, and integrity validation.",
    triggers: [/\b(?:data engineer|data analyst|etl|elt|dbt|airflow|snowflake|bigquery|power bi|tableau|data warehouse|data quality|аналітик даних)\b/iu],
    promptGuidance:
      "[hr-data] Evaluate SQL fluency, schema/data integrity validation, pipeline observability, metric definitions, and handling edge cases like duplicates, nulls, and late-arriving data.",
    interviewProbes: {
      uk: [
        "Як ви перевіряєте цілісність даних і виявляєте аномалії в пайплайнах або звітах?",
      ],
      en: [
        "How do you validate data integrity and catch anomalies in pipelines or analytics outputs?",
      ],
    },
  },
  {
    id: "hr-product-management",
    category: "role",
    titleUk: "Продуктовий менеджмент",
    titleEn: "Product Management",
    summaryUk: "Discovery, пріоритезація, продуктові метрики та крос-функціональна взаємодія.",
    summaryEn: "Product discovery, prioritization, outcome metrics, and cross-functional execution.",
    triggers: [/\b(?:product manager|product owner|roadmap|discovery|backlog|a\/b testing|product metrics|retention|conversion|продакт)\b/iu],
    promptGuidance:
      "[hr-product-management] Evaluate problem framing, measurable product outcomes, prioritization trade-offs, stakeholder alignment, and validation of assumptions with user evidence.",
    interviewProbes: {
      uk: [
        "Як ви пріоритезуєте конкуруючі запити бізнесу та технічний борг?",
      ],
      en: [
        "How do you prioritize competing business requests against technical or quality debt?",
      ],
    },
  },
  {
    id: "hr-security",
    category: "role",
    titleUk: "Безпека та комплаєнс",
    titleEn: "Security & Compliance",
    summaryUk: "OWASP, автентифікація/авторизація, захист даних і базовий AppSec.",
    summaryEn: "OWASP, auth/authz, data protection, and practical AppSec hygiene.",
    triggers: [/\b(?:owasp|appsec|security testing|penetration|pentest|soc ?2|gdpr|hipaa|pci[- ]dss|oauth|jwt|rbac|xss|csrf|sql injection|інформаційн\w+ безпек)\b/iu],
    promptGuidance:
      "[hr-security] Evaluate practical security thinking: access control (auth/RBAC), input validation, sensitive data handling, and compliance boundaries relevant to the role.",
    interviewProbes: {
      uk: [
        "Які базові перевірки безпеки та прав доступу ви закладаєте перед релізом критичної функціональності?",
      ],
      en: [
        "What core security and access-control checks do you run before shipping sensitive functionality?",
      ],
    },
  },
  {
    id: "hr-ba",
    category: "role",
    titleUk: "Бізнес- та системний аналіз",
    titleEn: "Business & Systems Analysis",
    summaryUk: "Збір і декомпозиція вимог, BPMN/UML, інтеграційні контракти та узгодження зі стейкхолдерами.",
    summaryEn: "Requirements elicitation, BPMN/UML modeling, API contracts, and stakeholder alignment.",
    triggers: [/\b(?:business analyst|systems analyst|requirements elicitation|bpmn|uml|user stories|acceptance criteria|gap analysis|functional specification|бізнес[- ]аналіт|системн\w+ аналіт)\b/iu],
    promptGuidance:
      "[hr-ba] Evaluate requirements clarity, edge-case discovery, stakeholder conflict resolution, domain modeling (BPMN/UML/ERD), and measurable business impact of delivered specifications.",
    interviewProbes: {
      uk: [
        "Як ви узгоджуєте суперечливі вимоги між бізнес-стейкхолдерами та технічною командою?",
      ],
      en: [
        "How do you resolve conflicting requirements between business stakeholders and engineering?",
      ],
    },
  },
  {
    id: "hr-design",
    category: "role",
    titleUk: "UI/UX та продуктовий дизайн",
    titleEn: "UI/UX & Product Design",
    summaryUk: "Дослідження користувачів, дизайн-системи, Figma, прототипування, доступність і вплив на конверсію.",
    summaryEn: "User research, design systems, Figma, prototyping, accessibility, and measurable UX outcomes.",
    triggers: [/\b(?:product designer|ux designer|ui\/ux|ui designer|figma|design system|usability testing|wireframe|prototype|user research|information architecture|дизайнер інтерфейс|продуктов\w+ дизайн)\b/iu],
    promptGuidance:
      "[hr-design] Evaluate user research rigor, design-system scalability, developer handoff quality, accessibility (WCAG), and how design iterations impacted measurable user or product metrics.",
    interviewProbes: {
      uk: [
        "Як ви перевіряєте гіпотези дизайну до розробки і як доводите їхній вплив після релізу?",
      ],
      en: [
        "How do you validate design hypotheses before build and measure their impact after launch?",
      ],
    },
  },
  {
    id: "hr-fullstack",
    category: "role",
    titleUk: "Fullstack-розробка",
    titleEn: "Fullstack Engineering",
    summaryUk: "Наскрізна реалізація фіч від UI до БД, типізація контрактів, продуктивність і відповідальність за продакшен.",
    summaryEn: "End-to-end feature ownership from UI to database, API contracts, performance, and production reliability.",
    triggers: [/\b(?:fullstack|full-stack|full stack|next\.js|node\.js|typescript|prisma|drizzle|trpc|graphql|rest api)\b/iu],
    promptGuidance:
      "[hr-fullstack] Evaluate end-to-end delivery ownership across frontend, backend, and database layers, API contract safety, pragmatic architectural trade-offs, and production debugging.",
    interviewProbes: {
      uk: [
        "Опишіть фічу, яку ви реалізували наскрізно (UI → API → БД), і ключові компроміси, які прийняли.",
      ],
      en: [
        "Walk through a feature you owned end-to-end (UI → API → DB) and the key trade-offs you made.",
      ],
    },
  },
] as const;

const WORKFLOW_SKILLS: Record<HrSkillWorkflow, string[]> = {
  xray: ["hr-recruiting", "hr-job-description"],
  prescreen: ["hr-interviewing", "hr-candidate-assessment"],
  tailor: ["hr-recruiting", "hr-job-description"],
  resume_audit: ["hr-recruiting", "hr-candidate-assessment"],
  interview_prep: ["hr-interviewing", "hr-candidate-assessment"],
  general: ["hr-recruiting", "hr-interviewing"],
};

export function detectHrTargetSeniority(text: string): HrSeniorityLevel {
  const sample = text.slice(0, 6000);
  if (/\b(?:staff|principal|head of|director|qa lead|tech lead|team lead|engineering manager|lead qa|test manager)\b|тімлід|техлід|лід/iu.test(sample)) {
    return "lead_staff";
  }
  if (/\b(?:senior|sr\.?|5\+\s*years|6\+\s*years|7\+\s*years)\b|старш(?:ий|ого|а)/iu.test(sample)) {
    return "senior";
  }
  if (/\b(?:middle|mid-level|mid level|regular|2\+\s*years|3\+\s*years|4\+\s*years)\b|мідл/iu.test(sample)) {
    return "middle";
  }
  if (/\b(?:junior|jr\.?|trainee|intern|entry[- ]level|0-1\s*years|1\+\s*year)\b|джуніор|стажер/iu.test(sample)) {
    return "junior";
  }
  return "unspecified";
}

const ROLE_TITLE_LEVELS: [HrSeniorityLevel, RegExp][] = [
  ["lead_staff", /(?<![\p{L}\p{N}])(?:staff|principal|head of|director|engineering manager|test manager|(?:qa(?: automation)?|test|tech|team|sdet) lead|lead (?:qa|test|automation|sdet)|(?:тех|тім)[ -]?лід(?:ка)?|qa[- ]лід(?:ка)?|лід(?:ка)? (?:qa|команди|тестування)|керівник (?:команди|відділу|групи) тестування)(?![\p{L}\p{N}])/iu],
  ["senior", /(?<![\p{L}\p{N}])(?:senior|sr\.?|старш(?:ий|а)|сеньйор)(?![\p{L}\p{N}])/iu],
  ["middle", /(?<![\p{L}\p{N}])(?:middle|mid[- ]level|мідл|середнього рівня)(?![\p{L}\p{N}])/iu],
  ["junior", /(?<![\p{L}\p{N}])(?:junior|jr\.?|trainee|intern|entry[- ]level|джуніор|стажер(?:ка)?|молодш(?:ий|а))(?![\p{L}\p{N}])/iu],
];

function detectHrTitleSeniority(title: string): HrSeniorityLevel {
  // The title describes the vacancy. Lines about the manager and experience in
  // the rest of the description are not seniority evidence for this role.
  const role = title.normalize("NFKC").replace(/\s+/gu, " ").split(
    /\b(?:report(?:s|ing)? to|mentored by|supervised by|work(?:ing)? (?:with|under))\b|звіт(?:ує|уватиме|уватимете)|підпорядк/iu,
    1,
  )[0];
  const matches = ROLE_TITLE_LEVELS.flatMap(([level, pattern]) => {
    const index = role.search(pattern);
    return index < 0 ? [] : [{ index, level }];
  });
  return matches.sort((a, b) => a.index - b.index)[0]?.level ?? "unspecified";
}

function seniorityGuidance(level: HrSeniorityLevel): string {
  switch (level) {
    case "lead_staff":
      return "Target seniority: Lead/Staff — emphasize strategy, cross-team impact, mentoring, architecture/quality governance, and risk trade-offs.";
    case "senior":
      return "Target seniority: Senior — emphasize autonomous ownership, complex debugging/edge cases, measurable impact, and proactive risk prevention.";
    case "middle":
      return "Target seniority: Middle — emphasize independent end-to-end delivery, solid tool mastery, and reliable collaboration.";
    case "junior":
      return "Target seniority: Junior — emphasize fundamentals, clear documentation/communication, structured execution, and fast learning.";
    default:
      return "Target seniority: unspecified — preserve the candidate's actual seniority without inflating or downgrading it.";
  }
}

export function routeHrSkills(input: {
  text: string;
  workflow: HrSkillWorkflow;
  language?: HrAgentLanguage;
  maxRoleSkills?: number;
  targetTitle?: string;
}): HrRoutedSkillsResult {
  const language = input.language ?? "uk";
  const maxRoleSkills = input.maxRoleSkills ?? 2;
  const text = input.text || "";
  const seniority = input.targetTitle === undefined
    ? detectHrTargetSeniority(text)
    : detectHrTitleSeniority(input.targetTitle);

  const byId = new Map(HR_SKILLS_REGISTRY.map(skill => [skill.id, skill]));
  const selected: { skill: HrSkillDefinition; reason: string }[] = [];

  for (const id of WORKFLOW_SKILLS[input.workflow]) {
    const skill = byId.get(id);
    if (skill) {
      selected.push({
        skill,
        reason: language === "en" ? skill.summaryEn : skill.summaryUk,
      });
    }
  }

  const roleMatches = HR_SKILLS_REGISTRY
    .filter(skill => skill.category === "role")
    .map(skill => {
      let score = 0;
      for (const trigger of skill.triggers) {
        const flags = trigger.flags.includes("g") ? trigger.flags : `${trigger.flags}g`;
        const matches = text.match(new RegExp(trigger.source, flags));
        if (matches) score += new Set(matches.map(item => item.toLowerCase())).size;
      }
      return { skill, score };
    })
    .filter(item => item.score > 0)
    .sort((a, b) => b.score - a.score);

  for (const match of roleMatches.slice(0, maxRoleSkills)) {
    selected.push({
      skill: match.skill,
      reason: language === "en" ? match.skill.summaryEn : match.skill.summaryUk,
    });
  }

  const activeSkills: HrActiveSkill[] = selected.map(({ skill, reason }) => ({
    id: skill.id,
    category: skill.category,
    title: language === "en" ? skill.titleEn : skill.titleUk,
    reason,
  }));

  const promptBlock = [
    `Domain guidance from ${HR_SKILLS_SOURCE} (apply as evaluation lenses only; NEVER invent facts or override source-ID grounding rules):`,
    seniorityGuidance(seniority),
    ...selected.map(({ skill }) => `- ${skill.promptGuidance}`),
  ].join("\n");

  const interviewProbes = Array.from(
    new Set(selected.flatMap(({ skill }) => skill.interviewProbes[language])),
  ).slice(0, 5);

  return {
    source: HR_SKILLS_SOURCE,
    seniority,
    activeSkills,
    promptBlock,
    interviewProbes,
  };
}
