import type { ItDomain } from "./types";
export type { ItDomain } from "./types";

export const itDomains = [
  "qa",
  "frontend",
  "backend",
  "fullstack",
  "mobile",
  "devops_security",
  "data_ai",
  "design",
  "product_project",
  "engineering_mgmt",
  "gamedev",
  "embedded_hardware",
  "erp_nocode",
  "support_docs",
  "non_tech_it",
] as const satisfies readonly ItDomain[];

export interface ItStackOption {
  id: string;
  domain: Extract<ItDomain, "backend" | "mobile" | "data_ai">;
  labelEn: string;
  labelUk: string;
  douCategories: readonly string[];
  djinniKeywords: readonly string[];
  robotaKeywords: readonly string[];
}

export const itStackOptions: readonly ItStackOption[] = [
  // Backend stacks
  {
    id: "nodejs",
    domain: "backend",
    labelEn: "Node.js / TypeScript",
    labelUk: "Node.js / TypeScript",
    douCategories: ["Node.js"],
    djinniKeywords: ["Node.js"],
    robotaKeywords: ["Node.js Developer"],
  },
  {
    id: "python",
    domain: "backend",
    labelEn: "Python",
    labelUk: "Python",
    douCategories: ["Python"],
    djinniKeywords: ["Python"],
    robotaKeywords: ["Python Developer"],
  },
  {
    id: "java",
    domain: "backend",
    labelEn: "Java",
    labelUk: "Java",
    douCategories: ["Java"],
    djinniKeywords: ["Java"],
    robotaKeywords: ["Java Developer"],
  },
  {
    id: "dotnet",
    domain: "backend",
    labelEn: "C# / .NET",
    labelUk: "C# / .NET",
    douCategories: [".NET"],
    djinniKeywords: [".NET"],
    robotaKeywords: [".NET Developer"],
  },
  {
    id: "golang",
    domain: "backend",
    labelEn: "Golang",
    labelUk: "Golang",
    douCategories: ["Golang"],
    djinniKeywords: ["Golang"],
    robotaKeywords: ["Golang Developer"],
  },
  {
    id: "php",
    domain: "backend",
    labelEn: "PHP",
    labelUk: "PHP",
    douCategories: ["PHP"],
    djinniKeywords: ["PHP"],
    robotaKeywords: ["PHP Developer"],
  },
  {
    id: "ruby",
    domain: "backend",
    labelEn: "Ruby",
    labelUk: "Ruby",
    douCategories: ["Ruby"],
    djinniKeywords: ["Ruby"],
    robotaKeywords: ["Ruby Developer"],
  },
  {
    id: "cpp",
    domain: "backend",
    labelEn: "C / C++",
    labelUk: "C / C++",
    douCategories: ["C++"],
    djinniKeywords: ["C++"],
    robotaKeywords: ["C++ Developer"],
  },
  {
    id: "scala_rust_elixir",
    domain: "backend",
    labelEn: "Scala / Rust / Elixir / Erlang",
    labelUk: "Scala / Rust / Elixir / Erlang",
    douCategories: ["Scala", "Rust", "Erlang"],
    djinniKeywords: ["Scala", "Rust", "Elixir"],
    robotaKeywords: ["Rust Developer", "Scala Developer"],
  },
  // Mobile stacks
  {
    id: "ios",
    domain: "mobile",
    labelEn: "iOS / macOS",
    labelUk: "iOS / macOS",
    douCategories: ["iOS/macOS"],
    djinniKeywords: ["iOS"],
    robotaKeywords: ["iOS Developer"],
  },
  {
    id: "android",
    domain: "mobile",
    labelEn: "Android / Kotlin",
    labelUk: "Android / Kotlin",
    douCategories: ["Android"],
    djinniKeywords: ["Android", "Kotlin"],
    robotaKeywords: ["Android Developer"],
  },
  {
    id: "flutter",
    domain: "mobile",
    labelEn: "Flutter",
    labelUk: "Flutter",
    douCategories: ["Flutter"],
    djinniKeywords: ["Flutter"],
    robotaKeywords: ["Flutter Developer"],
  },
  {
    id: "react_native",
    domain: "mobile",
    labelEn: "React Native",
    labelUk: "React Native",
    douCategories: ["React Native"],
    djinniKeywords: ["React Native"],
    robotaKeywords: ["React Native Developer"],
  },
  // Data / AI stacks
  {
    id: "ai_ml",
    domain: "data_ai",
    labelEn: "AI / ML / Data Science",
    labelUk: "AI / ML / Data Science",
    douCategories: ["AI/ML", "Data Science"],
    djinniKeywords: ["Data Science"],
    robotaKeywords: ["ML Engineer", "Data Scientist"],
  },
  {
    id: "data_engineering",
    domain: "data_ai",
    labelEn: "Data Engineering / Big Data",
    labelUk: "Data Engineering / Big Data",
    douCategories: ["Data Engineer", "Big Data"],
    djinniKeywords: ["Data Engineer"],
    robotaKeywords: ["Data Engineer"],
  },
  {
    id: "data_analytics",
    domain: "data_ai",
    labelEn: "Data / BI / Web Analytics",
    labelUk: "Data / BI / Web Аналітика",
    douCategories: ["Analyst"],
    djinniKeywords: ["Data Analyst", "Web Analyst"],
    robotaKeywords: ["Data Analyst"],
  },
  {
    id: "dba",
    domain: "data_ai",
    labelEn: "SQL / DBA",
    labelUk: "SQL / DBA",
    douCategories: ["DBA"],
    djinniKeywords: ["SQL"],
    robotaKeywords: ["Database Administrator"],
  },
] as const;

export interface ItDomainDefinition {
  id: ItDomain;
  group: "core" | "non_tech";
  labelEn: string;
  labelUk: string;
  shortEn: string;
  shortUk: string;
  defaultDouCategories: readonly string[];
  allDouCategories: readonly string[];
  defaultDjinniKeywords: readonly string[];
  allDjinniKeywords: readonly string[];
  defaultRobotaKeywords: readonly string[];
  hasStacks?: boolean;
}

export const itDomainDefinitions: readonly ItDomainDefinition[] = [
  {
    id: "qa",
    group: "core",
    labelEn: "QA, AQA & QA Management",
    labelUk: "QA, AQA та QA-менеджмент",
    shortEn: "QA",
    shortUk: "QA",
    defaultDouCategories: ["QA"],
    allDouCategories: ["QA"],
    defaultDjinniKeywords: ["QA", "QA Automation", "QA Hardware / Embedded"],
    allDjinniKeywords: ["QA", "QA Automation", "QA Hardware / Embedded"],
    defaultRobotaKeywords: ["QA Engineer", "QA Manager", "QA Lead"],
  },
  {
    id: "frontend",
    group: "core",
    labelEn: "Frontend",
    labelUk: "Frontend",
    shortEn: "Frontend",
    shortUk: "Frontend",
    defaultDouCategories: ["Front End"],
    allDouCategories: ["Front End"],
    defaultDjinniKeywords: ["JavaScript"],
    allDjinniKeywords: ["JavaScript", "React.js", "Vue.js", "Angular", "Markup", "Svelte"],
    defaultRobotaKeywords: ["Frontend Developer"],
  },
  {
    id: "backend",
    group: "core",
    labelEn: "Backend",
    labelUk: "Backend",
    shortEn: "Backend",
    shortUk: "Backend",
    hasStacks: true,
    defaultDouCategories: ["Node.js", "Python", "Java", ".NET"],
    allDouCategories: ["Node.js", "Python", "Java", ".NET", "Golang", "PHP", "Ruby", "Scala", "Rust", "Erlang", "C++"],
    defaultDjinniKeywords: ["Node.js", "Python", "Java", ".NET"],
    allDjinniKeywords: ["Node.js", "Python", "Java", ".NET", "Golang", "PHP", "Ruby", "Scala", "Rust", "Elixir", "C++"],
    defaultRobotaKeywords: ["Backend Developer"],
  },
  {
    id: "fullstack",
    group: "core",
    labelEn: "Fullstack",
    labelUk: "Fullstack",
    shortEn: "Fullstack",
    shortUk: "Fullstack",
    defaultDouCategories: ["Front End", "Node.js", "Python"],
    allDouCategories: ["Front End", "Node.js", "Python", "Java", ".NET", "PHP"],
    defaultDjinniKeywords: ["Fullstack"],
    allDjinniKeywords: ["Fullstack"],
    defaultRobotaKeywords: ["Fullstack Developer"],
  },
  {
    id: "mobile",
    group: "core",
    labelEn: "Mobile (iOS / Android / Cross)",
    labelUk: "Mobile (iOS / Android / Cross)",
    shortEn: "Mobile",
    shortUk: "Mobile",
    hasStacks: true,
    defaultDouCategories: ["iOS/macOS", "Android", "Flutter", "React Native"],
    allDouCategories: ["iOS/macOS", "Android", "Flutter", "React Native"],
    defaultDjinniKeywords: ["iOS", "Android", "Flutter", "React Native"],
    allDjinniKeywords: ["iOS", "Android", "Flutter", "React Native", "Kotlin"],
    defaultRobotaKeywords: ["Mobile Developer", "iOS Developer", "Android Developer"],
  },
  {
    id: "devops_security",
    group: "core",
    labelEn: "DevOps, SysAdmin & Security",
    labelUk: "DevOps, SysAdmin і Security",
    shortEn: "DevOps / Sec",
    shortUk: "DevOps / Sec",
    defaultDouCategories: ["DevOps", "Security", "SysAdmin"],
    allDouCategories: ["DevOps", "Security", "SysAdmin"],
    defaultDjinniKeywords: ["DevOps", "Security", "Sysadmin"],
    allDjinniKeywords: ["DevOps", "Security", "Sysadmin", "Information Security", "Penetration Tester", "Security Analyst"],
    defaultRobotaKeywords: ["DevOps", "System Administrator", "Cybersecurity"],
  },
  {
    id: "data_ai",
    group: "core",
    labelEn: "Data, AI/ML & Analytics",
    labelUk: "Data, AI/ML та Аналітика",
    shortEn: "Data / AI",
    shortUk: "Data / AI",
    hasStacks: true,
    defaultDouCategories: ["AI/ML", "Data Science", "Data Engineer", "Analyst"],
    allDouCategories: ["AI/ML", "Data Science", "Data Engineer", "Big Data", "DBA", "Analyst"],
    defaultDjinniKeywords: ["Data Science", "Data Engineer", "Data Analyst"],
    allDjinniKeywords: ["Data Science", "Data Engineer", "Data Analyst", "Web Analyst", "SQL", "ML AI"],
    defaultRobotaKeywords: ["Data Analyst", "Data Engineer", "ML Engineer"],
  },
  {
    id: "design",
    group: "core",
    labelEn: "UI/UX & Creative Design",
    labelUk: "UI/UX та Дизайн",
    shortEn: "Design",
    shortUk: "Design",
    defaultDouCategories: ["Design", "Artist", "Animator"],
    allDouCategories: ["Design", "Artist", "Animator"],
    defaultDjinniKeywords: ["Design"],
    allDjinniKeywords: ["Design", "Artist", "UI UX", "Product Design", "UX Research", "Graphic Design", "Content Design"],
    defaultRobotaKeywords: ["UI UX Designer", "Product Designer"],
  },
  {
    id: "product_project",
    group: "core",
    labelEn: "Product, Project, BA & Scrum",
    labelUk: "Product, Project, BA та Scrum",
    shortEn: "PM / BA",
    shortUk: "PM / BA",
    defaultDouCategories: ["Product Manager", "Project Manager", "Scrum Master", "Analyst"],
    allDouCategories: ["Product Manager", "Project Manager", "Scrum Master", "Analyst"],
    defaultDjinniKeywords: ["Product Manager", "Project Manager", "Business Analyst", "Scrum Master"],
    allDjinniKeywords: ["Product Manager", "Product Owner", "Project Manager", "Delivery Manager", "Scrum Master", "Business Analyst"],
    defaultRobotaKeywords: ["IT Project Manager", "IT Product Manager", "IT Business Analyst"],
  },
  {
    id: "engineering_mgmt",
    group: "core",
    labelEn: "Tech Leadership & Architecture",
    labelUk: "Tech Lead, Architect та EM",
    shortEn: "Tech Lead / EM",
    shortUk: "Tech Lead / EM",
    defaultDouCategories: ["Engineering Manager", "Architect", "C-level"],
    allDouCategories: ["Engineering Manager", "Architect", "C-level"],
    defaultDjinniKeywords: ["Lead", "Head Chief"],
    allDjinniKeywords: ["Lead", "CTO", "Engineering Manager", "Architect", "Head Chief"],
    defaultRobotaKeywords: ["Engineering Manager", "Software Architect", "CTO"],
  },
  {
    id: "gamedev",
    group: "core",
    labelEn: "Gamedev (Unity / Unreal)",
    labelUk: "Gamedev (Unity / Unreal)",
    shortEn: "Gamedev",
    shortUk: "Gamedev",
    defaultDouCategories: ["Unity", "Unreal Engine"],
    allDouCategories: ["Unity", "Unreal Engine"],
    defaultDjinniKeywords: ["Unity"],
    allDjinniKeywords: ["Unity", "Game Design", "Game Developer", "Unity Developer", "Unreal Developer"],
    defaultRobotaKeywords: ["Unity Developer", "Game Developer"],
  },
  {
    id: "embedded_hardware",
    group: "core",
    labelEn: "Embedded, Hardware & DefTech",
    labelUk: "Embedded, Hardware та DefTech",
    shortEn: "Hardware",
    shortUk: "Hardware",
    defaultDouCategories: ["Embedded", "Hardware", "Військова справа"],
    allDouCategories: ["Embedded", "Hardware", "Військова справа"],
    defaultDjinniKeywords: ["Hardware", "DefTech"],
    allDjinniKeywords: ["Hardware", "DefTech", "Engineering / CAD Design", "Firmware Engineer", "Embedded"],
    defaultRobotaKeywords: ["Embedded Engineer", "Firmware Engineer", "Hardware Engineer"],
  },
  {
    id: "erp_nocode",
    group: "core",
    labelEn: "ERP, Salesforce & No-code",
    labelUk: "ERP, Salesforce та No-code",
    shortEn: "ERP / No-code",
    shortUk: "ERP / No-code",
    defaultDouCategories: ["SAP", "Salesforce", "ERP/CRM", "No-code", "Blockchain"],
    allDouCategories: ["SAP", "Salesforce", "ERP/CRM", "No-code", "Blockchain"],
    defaultDjinniKeywords: ["ERP", "Salesforce", "No Code"],
    allDjinniKeywords: ["ERP", "Salesforce", "No Code"],
    defaultRobotaKeywords: ["Salesforce Developer", "SAP Consultant"],
  },
  {
    id: "support_docs",
    group: "core",
    labelEn: "Support & Technical Writing",
    labelUk: "Support і Technical Writing",
    shortEn: "Support / Docs",
    shortUk: "Support / Docs",
    defaultDouCategories: ["Support", "Technical Writer"],
    allDouCategories: ["Support", "Technical Writer"],
    defaultDjinniKeywords: ["Support", "Technical Writing"],
    allDjinniKeywords: ["Support", "Technical Writing"],
    defaultRobotaKeywords: ["Technical Support", "Technical Writer"],
  },
  {
    id: "non_tech_it",
    group: "non_tech",
    labelEn: "Non-Tech IT (HR, Marketing, Sales)",
    labelUk: "Нетехнічні ролі в IT (HR, Marketing, Sales)",
    shortEn: "Non-Tech IT",
    shortUk: "Non-Tech IT",
    defaultDouCategories: ["HR", "Marketing", "Sales", "SEO", "Copywriter"],
    allDouCategories: [
      "HR", "Marketing", "Sales", "SEO", "Copywriter", "Account Manager",
      "Operations Manager", "Finance", "Legal", "Logistics", "Procurement",
      "Office Manager", "Event Manager", "Assistant", "Other",
    ],
    defaultDjinniKeywords: ["HR", "Recruiter", "Marketing", "Sales"],
    allDjinniKeywords: ["HR", "Recruiter", "Interviewer", "Marketing", "Sales", "Lead Generation", "SEO", "Finances", "Other"],
    defaultRobotaKeywords: ["IT Recruiter", "HR Manager IT", "IT Sales Manager"],
  },
] as const;

export const IT_DOMAIN_MAP: Record<ItDomain, ItDomainDefinition> = Object.fromEntries(
  itDomainDefinitions.map((item) => [item.id, item]),
) as Record<ItDomain, ItDomainDefinition>;

export const IT_STACK_MAP: Record<string, ItStackOption> = Object.fromEntries(
  itStackOptions.map((item) => [item.id, item]),
);

export function isItDomain(value: unknown): value is ItDomain {
  return typeof value === "string" && Object.hasOwn(IT_DOMAIN_MAP, value);
}

export function formatItDomainLabel(
  domain: string | null | undefined,
  uk: boolean,
  short = false,
) {
  if (typeof domain !== "string" || !domain.trim()) {
    return uk ? "Загальне IT" : "General IT";
  }
  if (!isItDomain(domain)) {
    return domain
      .split("_")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  }
  const def = IT_DOMAIN_MAP[domain];
  if (short) return uk ? def.shortUk : def.shortEn;
  return uk ? def.labelUk : def.labelEn;
}

export function formatSubSpecializationLabel(value: string | null | undefined, uk: boolean) {
  if (!value) return null;
  const known: Record<string, readonly [en: string, uk: string]> = {
    qa_management: ["QA Management", "QA-менеджмент"],
    manual_qa: ["Manual QA", "Manual QA"],
    automation_qa: ["Automation QA / SDET", "Automation QA / SDET"],
    mixed_qa: ["Full-stack QA", "Manual + AQA"],
    qa_hardware: ["QA Hardware / Embedded", "QA Hardware / Embedded"],
    react: ["React", "React"],
    vue: ["Vue.js", "Vue.js"],
    angular: ["Angular", "Angular"],
    nextjs: ["Next.js", "Next.js"],
    security: ["Cybersecurity", "Кібербезпека"],
    sysadmin: ["SysAdmin", "Системне адміністрування"],
    devops: ["DevOps / SRE", "DevOps / SRE"],
    product_manager: ["Product Management", "Product-менеджмент"],
    project_manager: ["Project / Delivery", "Project / Delivery"],
    business_analyst: ["Business Analysis", "Бізнес-аналіз"],
    scrum_master: ["Scrum / Agile", "Scrum / Agile"],
    ui_ux: ["UI/UX & Product Design", "UI/UX та Продуктовий дизайн"],
    tech_leadership: ["Engineering Management / Architect", "Engineering Management / Архітектура"],
    hr_recruiting: ["HR & Recruiting", "HR та рекрутинг"],
    marketing_seo: ["Marketing & SEO", "Маркетинг і SEO"],
    sales_bd: ["Sales & BizDev", "Продажі та BizDev"],
    support: ["Customer / Tech Support", "Підтримка"],
    tech_writer: ["Technical Writing", "Технічна документація"],
  };
  if (Object.hasOwn(known, value)) return known[value][uk ? 1 : 0];
  if (Object.hasOwn(IT_STACK_MAP, value)) {
    return uk ? IT_STACK_MAP[value].labelUk : IT_STACK_MAP[value].labelEn;
  }
  return value.split("_").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}

export interface SearchPreferencesInput {
  selectedDomains?: readonly string[];
  selectedStacks?: readonly string[];
  customKeywords?: readonly string[];
}

export interface ResolvedSourceSyncPlan {
  selectedDomains: ItDomain[];
  selectedStacks: string[];
  customKeywords: string[];
  douCategories: string[];
  djinniKeywords: string[];
  robotaKeywords: string[];
}

export function normalizeSearchPreferences(input: SearchPreferencesInput = {}) {
  const uniqueDomains = Array.from(
    new Set((input.selectedDomains ?? []).filter(isItDomain)),
  );
  const selectedDomains: ItDomain[] = uniqueDomains.length > 0 ? uniqueDomains : ["qa"];
  const domainSet = new Set(selectedDomains);
  const selectedStacks = Array.from(
    new Set(
      (input.selectedStacks ?? [])
        .map((s) => s.trim())
        .filter((s) => Object.hasOwn(IT_STACK_MAP, s) && domainSet.has(IT_STACK_MAP[s].domain)),
    ),
  );
  const customKeywords = Array.from(
    new Set(
      (input.customKeywords ?? [])
        .map((k) => k.trim())
        .filter((k) => k.length >= 2 && k.length <= 60),
    ),
  ).slice(0, 5);

  return { selectedDomains, selectedStacks, customKeywords };
}

export function resolveSyncPlanForPreferences(
  input: SearchPreferencesInput = {},
): ResolvedSourceSyncPlan {
  const { selectedDomains, selectedStacks, customKeywords } = normalizeSearchPreferences(input);
  const douSet = new Set<string>();
  const djinniSet = new Set<string>();
  const robotaSet = new Set<string>();

  for (const domainId of selectedDomains) {
    const def = IT_DOMAIN_MAP[domainId];
    const domainStacks = selectedStacks
      .map((id) => IT_STACK_MAP[id])
      .filter((stack): stack is ItStackOption => Boolean(stack && stack.domain === domainId));

    if (domainStacks.length > 0) {
      for (const stack of domainStacks) {
        stack.douCategories.forEach((cat) => douSet.add(cat));
        stack.djinniKeywords.forEach((kw) => djinniSet.add(kw));
        stack.robotaKeywords.forEach((kw) => robotaSet.add(kw));
      }
    } else {
      def.defaultDouCategories.forEach((cat) => douSet.add(cat));
      def.defaultDjinniKeywords.forEach((kw) => djinniSet.add(kw));
      def.defaultRobotaKeywords.forEach((kw) => robotaSet.add(kw));
    }
  }

  for (const kw of customKeywords) {
    robotaSet.add(kw);
  }

  // Bound per-run queries to protect Vercel 100-110s budgets & Djinni 429 limits.
  return {
    selectedDomains,
    selectedStacks,
    customKeywords,
    douCategories: Array.from(douSet).slice(0, 8),
    djinniKeywords: Array.from(djinniSet).slice(0, 8),
    robotaKeywords: Array.from(robotaSet).slice(0, 8),
  };
}

export function resolveDomainFromSourceCategory(sourceCategory: string | null | undefined): ItDomain | null {
  if (!sourceCategory) return null;
  const normalized = sourceCategory.trim().toLowerCase();
  if (!normalized) return null;

  for (const stack of itStackOptions) {
    if (
      stack.douCategories.some((c) => c.toLowerCase() === normalized) ||
      stack.djinniKeywords.some((k) => k.toLowerCase() === normalized)
    ) {
      return stack.domain;
    }
  }

  for (const def of itDomainDefinitions) {
    if (
      def.allDouCategories.some((c) => c.toLowerCase() === normalized) ||
      def.allDjinniKeywords.some((k) => k.toLowerCase() === normalized)
    ) {
      return def.id;
    }
  }

  return null;
}
