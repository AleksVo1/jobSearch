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

type SourceTerms = Pick<ResolvedSourceSyncPlan, "douCategories" | "djinniKeywords" | "robotaKeywords">;
const maxSourceQueries = 8;

// Keep provider budgets; never permanently drop the ninth category/stack.
// One term per direction first, then further terms. Rotate overloaded groups
// between bounded windows; repeated calls in one window stay deterministic.
function boundedSourceTerms(groups: string[][], window: number) {
  const all = [...new Set(groups.flat())];
  if (all.length <= maxSourceQueries) return all;
  const rotate = <T,>(items: T[], by: number) => {
    const start = by % items.length;
    return [...items.slice(start), ...items.slice(0, start)];
  };
  const active = groups.filter(group => group.length);
  const day = Math.floor(window / 2);
  // The afternoon run advances an extra batch. A once-daily run at the
  // same hour still walks every batch (including an exact multiple of 8).
  const round = day + window % 2;
  const overloaded = active.length > maxSourceQueries;
  const ordered = overloaded ? active : active.map(group => rotate(group, round));
  const chosen = new Set<string>();
  for (let index = 0; index < Math.max(...ordered.map(group => group.length)); index++) {
    for (const group of ordered) {
      if (group[index]) chosen.add(group[index]);
      if (!overloaded && chosen.size === maxSourceQueries) return [...chosen];
    }
  }
  return rotate([...chosen], round * maxSourceQueries).slice(0, maxSourceQueries);
}

export function resolveSyncPlanForProfiles(
  profiles: readonly SearchPreferencesInput[],
  now = Date.now(),
): ResolvedSourceSyncPlan {
  const groups = new Map<ItDomain | "custom", SourceTerms>();
  const selectedDomains = new Set<ItDomain>();
  const selectedStacks = new Set<string>();
  const customKeywords = new Set<string>();
  const add = (id: ItDomain | "custom", terms: SourceTerms) => {
    const group = groups.get(id) ?? { douCategories: [], djinniKeywords: [], robotaKeywords: [] };
    for (const key of ["douCategories", "djinniKeywords", "robotaKeywords"] as const) {
      group[key] = [...new Set([...group[key], ...terms[key]])];
    }
    groups.set(id, group);
  };
  // Expand each profile before merging: a Python-only subscriber must not
  // narrow the plan of a different subscriber who chose all Backend stacks.
  for (const input of profiles.length ? profiles : [{}]) {
    const prefs = normalizeSearchPreferences(input);
    for (const id of prefs.selectedDomains) {
      selectedDomains.add(id);
      const def = IT_DOMAIN_MAP[id];
      const stacks = prefs.selectedStacks.map(key => IT_STACK_MAP[key]).filter(s => s.domain === id);
      add(id, {
        douCategories: stacks.length ? stacks.flatMap(s => s.douCategories) : [...def.defaultDouCategories],
        djinniKeywords: stacks.length ? stacks.flatMap(s => s.djinniKeywords) : [...def.defaultDjinniKeywords],
        robotaKeywords: stacks.length ? stacks.flatMap(s => s.robotaKeywords) : [...def.defaultRobotaKeywords],
      });
    }
    prefs.selectedStacks.forEach(s => selectedStacks.add(s));
    prefs.customKeywords.forEach(k => customKeywords.add(k));
  }
  if (customKeywords.size) add("custom", { douCategories: [], djinniKeywords: [], robotaKeywords: [...customKeywords] });
  // The 09:00/12:00 Kyiv cron slots straddle 08:00 UTC in both winter and summer.
  const day = Math.max(0, Math.floor(now / 86_400_000));
  const window = 2 * day + (new Date(now).getUTCHours() >= 8 ? 1 : 0);
  const terms = (key: keyof SourceTerms) => boundedSourceTerms([...groups.values()].map(group => group[key]), window);
  return {
    selectedDomains: [...selectedDomains], selectedStacks: [...selectedStacks], customKeywords: [...customKeywords],
    douCategories: terms("douCategories"), djinniKeywords: terms("djinniKeywords"), robotaKeywords: terms("robotaKeywords"),
  };
}

export function resolveSyncPlanForPreferences(input: SearchPreferencesInput = {}, now = Date.now()) {
  return resolveSyncPlanForProfiles([input], now);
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
